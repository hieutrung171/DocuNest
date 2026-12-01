from pathlib import Path
from uuid import uuid4

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal, get_db
from app.models.document import Document
from app.models.subject import Subject
from app.models.user import User
from app.routers.dependencies import get_current_user
from app.schemas.document import DocumentDetailResponse, DocumentResponse
from app.services.document_processor import (
    extract_text_from_file,
    is_likely_scanned_pdf,
    ocr_pdf_file_with_gemini,
)
from app.services.rag_service import delete_document_chunks, index_document_chunks

router = APIRouter(prefix="/documents", tags=["documents"])

ALLOWED_EXTENSIONS = {
    ".pdf": ("pdf", "application/pdf"),
    ".docx": (
        "docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ),
    ".pptx": (
        "pptx",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ),
    ".txt": ("txt", "text/plain"),
    ".md": ("md", "text/markdown"),
}
MAX_DOCUMENT_BYTES = 50 * 1024 * 1024  # 50 MB


def _get_owned_document(db: Session, document_id: str, user_id: str) -> Document:
    doc = db.scalar(
        select(Document).where(
            Document.id == document_id,
            Document.user_id == user_id,
        )
    )
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài liệu",
        )
    return doc


def _resolve_disk_path(storage_path: str) -> Path:
    # storage_path format: /uploads/documents/<user_id>/<filename>
    relative = storage_path.lstrip("/")
    if relative.startswith("uploads/"):
        relative = relative[len("uploads/") :]
    return (settings.upload_dir / relative).resolve()


def _has_gemini_key() -> bool:
    api_key = (settings.gemini_api_key or "").strip()
    return bool(api_key and api_key != "your-gemini-api-key-here")


def _run_background_pdf_ocr(document_id: str, disk_path: Path) -> None:
    """Chạy Gemini OCR ở nền cho PDF scan, sau đó cập nhật PostgreSQL và ChromaDB."""
    db = SessionLocal()
    try:
        doc = db.scalar(select(Document).where(Document.id == document_id))
        if doc is None or not disk_path.is_file():
            return

        ocr_text, page_count, word_count = ocr_pdf_file_with_gemini(disk_path)
        if ocr_text and (word_count or 0) >= (doc.word_count or 0):
            doc.extracted_text = ocr_text
            doc.word_count = word_count
            if page_count:
                doc.page_count = page_count

        doc.ai_status = "ready" if doc.extracted_text else "uploaded"
        doc.processing_progress = 100
        db.commit()

        if doc.extracted_text:
            index_document_chunks(
                document_id=doc.id,
                user_id=doc.user_id,
                subject_id=doc.subject_id,
                document_title=doc.title,
                text=doc.extracted_text,
            )
    except Exception:
        db.rollback()
        try:
            doc = db.scalar(select(Document).where(Document.id == document_id))
            if doc is not None:
                doc.ai_status = "ready" if doc.extracted_text else "uploaded"
                doc.processing_progress = 100
                db.commit()
        except Exception:
            pass
    finally:
        db.close()


@router.get("", response_model=list[DocumentResponse])
def list_documents(
    subject_id: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Document]:
    stmt = select(Document).where(Document.user_id == current_user.id)
    if subject_id and subject_id != "all":
        stmt = stmt.where(Document.subject_id == subject_id)
    stmt = stmt.order_by(Document.created_at.desc())
    return list(db.scalars(stmt))


