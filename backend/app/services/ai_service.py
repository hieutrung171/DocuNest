import json
import re
from typing import Any

from fastapi import HTTPException, status

from app.core.config import settings


FALLBACK_MODELS = [
    "gemini-3.1-flash-lite",
    "gemini-3.6-flash",
    "gemini-2.5-flash",
    "gemini-2.0-flash",
]


def _get_gemini_client():
    api_key = (settings.gemini_api_key or "").strip()
    if not api_key or api_key == "your-gemini-api-key-here":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Chưa cấu hình GEMINI_API_KEY trong file backend/.env. "
                "Vui lòng thêm khóa Google Gemini API để sử dụng tính năng AI."
            ),
        )
    from google import genai

    return genai.Client(api_key=api_key)


def _sample_document_text(text: str, max_chars: int = 14000) -> str:
    """Lấy mẫu thông minh (đầu + giữa + cuối) nếu tài liệu dài để vừa nhanh vừa bao quát toàn sách."""
    cleaned = text.strip()
    if len(cleaned) <= max_chars:
        return cleaned
    part = max_chars // 3
    mid_start = max(0, (len(cleaned) // 2) - (part // 2))
    return (
        cleaned[:part]
        + "\n\n[...]\n\n"
        + cleaned[mid_start : mid_start + part]
        + "\n\n[...]\n\n"
        + cleaned[-part:]
    )


def _call_gemini_with_fallback(prompt: str, expect_json: bool = False) -> tuple[str, str]:
    """Gọi Gemini với thinking_budget=0 (nhanh nhất) và tự động fallback nếu quá tải."""
    from google.genai import types

    client = _get_gemini_client()
    candidates: list[str] = []
    for m in [settings.gemini_model, *FALLBACK_MODELS]:
        if m and m not in candidates:
            candidates.append(m)

    config_kwargs: dict[str, Any] = {
        "thinking_config": types.ThinkingConfig(thinking_budget=0),
    }
    if expect_json:
        config_kwargs["response_mime_type"] = "application/json"
    gen_config = types.GenerateContentConfig(**config_kwargs)

    last_exc: Exception | None = None
    for model_name in candidates:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=gen_config,
            )
            return (response.text or ""), model_name
        except Exception as exc:
            last_exc = exc
            err_str = str(exc)
            if any(
                code in err_str
                for code in ("503", "429", "404", "400", "UNAVAILABLE", "NOT_FOUND")
            ):
                continue
            raise

    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail=f"Các model Gemini hiện đang bận hoặc không khả dụng: {last_exc}",
    )


def ocr_pdf_bytes_with_gemini(
    pdf_bytes: bytes,
    page_start: int = 1,
    page_end: int | None = None,
) -> str:
    """Đọc nội dung tài liệu PDF scan/ảnh bằng Gemini Multimodal và trả về Markdown + LaTeX."""
    from google.genai import types

    client = _get_gemini_client()
    candidates: list[str] = []
    for m in [settings.gemini_model, *FALLBACK_MODELS]:
        if m and m not in candidates:
            candidates.append(m)

    page_hint = (
        f"từ trang {page_start} đến trang {page_end}"
        if page_end and page_end >= page_start
        else f"bắt đầu từ trang {page_start}"
    )
    prompt = f"""Hãy thực hiện OCR và trích xuất toàn bộ nội dung văn bản trong tệp PDF đính kèm ({page_hint}).

Yêu cầu:
1. Giữ nguyên ngôn ngữ gốc (tiếng Việt có dấu chính xác).
2. Trình bày sạch theo Markdown (tiêu đề, danh sách gạch đầu dòng, bảng biểu nếu có).
3. Với công thức Toán, Vật lý, Hóa học trong ảnh: chuyển sang cú pháp LaTeX chuẩn dùng `$...$` (inline) hoặc `$$...$$` (block).
4. Đánh dấu phân tách từng trang theo mẫu `--- Trang X ---`.
5. Chỉ trả về nội dung đã trích xuất, không thêm lời bình luận thừa."""

    pdf_part = types.Part.from_bytes(
        data=pdf_bytes,
        mime_type="application/pdf",
    )
    gen_config = types.GenerateContentConfig(
        thinking_config=types.ThinkingConfig(thinking_budget=0),
    )

    last_exc: Exception | None = None
    for model_name in candidates:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=[pdf_part, prompt],
                config=gen_config,
            )
            return (response.text or "").strip()
        except Exception as exc:
            last_exc = exc
            err_str = str(exc)
            if any(
                code in err_str
                for code in ("503", "429", "404", "400", "UNAVAILABLE", "NOT_FOUND")
            ):
                continue
            raise

    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail=f"Không thể quét OCR tài liệu bằng Gemini: {last_exc}",
    )


