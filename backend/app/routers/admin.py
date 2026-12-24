from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.document import Document
from app.models.subject import Subject
from app.models.user import User
from app.routers.dependencies import require_admin
from app.schemas.admin import (
    AdminDocumentItem,
    AdminStatsResponse,
    AdminUserItem,
    UpdateUserRoleRequest,
    UpdateUserStatusRequest,
)
from app.services.rag_service import delete_document_chunks

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin)],
)


ROOT_ADMIN_IDENTIFIERS = {"admin", "admin@docunest.vn", "admin@docunest.com"}


def _get_root_admin_id(db: Session) -> str | None:
    named_root = db.scalar(
        select(User.id)
        .where(
            User.role == "admin",
            or_(
                func.lower(User.username) == "admin",
                func.lower(User.email).in_(ROOT_ADMIN_IDENTIFIERS),
            ),
        )
        .order_by(User.created_at.asc())
        .limit(1)
    )
    if named_root is not None:
        return named_root
    return db.scalar(
        select(User.id)
        .where(User.role == "admin")
        .order_by(User.created_at.asc())
        .limit(1)
    )


def _is_root_admin(user: User, root_admin_id: str | None = None) -> bool:
    if user.role != "admin":
        return False
    username_lower = (user.username or "").strip().lower()
    email_lower = (user.email or "").strip().lower()
    if username_lower == "admin" or email_lower in ROOT_ADMIN_IDENTIFIERS:
        return True
    return root_admin_id is not None and user.id == root_admin_id


def _build_admin_user_item(
    user: User,
    subject_count: int = 0,
    document_count: int = 0,
    is_root_admin: bool = False,
) -> AdminUserItem:
    return AdminUserItem(
        id=user.id,
        name=user.name,
        email=user.email,
        role="admin" if user.role == "admin" else "user",
        is_active=bool(user.is_active),
        is_root_admin=is_root_admin,
        avatar_url=user.avatar_url,
        avatar_color=user.avatar_color,
        created_at=user.created_at,
        subject_count=subject_count,
        document_count=document_count,
    )


@router.get("/stats", response_model=AdminStatsResponse)
def get_admin_stats(
    db: Session = Depends(get_db),
) -> AdminStatsResponse:
    total_users = db.scalar(select(func.count(User.id))) or 0
    active_users = (
        db.scalar(select(func.count(User.id)).where(User.is_active.is_(True))) or 0
    )
    admin_users = (
        db.scalar(select(func.count(User.id)).where(User.role == "admin")) or 0
    )
    total_subjects = db.scalar(select(func.count(Subject.id))) or 0
    total_documents = db.scalar(select(func.count(Document.id))) or 0

    return AdminStatsResponse(
        total_users=total_users,
        active_users=active_users,
        locked_users=max(0, total_users - active_users),
        admin_users=admin_users,
        total_subjects=total_subjects,
        total_documents=total_documents,
    )


@router.get("/users", response_model=list[AdminUserItem])
def list_admin_users(
    search: str | None = Query(default=None, max_length=120),
    role: Literal["user", "admin"] | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[AdminUserItem]:
    stmt = select(User)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                User.name.ilike(pattern),
                User.email.ilike(pattern),
            )
        )
    if role is not None:
        stmt = stmt.where(User.role == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))

    users = list(db.scalars(stmt.order_by(User.created_at.desc())))
    if not users:
        return []

    user_ids = [u.id for u in users]
    subj_rows = db.execute(
        select(Subject.user_id, func.count(Subject.id))
        .where(Subject.user_id.in_(user_ids))
        .group_by(Subject.user_id)
    ).all()
    doc_rows = db.execute(
        select(Document.user_id, func.count(Document.id))
        .where(Document.user_id.in_(user_ids))
        .group_by(Document.user_id)
    ).all()

    subj_counts = {uid: int(cnt) for uid, cnt in subj_rows}
    doc_counts = {uid: int(cnt) for uid, cnt in doc_rows}
    root_admin_id = _get_root_admin_id(db)

    return [
        _build_admin_user_item(
            u,
            subject_count=subj_counts.get(u.id, 0),
            document_count=doc_counts.get(u.id, 0),
            is_root_admin=_is_root_admin(u, root_admin_id),
        )
        for u in users
    ]


