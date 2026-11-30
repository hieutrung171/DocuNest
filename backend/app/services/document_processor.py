from pathlib import Path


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
            for page in reader.pages:
                page_text = page.extract_text() or ""
                if page_text.strip():
                    text_parts.append(page_text.strip())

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
            for slide in prs.slides:
                slide_lines: list[str] = []
                for shape in slide.shapes:
                    if hasattr(shape, "text") and shape.text and shape.text.strip():
                        slide_lines.append(shape.text.strip())
                if slide_lines:
                    text_parts.append("\n".join(slide_lines))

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
