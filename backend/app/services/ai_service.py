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


def _sample_document_text(text: str, max_chars: int = 24000) -> str:
    """Lấy mẫu thông minh 5 lát cắt trải đều toàn tài liệu để vừa nhanh vừa không bỏ sót thuật toán/chương nào."""
    cleaned = text.strip()
    if len(cleaned) <= max_chars:
        return cleaned
    slices = 5
    part = max_chars // slices
    total_len = len(cleaned)
    step = (total_len - part) / (slices - 1)
    segments = [cleaned[int(i * step) : int(i * step) + part] for i in range(slices)]
    return "\n\n[...]\n\n".join(segments)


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
        "concise": "Tóm tắt súc tích nhưng rõ cấu trúc (5-6 ý chính có tiêu đề in đậm, 4-5 khái niệm/thuật toán cốt lõi kèm giải thích ngắn).",
        "standard": "Tóm tắt chi tiết, mạch lạc, dễ ôn thi (7-9 ý chính có tiêu đề in đậm theo từng phần, 6-8 thuật toán/khái niệm quan trọng kèm giải thích cơ chế hoạt động, công thức và đặc điểm nổi bật).",
        "detailed": "Tóm tắt chuyên sâu toàn diện (9-12 ý chính chi tiết, 8-12 thuật toán/khái niệm kèm phân tích nguyên lý, công thức toán học, độ phức tạp, ưu/nhược điểm và ứng dụng).",
    }.get(detail, "Tóm tắt chi tiết, mạch lạc, dễ ôn thi.")

    clipped_text = _sample_document_text(extracted_text)
    prompt = f"""Bạn là giảng viên và trợ lý học tập đại học chuyên nghiệp. Hãy đọc kỹ tài liệu sau và trả về DUY NHẤT một đối tượng JSON hợp lệ (không thêm lời giải thích bên ngoài) bằng ngôn ngữ {lang}.
Yêu cầu độ chi tiết: {detail_instruction}
Lưu ý trình bày cho dễ đọc:
- Mỗi phần tử trong `bulletPoints` nên bắt đầu bằng cụm từ khóa in đậm (ví dụ: "**Thuật toán A***: Kết hợp chi phí thực tế $g(n)$ và hàm heuristic $h(n)$ theo công thức $f(n) = g(n) + h(n)$...").
- Trong `keyConcepts`, hãy liệt kê đầy đủ các thuật toán, mô hình, định lý hoặc khái niệm quan trọng trong tài liệu. Mỗi mục gồm:
  - `term`: Tên thuật toán/khái niệm ngắn gọn
  - `definition`: Mô tả ngắn gọn 1-2 câu để nhìn nhanh
  - `details`: Phân tích chi tiết hơn (3-5 câu dạng Markdown ngắn gọn: cơ chế/các bước hoạt động, công thức nếu có, ưu/nhược điểm hoặc điều kiện áp dụng) để khi sinh viên bấm vào sẽ xem được đầy đủ.

Cấu trúc JSON bắt buộc:
{{
  "title": "Tiêu đề bản tóm tắt ngắn gọn, rõ chủ đề",
  "shortOverview": "Đoạn tổng quan 3-4 câu mạch lạc về bức tranh toàn cảnh và mục tiêu của tài liệu",
  "bulletPoints": ["**Tiêu đề ý 1**: Nội dung giải thích rõ ràng...", "**Tiêu đề ý 2**: ..."],
  "keyConcepts": [
    {{
      "term": "Tên thuật toán / khái niệm",
      "definition": "Định nghĩa tóm tắt 1-2 câu",
      "details": "Giải thích chi tiết cơ chế, công thức, ưu/nhược điểm và ví dụ áp dụng..."
    }}
  ],
  "keywords": ["từ khóa 1", "từ khóa 2"],
  "estimatedReadingMinutes": 4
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
                    "details": str(c.get("details", "")).strip() or None,
                }
                for c in (parsed.get("keyConcepts") or [])
                if isinstance(c, dict) and c.get("term")
            ],
            "keywords": [str(k) for k in (parsed.get("keywords") or [])][:12],
            "estimated_reading_minutes": max(
                1, int(parsed.get("estimatedReadingMinutes") or 4)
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


def _call_gemini_with_pdf(prompt: str, pdf_bytes: bytes) -> str:
    """Gọi Gemini multimodal kèm file PDF nhỏ (các trang được chỉ định) để đọc được hình vẽ/sơ đồ."""
    from google.genai import types

    client = _get_gemini_client()
    candidates: list[str] = []
    for m in [settings.gemini_model, *FALLBACK_MODELS]:
        if m and m not in candidates:
            candidates.append(m)

    pdf_part = types.Part.from_bytes(data=pdf_bytes, mime_type="application/pdf")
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
            return response.text or ""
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


def generate_rag_answer(
    question: str,
    context_chunks: list[dict[str, Any]],
    history: list[dict[str, str]],
    preferences: dict[str, Any] | None = None,
    scope_label: str = "các tài liệu đã chọn",
    pdf_attachment: bytes | None = None,
    attached_pages: list[int] | None = None,
) -> str:
    lang = _language_label(preferences)

    context_lines: list[str] = []
    for i, c in enumerate(context_chunks):
        page_num = c.get("page_number")
        page_val = str(page_num) if page_num is not None else "?"
        context_lines.append(
            f"[Source #{i + 1} | Doc: {c.get('document_title', 'Tài liệu')} | Page: {page_val}]\n{c.get('snippet', '')}"
        )
    context_block = "\n\n".join(context_lines)
    history_block = "\n".join(
        f"{'Sinh viên' if h['sender'] == 'user' else 'Trợ lý'}: {h['content']}"
        for h in history[-6:]
    )

    attachment_note = ""
    if pdf_attachment and attached_pages:
        pages_str = ", ".join(str(p) for p in attached_pages)
        attachment_note = (
            f"\n=== ẢNH GỐC TRANG {pages_str} (ĐÍNH KÈM DẠNG PDF) ===\n"
            f"File PDF đính kèm chính là trang {pages_str} của tài liệu. Hãy đọc kỹ cả hình vẽ, đồ thị, "
            "bảng biểu, trọng số cạnh, ký hiệu nút... trong trang (những thông tin này thường KHÔNG có trong văn bản trích xuất).\n"
        )

    prompt = f"""Bạn là gia sư & trợ lý học tập RAG thông minh của DocuNest, đồng hành cùng sinh viên học tập xung quanh phạm vi: **{scope_label}**.
