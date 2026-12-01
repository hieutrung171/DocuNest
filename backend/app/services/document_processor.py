import io
from pathlib import Path


MAX_OCR_PAGES = 60
OCR_CHUNK_PAGES = 10
SINGLE_REQUEST_MAX_PAGES = 12
SINGLE_REQUEST_MAX_BYTES = 15 * 1024 * 1024


def extract_text_from_file(
    file_path: Path,
    file_type: str,
) -> tuple[str | None, int | None, int | None]:
    """
    Trích xuất văn bản thật từ tệp PDF, DOCX, PPTX, TXT, MD.
    Trả về tuple: (extracted_text, page_count, word_count).
    """
    text_parts: list[str] = []
    page_count: int | None = None

    try:
        if file_type == "pdf":
            from pypdf import PdfReader

            reader = PdfReader(str(file_path))
            page_count = len(reader.pages)
            for idx, page in enumerate(reader.pages, start=1):
                page_text = page.extract_text() or ""
                if page_text.strip():
                    text_parts.append(f"--- Trang {idx} ---\n{page_text.strip()}")

        elif file_type == "docx":
            from docx import Document as DocxDocument

            doc = DocxDocument(str(file_path))
            for para in doc.paragraphs:
                if para.text.strip():
                    text_parts.append(para.text.strip())
            for table in doc.tables:
                for row in table.rows:
                    row_text = " | ".join(
                        cell.text.strip() for cell in row.cells if cell.text.strip()
                    )
                    if row_text:
                        text_parts.append(row_text)

        elif file_type == "pptx":
            from pptx import Presentation

            prs = Presentation(str(file_path))
            page_count = len(prs.slides)
            for idx, slide in enumerate(prs.slides, start=1):
                slide_lines: list[str] = []
                for shape in slide.shapes:
                    if hasattr(shape, "text") and shape.text and shape.text.strip():
                        slide_lines.append(shape.text.strip())
                if slide_lines:
                    text_parts.append(f"--- Trang {idx} ---\n" + "\n".join(slide_lines))

        elif file_type in ("txt", "md"):
            raw = file_path.read_text(encoding="utf-8", errors="ignore")
            if raw.strip():
                text_parts.append(raw.strip())
    except Exception:
        # Không làm hỏng quá trình upload nếu file PDF scan/khóa không trích xuất được text
        return None, page_count, None

    full_text = "\n\n".join(text_parts).strip()
    if not full_text:
        return None, page_count, 0

    word_count = len(full_text.split())
    return full_text, page_count, word_count


def is_likely_scanned_pdf(page_count: int | None, word_count: int | None) -> bool:
    """Nhận diện nhanh PDF dạng ảnh scan hoặc quá ít lớp chữ (< 25 từ/trang)."""
    if not word_count:
        return True
    if page_count and page_count > 0:
        return (word_count / page_count) < 25
    return word_count < 30


def ocr_pdf_file_with_gemini(file_path: Path) -> tuple[str, int | None, int]:
    """
    Dùng Gemini Multimodal OCR toàn bộ tệp PDF scan/ảnh (tự cắt từng cụm 10 trang nếu file dài).
    Trả về tuple: (full_text, page_count, word_count).
    """
    from pypdf import PdfReader, PdfWriter

    from app.services.ai_service import ocr_pdf_bytes_with_gemini

    reader = PdfReader(str(file_path))
    total_pages = len(reader.pages)
    file_size = file_path.stat().st_size

    if total_pages <= SINGLE_REQUEST_MAX_PAGES and file_size <= SINGLE_REQUEST_MAX_BYTES:
        text = ocr_pdf_bytes_with_gemini(
            file_path.read_bytes(),
            page_start=1,
            page_end=total_pages,
        )
        word_count = len(text.split())
        return text, total_pages, word_count

    pages_to_process = min(total_pages, MAX_OCR_PAGES)
    parts: list[str] = []

    for start_idx in range(0, pages_to_process, OCR_CHUNK_PAGES):
        end_idx = min(start_idx + OCR_CHUNK_PAGES, pages_to_process)
        writer = PdfWriter()
        for page_idx in range(start_idx, end_idx):
            writer.add_page(reader.pages[page_idx])

        buffer = io.BytesIO()
        writer.write(buffer)
        chunk_text = ocr_pdf_bytes_with_gemini(
            buffer.getvalue(),
            page_start=start_idx + 1,
            page_end=end_idx,
        )
        if chunk_text:
            parts.append(chunk_text)

    if total_pages > MAX_OCR_PAGES:
        parts.append(
            f"\n*(Lưu ý: Tệp có {total_pages} trang, hệ thống đã quét OCR {MAX_OCR_PAGES} trang đầu.)*"
        )

    full_text = "\n\n".join(parts).strip()
    word_count = len(full_text.split())
    return full_text, total_pages, word_count
