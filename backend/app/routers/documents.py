import gc
from datetime import datetime, timedelta, timezone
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
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal, get_db
from app.models.document import Document
from app.models.document_share import DocumentShare
from app.models.subject import Subject
from app.models.user import User
from app.routers.dependencies import get_current_user
from app.schemas.document import (
    DocumentAccessRole,
    DocumentDetailResponse,
    DocumentResponse,
    DocumentShareCreate,
    DocumentShareItem,
    DocumentShareUpdate,
    SharedByMeItem,
    SharedDocumentItem,
    SharePermission,
    ShareStatus,
    ShareUserInfo,
)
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


def _get_accessible_document(
    db: Session, document_id: str, user_id: str
) -> tuple[Document, DocumentAccessRole, DocumentShare | None]:
    doc = db.scalar(select(Document).where(Document.id == document_id))
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài liệu",
        )
    if doc.user_id == user_id:
        return doc, "owner", None

    share = db.scalar(
        select(DocumentShare).where(
            DocumentShare.document_id == doc.id,
            DocumentShare.shared_with_user_id == user_id,
        )
    )
    if share is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài liệu",
        )
    if share.status != "accepted":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn cần chấp nhận lời mời chia sẻ trước khi truy cập tài liệu này.",
        )

    role: DocumentAccessRole = "viewer" if share.permission == "viewer" else "learner"
    return doc, role, share


def _normalize_share_status(raw: str | None) -> ShareStatus:
    return "accepted" if raw == "accepted" else "pending"


def _to_share_user_info(u: User) -> ShareUserInfo:
    return ShareUserInfo(
        id=u.id,
        name=u.name,
        username=u.username,
        avatar_url=u.avatar_url,
        avatar_color=u.avatar_color,
    )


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
        if doc is None:
            return
        if not disk_path.is_file():
            doc.ai_status = "ready" if doc.extracted_text else "uploaded"
            doc.processing_progress = 100
            db.commit()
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
    docs = list(db.scalars(stmt))

    # Tự động gỡ kẹt các tài liệu đang ở trạng thái 'extracting' quá 3 phút (vd: server restart giữa chừng lúc chạy OCR)
    stale_cutoff = datetime.now(timezone.utc) - timedelta(minutes=3)
    recovered = False
    for doc in docs:
        if doc.ai_status == "extracting" and doc.created_at:
            created_utc = (
                doc.created_at
                if doc.created_at.tzinfo is not None
                else doc.created_at.replace(tzinfo=timezone.utc)
            )
            if created_utc < stale_cutoff:
                doc.ai_status = "ready" if doc.extracted_text else "uploaded"
                doc.processing_progress = 100
                recovered = True
    if recovered:
        db.commit()

    return docs


@router.get("/shared-with-me", response_model=list[SharedDocumentItem])
def list_shared_with_me(
    share_status: ShareStatus | None = Query(default=None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SharedDocumentItem]:
    """Lấy danh sách tài liệu người khác đã chia sẻ cho người dùng hiện tại (gồm cả pending & accepted)."""
    stmt = (
        select(DocumentShare, Document, User, Subject.title)
        .join(Document, Document.id == DocumentShare.document_id)
        .join(User, User.id == DocumentShare.owner_id)
        .outerjoin(Subject, Subject.id == Document.subject_id)
        .where(DocumentShare.shared_with_user_id == current_user.id)
    )
    if share_status is not None:
        stmt = stmt.where(DocumentShare.status == share_status)
    rows = db.execute(stmt.order_by(DocumentShare.created_at.desc())).all()

    items: list[SharedDocumentItem] = []
    for share, doc, owner, subject_title in rows:
        perm: SharePermission = "viewer" if share.permission == "viewer" else "learner"
        items.append(
            SharedDocumentItem(
                share_id=share.id,
                permission=perm,
                status=_normalize_share_status(share.status),
                shared_at=share.created_at,
                owner=_to_share_user_info(owner),
                subject_title=subject_title,
                document=DocumentResponse.model_validate(doc),
            )
        )
    return items


@router.get("/shared-by-me", response_model=list[SharedByMeItem])
def list_shared_by_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SharedByMeItem]:
    """Lấy danh sách tài liệu mà người dùng hiện tại đã chia sẻ cho người khác."""
    rows = db.execute(
        select(DocumentShare, Document, User, Subject.title)
        .join(Document, Document.id == DocumentShare.document_id)
        .join(User, User.id == DocumentShare.shared_with_user_id)
        .outerjoin(Subject, Subject.id == Document.subject_id)
        .where(DocumentShare.owner_id == current_user.id)
        .order_by(DocumentShare.created_at.desc())
    ).all()

    items: list[SharedByMeItem] = []
    for share, doc, recipient, subject_title in rows:
        perm: SharePermission = "viewer" if share.permission == "viewer" else "learner"
        items.append(
            SharedByMeItem(
                share_id=share.id,
                permission=perm,
                status=_normalize_share_status(share.status),
                shared_at=share.created_at,
                recipient=_to_share_user_info(recipient),
                subject_title=subject_title,
                document=DocumentResponse.model_validate(doc),
            )
        )
    return items