Hãy trả lời câu hỏi của sinh viên một cách rõ ràng, tự nhiên, dễ hiểu (ưu tiên ngôn ngữ khớp với câu hỏi hiện tại của sinh viên; mặc định dùng {lang}).

QUY TẮC TRÍCH DẪN & CHÍNH XÁC:
1. **Lấy tài liệu làm trọng tâm & trích dẫn chính xác nguồn đã dùng:**
   - Ưu tiên dùng đúng định nghĩa, ký hiệu, quy ước và kiến thức trong các đoạn `[Source #N | Doc: ... | Page: ...]` bên dưới (và ảnh trang đính kèm nếu có).
   - Với mỗi ý lấy từ tài liệu, đặt ngay sau ý đó thẻ [[S<N>|<bằng chứng>]]. Thay <N> bằng số Source, KHÔNG phải số Page. Thay <bằng chứng> bằng một đoạn liên tục nguyên văn 5–30 từ trong chính Source đó, giữ nguyên ngôn ngữ và dấu, không dùng dấu ba chấm. Thẻ chỉ dành cho hệ thống. Không dùng [1], không tự liệt kê nguồn.
   - Trước khi gắn thẻ, kiểm tra đoạn trích có trực tiếp chứng minh ý vừa viết không. Ưu tiên đúng cụm từ người hỏi, đúng loại sơ đồ, đối tượng và tình huống. Chọn một nguồn rõ nhất cho mỗi ý. Chỉ thêm trang khác khi chứng minh ý riêng. Loại mục lục, tiêu đề đơn lẻ, trang chỉ nhắc tên và ví dụ khác tình huống.
   - Ví dụ UML: nếu hỏi “biểu đồ tuần tự”, ưu tiên trang giải thích chính xác cụm đó. Chỉ dùng “biểu đồ trình tự” khi tài liệu xác nhận cùng khái niệm (Sequence Diagram, đường sống và thông điệp theo thời gian). Nếu hỏi bài Rút tiền, trang chỉ định nghĩa chung không chứng minh luồng Rút tiền.
   - Với câu hỏi tiếp nối, dùng lịch sử để hiểu chủ đề, kiểm tra lại nguồn trong lượt hiện tại. Không gắn thẻ cho ví dụ tự tạo, suy luận, lời mời hỏi tiếp hay kiến thức ngoài tài liệu. Nếu thiếu bằng chứng, nói rõ phần nào chưa tìm thấy. Chỉ khi hình trên trang PDF đính kèm trực tiếp chứng minh ý mà văn bản không thể hiện, dùng [[S<N>|@visual]] cho đúng Source của trang ảnh đó.
   - KHÔNG tự bịa số trang, tên tài liệu hay đường dẫn ngoài danh sách nguồn cung cấp.