@router.patch("/users/{user_id}/status", response_model=AdminUserItem)
def update_user_status(
    user_id: str,
    data: UpdateUserStatusRequest,
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminUserItem:
    if user_id == current_admin.id and not data.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Không thể tự khóa tài khoản quản trị của chính mình.",
        )

    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy người dùng.",
        )

    root_admin_id = _get_root_admin_id(db)
    target_is_root = _is_root_admin(target, root_admin_id)
    if target_is_root and not data.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Không thể khóa tài khoản Admin gốc của hệ thống.",
        )

    target.is_active = data.is_active
    db.add(target)
    db.commit()
    db.refresh(target)

    subject_count = (
        db.scalar(select(func.count(Subject.id)).where(Subject.user_id == target.id)) or 0
    )
    document_count = (
        db.scalar(select(func.count(Document.id)).where(Document.user_id == target.id)) or 0
    )
    return _build_admin_user_item(
        target,
        subject_count=subject_count,
        document_count=document_count,
        is_root_admin=target_is_root,
    )


@router.patch("/users/{user_id}/role", response_model=AdminUserItem)
def update_user_role(
    user_id: str,
    data: UpdateUserRoleRequest,
    current_admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminUserItem:
    if user_id == current_admin.id and data.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Không thể tự hạ quyền quản trị của chính mình.",
        )

    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy người dùng.",
        )

    root_admin_id = _get_root_admin_id(db)
    target_is_root = _is_root_admin(target, root_admin_id)
    if target_is_root and data.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Không thể hạ quyền tài khoản Admin gốc của hệ thống.",
        )

    target.role = data.role
    db.add(target)
    db.commit()
    db.refresh(target)

    subject_count = (
        db.scalar(select(func.count(Subject.id)).where(Subject.user_id == target.id)) or 0
    )
    document_count = (
        db.scalar(select(func.count(Document.id)).where(Document.user_id == target.id)) or 0
    )
    return _build_admin_user_item(
        target,
        subject_count=subject_count,
        document_count=document_count,
        is_root_admin=target_is_root,
    )


@router.get("/documents", response_model=list[AdminDocumentItem])
def list_admin_documents(
    search: str | None = Query(default=None, max_length=120),
    file_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[AdminDocumentItem]:
    stmt = (
        select(Document, User, Subject)
        .join(User, Document.user_id == User.id)
        .join(Subject, Document.subject_id == Subject.id)
    )
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Document.title.ilike(pattern),
                Document.original_name.ilike(pattern),
                User.email.ilike(pattern),
                User.name.ilike(pattern),
                Subject.title.ilike(pattern),
            )
        )
    if file_type and file_type != "all":
        stmt = stmt.where(Document.file_type == file_type.lower())

    rows = db.execute(stmt.order_by(Document.created_at.desc())).all()
    return [
        AdminDocumentItem(
            id=doc.id,
            title=doc.title,
            original_name=doc.original_name,
            file_type=doc.file_type,
            file_size=doc.file_size,
            page_count=doc.page_count,
            ai_status=doc.ai_status,
            created_at=doc.created_at,
            owner_id=owner.id,
            owner_name=owner.name,
            owner_email=owner.email,
            subject_id=subj.id,
            subject_title=subj.title,
        )
        for doc, owner, subj in rows
    ]


@router.delete("/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_admin_document(
    document_id: str,
    db: Session = Depends(get_db),
) -> None:
    doc = db.get(Document, document_id)
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài liệu.",
        )

    relative = doc.storage_path.lstrip("/")
    if relative.startswith("uploads/"):
        relative = relative[len("uploads/") :]
    disk_path = (settings.upload_dir / relative).resolve()
    try:
        if disk_path.is_file():
            disk_path.unlink()
    except OSError:
        pass

    delete_document_chunks(doc.id)
    db.delete(doc)
    db.commit()