@router.post(
    "/upload",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    subject_id: str = Form(...),
    title: str | None = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Document:
    # 1. Kiểm tra môn học có thuộc về user hiện tại không
    subject = db.scalar(
        select(Subject).where(
            Subject.id == subject_id,
            Subject.user_id == current_user.id,
        )
    )
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Môn học không tồn tại hoặc không thuộc quyền sở hữu của bạn",
        )

    # 2. Kiểm tra định dạng file
    original_name = Path(file.filename or "untitled").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Định dạng tệp không được hỗ trợ. Chỉ hỗ trợ .PDF, .DOCX, .PPTX, .TXT, .MD",
        )

    # 3. Đọc và kiểm tra dung lượng
    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tệp tải lên đang trống",
        )
    if len(content) > MAX_DOCUMENT_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dung lượng tệp vượt quá giới hạn tối đa 50MB",
        )

    file_type, default_mime = ALLOWED_EXTENSIONS[ext]
    mime_type = (file.content_type or default_mime)[:120]

    # 4. Lưu file gốc vào backend/uploads/documents/<user_id>/<uuid><ext>
    user_docs_dir = settings.upload_dir / "documents" / current_user.id
    user_docs_dir.mkdir(parents=True, exist_ok=True)
    stored_filename = f"{uuid4().hex}{ext}"
    disk_path = user_docs_dir / stored_filename
    disk_path.write_bytes(content)

    storage_path = f"/uploads/documents/{current_user.id}/{stored_filename}"

    # 5. Trích xuất văn bản thật từ tệp (sẵn sàng cho AI / ChromaDB)
    extracted_text, page_count, word_count = extract_text_from_file(disk_path, file_type)
    should_auto_ocr = (
        file_type == "pdf"
        and is_likely_scanned_pdf(page_count, word_count)
        and _has_gemini_key()
    )
    ai_status = "extracting" if should_auto_ocr else ("ready" if extracted_text else "uploaded")
    processing_progress = 40 if should_auto_ocr else 100

    clean_title = (title or "").strip() or Path(original_name).stem or original_name

    # 6. Lưu bản ghi vào PostgreSQL
    doc = Document(
        user_id=current_user.id,
        subject_id=subject.id,
        title=clean_title[:255],
        original_name=original_name[:255],
        storage_path=storage_path,
        file_type=file_type,
        mime_type=mime_type,
        file_size=len(content),
        ai_status=ai_status,
        processing_progress=processing_progress,
        extracted_text=extracted_text,
        page_count=page_count,
        word_count=word_count,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # 7. Nếu là PDF scan thì chạy nền Gemini OCR; ngược lại chỉ mục ChromaDB ngay ở nền
    if should_auto_ocr:
        background_tasks.add_task(_run_background_pdf_ocr, doc.id, disk_path)
    elif extracted_text:
        background_tasks.add_task(
            index_document_chunks,
            document_id=doc.id,
            user_id=current_user.id,
            subject_id=subject.id,
            document_title=doc.title,
            text=extracted_text,
        )

    return doc


@router.post("/{document_id}/ocr", response_model=DocumentDetailResponse)
def run_document_ocr(
    document_id: str,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Document:
    """Quét OCR bằng Gemini cho tệp PDF scan hoặc PDF chứa nhiều ảnh công thức."""
    doc = _get_owned_document(db, document_id, current_user.id)
    if doc.file_type != "pdf":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Chỉ hỗ trợ quét OCR AI cho tệp định dạng PDF.",
        )

    disk_path = _resolve_disk_path(doc.storage_path)
    if not disk_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tệp PDF gốc trên máy chủ.",
        )

    ocr_text, page_count, word_count = ocr_pdf_file_with_gemini(disk_path)
    if not ocr_text:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Không trích xuất được nội dung văn bản từ tệp PDF này.",
        )

    doc.extracted_text = ocr_text
    doc.word_count = word_count
    if page_count:
        doc.page_count = page_count
    doc.ai_status = "ready"
    doc.processing_progress = 100
    db.commit()
    db.refresh(doc)

    background_tasks.add_task(
        index_document_chunks,
        document_id=doc.id,
        user_id=current_user.id,
        subject_id=doc.subject_id,
        document_title=doc.title,
        text=ocr_text,
    )
    return doc


@router.get("/{document_id}", response_model=DocumentDetailResponse)
def get_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Document:
    return _get_owned_document(db, document_id, current_user.id)


@router.get("/{document_id}/download")
def download_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = _get_owned_document(db, document_id, current_user.id)
    disk_path = _resolve_disk_path(doc.storage_path)
    if not disk_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tệp gốc trên máy chủ",
        )
    return FileResponse(
        path=str(disk_path),
        media_type=doc.mime_type,
        filename=doc.original_name,
    )


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    doc = _get_owned_document(db, document_id, current_user.id)
    disk_path = _resolve_disk_path(doc.storage_path)
    try:
        if disk_path.is_file():
            disk_path.unlink()
    except OSError:
        pass
    delete_document_chunks(doc.id)
    db.delete(doc)
    db.commit()