@router.post("/shares/{share_id}/accept", response_model=SharedDocumentItem)
def accept_document_share(
    share_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SharedDocumentItem:
    """Người nhận chấp nhận lời mời chia sẻ tài liệu."""
    share = db.scalar(select(DocumentShare).where(DocumentShare.id == share_id))
    if share is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy lời mời chia sẻ.",
        )
    if share.shared_with_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn không có quyền chấp nhận lời mời này.",
        )

    share.status = "accepted"
    db.add(share)
    db.commit()
    db.refresh(share)

    row = db.execute(
        select(Document, User, Subject.title)
        .join(User, User.id == Document.user_id)
        .outerjoin(Subject, Subject.id == Document.subject_id)
        .where(Document.id == share.document_id)
    ).first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tài liệu không còn tồn tại.",
        )
    doc, owner, subject_title = row
    perm: SharePermission = "viewer" if share.permission == "viewer" else "learner"
    return SharedDocumentItem(
        share_id=share.id,
        permission=perm,
        status="accepted",
        shared_at=share.created_at,
        owner=_to_share_user_info(owner),
        subject_title=subject_title,
        document=DocumentResponse.model_validate(doc),
    )


@router.post(
    "/shares/{share_id}/decline",
    status_code=status.HTTP_204_NO_CONTENT,
)
def decline_document_share(
    share_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Người nhận từ chối lời mời chia sẻ tài liệu (xóa bản ghi khỏi DB)."""
    share = db.scalar(select(DocumentShare).where(DocumentShare.id == share_id))
    if share is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy lời mời chia sẻ.",
        )
    if share.shared_with_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn không có quyền từ chối lời mời này.",
        )
    db.delete(share)
    db.commit()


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

    file_size = len(content)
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

    # 6. Lưu bản ghi + nội dung tệp gốc vào PostgreSQL (bền vững khi Render restart)
    doc = Document(
        user_id=current_user.id,
        subject_id=subject.id,
        title=clean_title[:255],
        original_name=original_name[:255],
        storage_path=storage_path,
        file_type=file_type,
        mime_type=mime_type,
        file_size=file_size,
        file_data=content,
        ai_status=ai_status,
        processing_progress=processing_progress,
        extracted_text=extracted_text,
        page_count=page_count,
        word_count=word_count,
    )
    db.add(doc)
    db.commit()
    del content
    db.refresh(doc)
    gc.collect()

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
        if doc.file_data:
            disk_path.parent.mkdir(parents=True, exist_ok=True)
            disk_path.write_bytes(doc.file_data)
        else:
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


@router.post(
    "/{document_id}/share",
    response_model=DocumentShareItem,
    status_code=status.HTTP_201_CREATED,
)
def share_document(
    document_id: str,
    data: DocumentShareCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentShareItem:
    """Chủ sở hữu chia sẻ tài liệu cho người dùng khác qua username."""
    doc = _get_owned_document(db, document_id, current_user.id)

    clean_username = data.username.strip().lstrip("@").strip().lower()
    if not clean_username:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng nhập username hợp lệ.",
        )

    target_user = db.scalar(
        select(User).where(
            func.lower(User.username) == clean_username,
            User.is_active.is_(True),
            User.role == "user",
        )
    )
    if target_user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Không tìm thấy người dùng @{clean_username}.",
        )

    if target_user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bạn không thể tự chia sẻ tài liệu cho chính mình.",
        )

    if (target_user.preferences or {}).get("allow_username_search", True) is False:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"@{target_user.username} hiện không nhận lời mời chia sẻ tài liệu.",
        )

    existing = db.scalar(
        select(DocumentShare).where(
            DocumentShare.document_id == doc.id,
            DocumentShare.shared_with_user_id == target_user.id,
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Tài liệu này đã được chia sẻ với @{target_user.username}.",
        )

    share = DocumentShare(
        document_id=doc.id,
        owner_id=current_user.id,
        shared_with_user_id=target_user.id,
        permission=data.permission,
        status="pending",
    )
    db.add(share)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Tài liệu này đã được chia sẻ với @{target_user.username}.",
        ) from exc
    db.refresh(share)

    perm: SharePermission = "viewer" if share.permission == "viewer" else "learner"
    return DocumentShareItem(
        id=share.id,
        document_id=share.document_id,
        permission=perm,
        status=_normalize_share_status(share.status),
        created_at=share.created_at,
        user=_to_share_user_info(target_user),
    )


@router.get("/{document_id}/shares", response_model=list[DocumentShareItem])
def list_document_shares(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DocumentShareItem]:
    """Lấy danh sách những người đang được chia sẻ tài liệu (chỉ chủ sở hữu)."""
    doc = _get_owned_document(db, document_id, current_user.id)
    rows = db.execute(
        select(DocumentShare, User)
        .join(User, User.id == DocumentShare.shared_with_user_id)
        .where(DocumentShare.document_id == doc.id)
        .order_by(DocumentShare.created_at.desc())
    ).all()

    return [
        DocumentShareItem(
            id=share.id,
            document_id=share.document_id,
            permission="viewer" if share.permission == "viewer" else "learner",
            status=_normalize_share_status(share.status),
            created_at=share.created_at,
            user=_to_share_user_info(recipient),
        )
        for share, recipient in rows
    ]


@router.patch(
    "/{document_id}/shares/{share_id}",
    response_model=DocumentShareItem,
)
def update_document_share_permission(
    document_id: str,
    share_id: str,
    data: DocumentShareUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentShareItem:
    """Chủ sở hữu thay đổi quyền truy cập giữa viewer và learner."""
    doc = _get_owned_document(db, document_id, current_user.id)
    share = db.scalar(
        select(DocumentShare).where(
            DocumentShare.id == share_id,
            DocumentShare.document_id == doc.id,
        )
    )
    if share is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy bản ghi chia sẻ.",
        )

    share.permission = data.permission
    db.add(share)
    db.commit()
    db.refresh(share)

    recipient = db.scalar(select(User).where(User.id == share.shared_with_user_id))
    if recipient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Người dùng nhận chia sẻ không còn tồn tại.",
        )

    perm: SharePermission = "viewer" if share.permission == "viewer" else "learner"
    return DocumentShareItem(
        id=share.id,
        document_id=share.document_id,
        permission=perm,
        status=_normalize_share_status(share.status),
        created_at=share.created_at,
        user=_to_share_user_info(recipient),
    )


@router.delete(
    "/{document_id}/shares/{share_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_document_share(
    document_id: str,
    share_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    """Thu hồi quyền truy cập (chủ sở hữu thu hồi hoặc người nhận tự rời khỏi chia sẻ)."""
    share = db.scalar(
        select(DocumentShare).where(
            DocumentShare.id == share_id,
            DocumentShare.document_id == document_id,
        )
    )
    if share is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy bản ghi chia sẻ.",
        )

    if (
        share.owner_id != current_user.id
        and share.shared_with_user_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn không có quyền thu hồi chia sẻ này.",
        )

    db.delete(share)
    db.commit()


@router.get("/{document_id}", response_model=DocumentDetailResponse)
def get_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    doc, access_role, share = _get_accessible_document(db, document_id, current_user.id)
    owner_user = db.scalar(select(User).where(User.id == doc.user_id))
    base = DocumentDetailResponse.model_validate(doc)
    base.access_role = access_role
    base.share_id = share.id if share else None
    base.owner = _to_share_user_info(owner_user) if owner_user else None
    return base


@router.get("/{document_id}/download")
def download_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc, access_role, _ = _get_accessible_document(db, document_id, current_user.id)
    if access_role == "viewer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài liệu ở chế độ Chỉ xem không cho phép tải xuống",
        )
    disk_path = _resolve_disk_path(doc.storage_path)
    if not disk_path.is_file():
        if doc.file_data:
            disk_path.parent.mkdir(parents=True, exist_ok=True)
            disk_path.write_bytes(doc.file_data)
        else:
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
