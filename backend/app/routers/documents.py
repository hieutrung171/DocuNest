from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.document import Document
from app.models.subject import Subject
from app.models.user import User
from app.routers.dependencies import get_current_user
from app.schemas.document import DocumentDetailResponse, DocumentResponse
from app.services.document_processor import extract_text_from_file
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
    ai_status = "ready" if extracted_text else "uploaded"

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
        processing_progress=100,
        extracted_text=extracted_text,
        page_count=page_count,
        word_count=word_count,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # 7. Tự động đánh chỉ mục vào ChromaDB cho tính năng Chat RAG
    if extracted_text:
        index_document_chunks(
            document_id=doc.id,
            user_id=current_user.id,
            subject_id=subject.id,
            document_title=doc.title,
            text=extracted_text,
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