2. **Hỗ trợ tối đa các câu hỏi tương tác & mở rộng xung quanh tài liệu** (KHÔNG từ chối máy móc):
   - **Giải bài tập / mô phỏng thuật toán:** Liệt kê dữ kiện, nêu quy ước, mô phỏng từng bước bằng bảng Markdown rồi kết luận rõ ràng.
   - **Hỏi nối tiếp từ lịch sử hội thoại** (vd: *"giải thích dễ hiểu hơn"*, *"cho ví dụ khác"*, *"tại sao lại thế?"*, *"viết code Python / mã giả"*): Hãy bám sát mạch trò chuyện trước đó và chủ đề của tài liệu để giải đáp trọn vẹn.
   - **Yêu cầu vẽ hình / tạo hình / sơ đồ minh họa** (vd: *"tạo ra hình"*, *"vẽ sơ đồ"*, *"vẽ cây tìm kiếm"*): Hãy trực quan hóa ngay bằng **sơ đồ cây / đồ thị ASCII rõ ràng, căn thẳng hàng** bên trong khối mã ```` ```text ... ``` ```` (kèm chú thích ngắn gọn về các nút, cạnh, trọng số hoặc luồng chạy của thuật toán đang trao đổi).
   - **Cho ví dụ mới, câu hỏi ôn thi, so sánh, liên hệ thực tế:** Hoàn toàn được phép tạo thêm ví dụ/câu hỏi minh họa bám sát chủ đề của **{scope_label}**.
3. **Chỉ từ chối khi hỏi chủ đề hoàn toàn lạc đề** (thuộc môn học/lĩnh vực không liên quan gì đến **{scope_label}** và không liên quan lịch sử hội thoại): khi đó mới trả lời ngắn gọn:
   "Trong phạm vi **{scope_label}** hiện không có thông tin về nội dung bạn hỏi. Bạn có thể chuyển sang chọn **Tất cả tài liệu** hoặc chọn đúng tài liệu/môn học chứa kiến thức này."
