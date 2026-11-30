from pathlib import Path

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.database import get_db
from app.models.document import Document
from app.models.subject import Subject
from app.models.user import User
from app.schemas.document import DocumentResponse, DocumentUpdate
from app.services.storage import (
    delete_stored_file,
    get_file_type,
    resolve_storage_path,
    safe_original_name,
    save_upload,
)


router = APIRouter(prefix="/documents", tags=["documents"])


def get_owned_document(db: Session, document_id: str, user_id: str) -> Document:
    document = db.scalar(
        select(Document).where(
            Document.id == document_id,
            Document.user_id == user_id,
        )
    )
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài liệu",
        )
    return document


def as_document_response(document: Document) -> DocumentResponse:
    return DocumentResponse(
        id=document.id,
        user_id=document.user_id,
        subject_id=document.subject_id,
        title=document.title,
        original_name=document.original_name,
        file_type=document.file_type,
        file_size=document.file_size,
        ai_status=document.ai_status,
        processing_progress=document.processing_progress,
        page_count=document.page_count,
        created_at=document.created_at,
        updated_at=document.updated_at,
        download_url=f"/documents/{document.id}/download",
    )


@router.get("", response_model=list[DocumentResponse])
def list_documents(
    subject_id: str | None = None,
    file_type: str | None = Query(
        default=None,
        pattern=r"^(pdf|docx|pptx|txt|md)$",
    ),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DocumentResponse]:
    query = select(Document).where(Document.user_id == current_user.id)
    if subject_id is not None:
        query = query.where(Document.subject_id == subject_id)
    if file_type is not None:
        query = query.where(Document.file_type == file_type)
    documents = db.scalars(
        query.order_by(Document.created_at.desc()).offset(skip).limit(limit)
    )
    return [as_document_response(document) for document in documents]


@router.post(
    "/upload",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_document(
    subject_id: str = Form(...),
    title: str | None = Form(default=None, max_length=200),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentResponse:
    subject = db.scalar(
        select(Subject).where(
            Subject.id == subject_id,
            Subject.user_id == current_user.id,
        )
    )
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy môn học",
        )

    original_name = safe_original_name(file.filename)
    file_type = get_file_type(original_name)
    document_title = (title or Path(original_name).stem).strip()
    if not document_title:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Tên tài liệu không được để trống",
        )
    if len(document_title) > 200:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Tên tài liệu không được vượt quá 200 ký tự",
        )

    storage_key: str | None = None
    try:
        storage_key, actual_type, file_size = await save_upload(
            file,
            user_id=current_user.id,
            original_name=original_name,
        )
        if actual_type != file_type:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Không xác định được loại file",
            )

        document = Document(
            user_id=current_user.id,
            subject_id=subject.id,
            title=document_title,
            original_name=original_name,
            storage_key=storage_key,
            file_type=file_type,
            file_size=file_size,
        )
        db.add(document)
        db.commit()
        db.refresh(document)
        return as_document_response(document)
    except SQLAlchemyError:
        db.rollback()
        if storage_key is not None:
            delete_stored_file(storage_key)
        raise
    finally:
        await file.close()


@router.get("/{document_id}", response_model=DocumentResponse)
def read_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentResponse:
    return as_document_response(
        get_owned_document(db, document_id, current_user.id)
    )


@router.get("/{document_id}/download")
def download_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    document = get_owned_document(db, document_id, current_user.id)
    path = resolve_storage_path(document.storage_key)
    if not path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File không còn tồn tại trên máy chủ",
        )
    return FileResponse(
        path,
        filename=document.original_name,
        media_type="application/octet-stream",
    )


@router.patch("/{document_id}", response_model=DocumentResponse)
def update_document(
    document_id: str,
    data: DocumentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentResponse:
    document = get_owned_document(db, document_id, current_user.id)
    document.title = data.title
    db.commit()
    db.refresh(document)
    return as_document_response(document)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    document = get_owned_document(db, document_id, current_user.id)
    storage_key = document.storage_key
    db.delete(document)
    db.commit()
    delete_stored_file(storage_key)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