def _extract_json_block(raw_text: str) -> Any:
    """Trích xuất JSON hợp lệ từ phản hồi LLM (kể cả khi bọc trong ```json ... ```)."""
    text = raw_text.strip()
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if fenced:
        text = fenced.group(1).strip()
    return json.loads(text)


def _language_label(preferences: dict[str, Any] | None) -> str:
    lang = (preferences or {}).get("ai_language", "vi")
    return "English" if lang == "en" else "Tiếng Việt"


def generate_summary(
    title: str,
    extracted_text: str,
    preferences: dict[str, Any] | None = None,
) -> dict[str, Any]:
    lang = _language_label(preferences)
    detail = (preferences or {}).get("summary_detail", "standard")
    detail_instruction = {
        "concise": "Tóm tắt ngắn gọn, súc tích (3-4 ý chính, 3 khái niệm cốt lõi).",
        "standard": "Tóm tắt cân bằng, đầy đủ (5-6 ý chính, 4-5 khái niệm quan trọng).",
        "detailed": "Tóm tắt chuyên sâu, phân tích kỹ công thức/nguyên lý (7-9 ý chính, 6-8 khái niệm).",
    }.get(detail, "Tóm tắt cân bằng, đầy đủ.")

    clipped_text = _sample_document_text(extracted_text)
    prompt = f"""Bạn là trợ lý học tập đại học chuyên nghiệp. Hãy đọc tài liệu sau và trả về DUY NHẤT một đối tượng JSON hợp lệ (không thêm lời giải thích bên ngoài) bằng ngôn ngữ {lang}.
Yêu cầu độ chi tiết: {detail_instruction}

Cấu trúc JSON bắt buộc:
{{
  "title": "Tiêu đề bản tóm tắt ngắn gọn",
  "shortOverview": "Đoạn tổng quan 2-4 câu về nội dung tài liệu",
  "bulletPoints": ["Ý chính 1", "Ý chính 2", "..."],
  "keyConcepts": [
    {{"term": "Tên khái niệm", "definition": "Giải thích rõ ràng"}}
  ],
  "keywords": ["từ khóa 1", "từ khóa 2"],
  "estimatedReadingMinutes": 3
}}

Tên tài liệu: {title}
Nội dung tài liệu:
{clipped_text}
"""
    try:
        raw_text, used_model = _call_gemini_with_fallback(prompt, expect_json=True)
        parsed = _extract_json_block(raw_text)
        return {
            "title": str(parsed.get("title") or f"Tóm tắt: {title}")[:255],
            "short_overview": str(parsed.get("shortOverview") or ""),
            "bullet_points": [str(x) for x in (parsed.get("bulletPoints") or [])],
            "key_concepts": [
                {
                    "term": str(c.get("term", "")),
                    "definition": str(c.get("definition", "")),
                }
                for c in (parsed.get("keyConcepts") or [])
                if isinstance(c, dict) and c.get("term")
            ],
            "keywords": [str(k) for k in (parsed.get("keywords") or [])][:10],
            "estimated_reading_minutes": max(
                1, int(parsed.get("estimatedReadingMinutes") or 3)
            ),
            "generated_by_model": used_model,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Lỗi khi gọi Gemini tạo tóm tắt: {exc}",
        ) from exc


def generate_quiz(
    title: str,
    extracted_text: str,
    count: int = 5,
    difficulty: str = "medium",
    preferences: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    lang = _language_label(preferences)
    clipped_text = _sample_document_text(extracted_text)

    prompt = f"""Bạn là giảng viên đại học. Hãy tạo đúng {count} câu hỏi trắc nghiệm khách quan (mỗi câu 4 đáp án A, B, C, D, chỉ có ĐÚNG 1 đáp án đúng) ở mức độ '{difficulty}' bằng ngôn ngữ {lang}, bám sát nội dung tài liệu sau.
Trả về DUY NHẤT một mảng JSON hợp lệ theo cấu trúc:
[
  {{
    "question": "Nội dung câu hỏi?",
    "options": [
      {{"id": "a", "text": "Đáp án A", "isCorrect": false}},
      {{"id": "b", "text": "Đáp án B", "isCorrect": true}},
      {{"id": "c", "text": "Đáp án C", "isCorrect": false}},
      {{"id": "d", "text": "Đáp án D", "isCorrect": false}}
    ],
    "explanation": "Giải thích chi tiết vì sao đáp án đúng dựa trên tài liệu.",
    "difficulty": "{difficulty}",
    "referenceSnippet": "Trích đoạn ngắn làm căn cứ",
    "tags": ["Chủ đề 1"]
  }}
]

Tên tài liệu: {title}
Nội dung tài liệu:
{clipped_text}
"""
    try:
        raw_text, _ = _call_gemini_with_fallback(prompt, expect_json=True)
        parsed = _extract_json_block(raw_text)
        if not isinstance(parsed, list):
            raise ValueError("Phản hồi không phải danh sách câu hỏi")
        cleaned: list[dict[str, Any]] = []
        for item in parsed[:count]:
            if not isinstance(item, dict) or not item.get("question"):
                continue
            opts = item.get("options") or []
            if len(opts) < 2:
                continue
            cleaned.append(
                {
                    "question": str(item["question"]),
                    "options": [
                        {
                            "id": str(o.get("id", f"opt_{i}")),
                            "text": str(o.get("text", "")),
                            "isCorrect": bool(o.get("isCorrect", False)),
                        }
                        for i, o in enumerate(opts)
                        if isinstance(o, dict)
                    ],
                    "explanation": str(item.get("explanation") or ""),
                    "difficulty": str(item.get("difficulty") or difficulty),
                    "reference_snippet": item.get("referenceSnippet"),
                    "tags": [str(t) for t in (item.get("tags") or [])][:5],
                }
            )
        return cleaned
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Lỗi khi gọi Gemini tạo câu hỏi trắc nghiệm: {exc}",
        ) from exc