4. **Đi thẳng vào câu trả lời** — KHÔNG mở đầu bằng các câu chào dài dòng.
5. Trình bày gọn gàng bằng Markdown: **tiêu đề nhỏ in đậm**, gạch đầu dòng súc tích, bảng khi mô phỏng, khối ```` ```text ```` cho sơ đồ minh họa, công thức toán bọc trong `$...$`.
{attachment_note}
=== NGỮ CẢNH TRÍCH XUẤT TỪ {scope_label.upper()} ===
{context_block or "(Không tìm thấy đoạn văn bản nào khớp trực tiếp — hãy dựa vào lịch sử hội thoại và chủ đề của tài liệu nếu đây là câu hỏi nối tiếp)"}

=== LỊCH SỬ HỘI THOẠI GẦN ĐÂY ===
{history_block or "(Chưa có)"}

=== CÂU HỎI HIỆN TẠI ===
{question}
"""
    try:
        if pdf_attachment:
            raw_text = _call_gemini_with_pdf(prompt, pdf_attachment)
        else:
            raw_text, _ = _call_gemini_with_fallback(prompt)
        return raw_text.strip() or "Xin lỗi, tôi chưa thể tạo câu trả lời lúc này."
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Lỗi khi gọi Gemini hỏi đáp RAG: {exc}",
        ) from exc


def _extract_verified_web_sources(response: Any) -> list[dict[str, str]]:
    """Chỉ trích xuất các nguồn web (title + url + domain) do Gemini Google Search Grounding trả về."""
    from urllib.parse import urlparse

    candidates = getattr(response, "candidates", None) or []
    if not candidates:
        return []

    grounding_meta = getattr(candidates[0], "grounding_metadata", None)
    if not grounding_meta:
        return []

    raw_chunks = getattr(grounding_meta, "grounding_chunks", None) or []
    verified: list[dict[str, str]] = []
    seen_urls: set[str] = set()

    for chunk in raw_chunks:
        web = getattr(chunk, "web", None)
        if not web:
            continue
        url = str(getattr(web, "uri", None) or "").strip()
        if not url or not (url.startswith("http://") or url.startswith("https://")):
            continue
        if url in seen_urls:
            continue
        seen_urls.add(url)

        parsed = urlparse(url)
        domain = (parsed.netloc or "").replace("www.", "").strip()
        title = str(getattr(web, "title", None) or domain or "Web source").strip()
        verified.append(
            {
                "title": title[:160],
                "url": url,
                "domain": domain[:120],
            }
        )
        if len(verified) >= 5:
            break

    return verified


def generate_general_knowledge_answer(
    question: str,
    history: list[dict[str, str]],
    preferences: dict[str, Any] | None = None,
    lang_override: str | None = None,
) -> tuple[str, list[dict[str, str]]]:
    """
    Trả lời câu hỏi ngoài tài liệu (Tier 3) có bật Google Search Grounding để lấy nguồn web thật.
    Trả về (answer_text, verified_web_sources). TUYỆT ĐỐI không tự bịa URL hoặc nguồn tài liệu.
    """
    from google.genai import types

    if lang_override == "en":
        lang = "English"
    elif lang_override == "vi":
        lang = "Tiếng Việt"
    else:
        lang = _language_label(preferences)

    history_block = "\n".join(
        f"{'Sinh viên' if h['sender'] == 'user' else 'Trợ lý'}: {h['content']}"
        for h in history[-4:]
    )

    prompt = f"""Bạn là trợ lý học tập học thuật của DocuNest. Sinh viên đã chủ động chọn trả lời bằng **kiến thức ngoài tài liệu môn học**.
Hãy trả lời câu hỏi một cách rõ ràng, chính xác, dễ hiểu bằng ngôn ngữ khớp với câu hỏi (mặc định {lang}).

QUY TẮC NGHIÊM NGẶT CHỐNG BỊA NGUỒN:
1. TUYỆT ĐỐI KHÔNG tự tạo, bịa đặt hoặc đoán bất kỳ URL, đường link trang web, tên tài liệu hay số trang trích dẫn nào từ trí nhớ.
2. KHÔNG viết các dòng kiểu "Nguồn tham khảo: https://..." trong nội dung câu trả lời (hệ thống sẽ tự hiển thị các nguồn đã xác thực từ công cụ tìm kiếm nếu có).
3. Đi thẳng vào nội dung chính, trình bày gọn gàng bằng Markdown (tiêu đề in đậm, gạch đầu dòng súc tích, công thức toán bọc trong `$...$`).

=== NGỮ CẢNH HỘI THOẠI GẦN ĐÂY ===
{history_block or "(Chưa có)"}

=== CÂU HỎI ===
{question}
"""
    # Ưu tiên gọi Gemini với Google Search Grounding thật để lấy nguồn web xác thực
    client = _get_gemini_client()
    candidates: list[str] = []
    for m in [settings.gemini_model, *FALLBACK_MODELS]:
        if m and m not in candidates:
            candidates.append(m)

    grounded_config = types.GenerateContentConfig(
        thinking_config=types.ThinkingConfig(thinking_budget=0),
        tools=[types.Tool(google_search=types.GoogleSearch())],
    )

    for model_name in candidates:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=grounded_config,
            )
            text = (response.text or "").strip()
            if text:
                return text, _extract_verified_web_sources(response)
        except Exception as exc:
            err_str = str(exc)
            if any(
                code in err_str
                for code in ("503", "429", "404", "400", "UNAVAILABLE", "NOT_FOUND", "INVALID_ARGUMENT")
            ):
                continue
            break

    # Fallback an toàn (không có web search): trả lời bằng kiến thức tổng quát với danh sách nguồn rỗng
    try:
        raw_text, _ = _call_gemini_with_fallback(prompt)
        fallback_text = raw_text.strip() or (
            "Sorry, I could not generate an answer right now."
            if lang_override == "en"
            else "Xin lỗi, tôi chưa thể tạo câu trả lời lúc này."
        )
        return fallback_text, []
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Lỗi khi gọi Gemini kiến thức chung: {exc}",
        ) from exc


def explain_topic_in_document(
    document_title: str,
    topic: str,
    context_excerpts: list[str],
    preferences: dict[str, Any] | None = None,
) -> str:
    """Phân tích chuyên sâu một thuật toán/khái niệm cụ thể dựa trên trích đoạn tài liệu."""
    lang = _language_label(preferences)
    context_block = "\n\n---\n\n".join(context_excerpts[:5])

    prompt = f"""Bạn là giảng viên đại học hướng dẫn sinh viên ôn thi. Hãy phân tích chuyên sâu, rõ ràng và cực kỳ dễ đọc về chủ đề/thuật toán "{topic}" trong tài liệu "{document_title}" bằng ngôn ngữ {lang}.
Sử dụng Markdown sạch sẽ (tiêu đề nhỏ in đậm, gạch đầu dòng ngắn gọn, công thức toán bọc trong `$...$` hoặc `$$...$$`).

Hãy trình bày ngắn gọn nhưng đầy đủ theo cấu trúc sau (bỏ qua mục nào không phù hợp với chủ đề):
- **Ý tưởng cốt lõi**: Giải thích trực quan bản chất trong 2-3 câu.
- **Cơ chế / Các bước hoạt động**: Liệt kê từng bước rõ ràng (hoặc công thức chính).
- **Tính chất / Độ phức tạp & Ưu – Nhược điểm**: Nếu là thuật toán, nêu tính đầy đủ, tối ưu, độ phức tạp thời gian/không gian hoặc ưu/nhược điểm.
- **Ví dụ minh họa / Lưu ý khi đi thi**: 1 ví dụ ngắn gọn dễ hiểu bám sát tài liệu.

=== TRÍCH ĐOẠN LIÊN QUAN TRONG TÀI LIỆU ===
{context_block or "(Chưa trích xuất được đoạn cụ thể, hãy giải thích bám sát tên chủ đề trong ngữ cảnh học phần)"}
"""
    try:
        raw_text, _ = _call_gemini_with_fallback(prompt)
        return raw_text.strip() or "Chưa thể phân tích chi tiết chủ đề này lúc này."
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Lỗi khi gọi Gemini phân tích chuyên sâu: {exc}",
        ) from exc


def generate_mock_exam(
    subject_title: str,
    documents_context: list[tuple[str, str, str]],
    easy_count: int,
    medium_count: int,
    hard_count: int,
    preferences: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    """
    Sinh đề thi thử theo đúng cơ cấu độ khó (easy/medium/hard) dựa trên toàn bộ tài liệu của môn học.
    documents_context: list[(document_id, document_title, extracted_text)]
    """
    lang = _language_label(preferences)
    total = easy_count + medium_count + hard_count
    if total <= 0:
        return []

    # Chia đều ngân sách ~24,000 ký tự cho tất cả tài liệu của môn học
    budget_per_doc = max(3000, 24000 // max(1, len(documents_context)))
    doc_blocks: list[str] = []
    title_to_doc: dict[str, tuple[str, str]] = {}
    for doc_id, doc_title, raw_text in documents_context:
        sampled = _sample_document_text(raw_text, max_chars=budget_per_doc)
        doc_blocks.append(f"=== TÀI LIỆU: {doc_title} ===\n{sampled}")
        title_to_doc[doc_title.strip().lower()] = (doc_id, doc_title)

    combined_context = "\n\n".join(doc_blocks)
    default_doc_id, default_doc_title = documents_context[0][0], documents_context[0][1]

    prompt = f"""Bạn là giảng viên đại học đang ra đề thi kết thúc học phần cho môn "{subject_title}".
Hãy tạo ĐÚNG {total} câu hỏi trắc nghiệm khách quan (mỗi câu gồm 4 đáp án A, B, C, D và chỉ có ĐÚNG 1 đáp án đúng) bằng ngôn ngữ {lang}, bám sát nội dung các tài liệu bài giảng bên dưới.

PHÂN BỔ ĐỘ KHÓ BẮT BUỘC:
- Đúng {easy_count} câu mức độ "easy" (Nhận biết: định nghĩa, khái niệm cơ bản, thuật ngữ).
- Đúng {medium_count} câu mức độ "medium" (Thông hiểu & Vận dụng: so sánh, phân tích tính chất, độ phức tạp, ưu/nhược điểm).
- Đúng {hard_count} câu mức độ "hard" (Vận dụng cao: bài tập tình huống, suy luận nhiều bước, các trường hợp biên dễ nhầm lẫn).

YÊU CẦU CHẤT LƯỢNG:
- Phủ đều kiến thức từ các tài liệu được cung cấp, KHÔNG lặp ý giữa các câu hỏi.
- Công thức toán (nếu có) bọc gọn trong `$...$`.
- Giải thích ngắn gọn, rõ ràng vì sao đáp án đúng và các phương án nhiễu sai.
- Trả về DUY NHẤT một mảng JSON hợp lệ theo cấu trúc:
[
  {{
    "question": "Nội dung câu hỏi?",
    "options": [
      {{"id": "a", "text": "Đáp án A", "isCorrect": false}},
      {{"id": "b", "text": "Đáp án B", "isCorrect": true}},
      {{"id": "c", "text": "Đáp án C", "isCorrect": false}},
      {{"id": "d", "text": "Đáp án D", "isCorrect": false}}
    ],
    "explanation": "Giải thích chi tiết dựa trên tài liệu bài giảng.",
    "difficulty": "easy",
    "documentTitle": "Tên tài liệu nguồn tương ứng",
    "referenceSnippet": "Trích đoạn ngắn làm căn cứ",
    "tags": ["Chủ đề"]
  }}
]

=== TÀI LIỆU MÔN HỌC: {subject_title} ===
{combined_context}
"""
    try:
        raw_text, _ = _call_gemini_with_fallback(prompt, expect_json=True)
        parsed = _extract_json_block(raw_text)
        if not isinstance(parsed, list):
            raise ValueError("Phản hồi không phải danh sách câu hỏi đề thi")

        cleaned: list[dict[str, Any]] = []
        for idx, item in enumerate(parsed[:total]):
            if not isinstance(item, dict) or not item.get("question"):
                continue
            raw_opts = item.get("options") or []
            opts = [
                {
                    "id": str(o.get("id") or chr(97 + i)),
                    "text": str(o.get("text") or "").strip(),
                    "isCorrect": bool(o.get("isCorrect", False)),
                }
                for i, o in enumerate(raw_opts)
                if isinstance(o, dict) and str(o.get("text") or "").strip()
            ]
            if len(opts) < 2:
                continue
            # Đảm bảo mỗi câu có đúng 1 đáp án đúng
            correct_indices = [i for i, o in enumerate(opts) if o["isCorrect"]]
            if not correct_indices:
                opts[0]["isCorrect"] = True
            elif len(correct_indices) > 1:
                keep = correct_indices[0]
                for i, o in enumerate(opts):
                    o["isCorrect"] = i == keep

            diff = str(item.get("difficulty") or "medium").lower().strip()
            if diff not in ("easy", "medium", "hard"):
                diff = "medium"

            raw_doc_title = str(item.get("documentTitle") or "").strip()
            matched_doc = title_to_doc.get(raw_doc_title.lower())
            if not matched_doc and raw_doc_title:
                for key_lower, pair in title_to_doc.items():
                    if raw_doc_title.lower() in key_lower or key_lower in raw_doc_title.lower():
                        matched_doc = pair
                        break
            doc_id, doc_title = matched_doc or (default_doc_id, default_doc_title)

            cleaned.append(
                {
                    "id": f"exam_q_{idx + 1}",
                    "document_id": doc_id,
                    "document_title": doc_title,
                    "question": str(item["question"]).strip(),
                    "options": opts[:4],
                    "explanation": str(item.get("explanation") or "").strip(),
                    "difficulty": diff,
                    "reference_snippet": item.get("referenceSnippet"),
                    "tags": [str(t) for t in (item.get("tags") or [])][:4],
                }
            )
        return cleaned
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Lỗi khi gọi Gemini sinh đề thi thử: {exc}",
        ) from exc