def generate_flashcards(
    title: str,
    extracted_text: str,
    count: int = 8,
    preferences: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    lang = _language_label(preferences)
    clipped_text = _sample_document_text(extracted_text)

    prompt = f"""Hãy tạo đúng {count} thẻ ghi nhớ (Flashcard) chất lượng cao bằng ngôn ngữ {lang} từ tài liệu sau để giúp sinh viên ôn tập theo phương pháp Spaced Repetition.
Trả về DUY NHẤT một mảng JSON hợp lệ theo cấu trúc:
[
  {{
    "frontContent": "Câu hỏi hoặc khái niệm ở mặt trước",
    "backContent": "Câu trả lời hoặc định nghĩa ngắn gọn, chính xác ở mặt sau",
    "hint": "Gợi ý ngắn (tùy chọn)"
  }}
]

Tên tài liệu: {title}
Nội dung tài liệu:
{clipped_text}
"""
    try:
        raw_text, _ = _call_gemini_with_fallback(prompt, expect_json=True)
        parsed = _extract_json_block(raw_text)
        if not isinstance(parsed, list):
            raise ValueError("Phản hồi không phải danh sách flashcard")
        return [
            {
                "front_content": str(c.get("frontContent", "")),
                "back_content": str(c.get("backContent", "")),
                "hint": str(c["hint"]) if c.get("hint") else None,
            }
            for c in parsed[:count]
            if isinstance(c, dict) and c.get("frontContent") and c.get("backContent")
        ]
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Lỗi khi gọi Gemini tạo Flashcard: {exc}",
        ) from exc


def generate_rag_answer(
    question: str,
    context_chunks: list[dict[str, Any]],
    history: list[dict[str, str]],
    preferences: dict[str, Any] | None = None,
) -> str:
    lang = _language_label(preferences)

    context_block = "\n\n".join(
        f"[Nguồn {i + 1} - {c.get('document_title', 'Tài liệu')}]:\n{c.get('snippet', '')}"
        for i, c in enumerate(context_chunks)
    )
    history_block = "\n".join(
        f"{'Sinh viên' if h['sender'] == 'user' else 'Trợ lý'}: {h['content']}"
        for h in history[-6:]
    )

    prompt = f"""Bạn là trợ lý học tập AI (RAG) của DocuNest. Hãy trả lời câu hỏi của sinh viên bằng ngôn ngữ {lang}, trình bày mạch lạc bằng Markdown (có thể dùng gạch đầu dòng, in đậm thuật ngữ).
QUAN TRỌNG: Hãy ưu tiên bám sát hoàn toàn vào các đoạn trích từ tài liệu cung cấp bên dưới. Nếu thông tin không có trong tài liệu, hãy nói rõ là tài liệu chưa đề cập rồi mới bổ sung kiến thức nền nếu cần.

=== NGỮ CẢNH TRÍCH XUẤT TỪ TÀI LIỆU ===
{context_block or "(Không tìm thấy đoạn văn bản trích xuất phù hợp)"}

=== LỊCH SỬ HỘI THOẠI GẦN ĐÂY ===
{history_block or "(Chưa có)"}

=== CÂU HỎI HIỆN TẠI ===
{question}
"""
    try:
        raw_text, _ = _call_gemini_with_fallback(prompt)
        return raw_text.strip() or "Xin lỗi, tôi chưa thể tạo câu trả lời lúc này."
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Lỗi khi gọi Gemini hỏi đáp RAG: {exc}",
        ) from exc
