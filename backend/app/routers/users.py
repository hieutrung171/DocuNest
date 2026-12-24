from datetime import datetime, timezone
from pathlib import Path
import shutil
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import hash_password, verify_password
from app.models.ai_content import ChatMessage, Flashcard, QuizQuestion, Summary
from app.models.document import Document
from app.models.mock_exam_attempt import MockExamAttempt
from app.models.subject import Subject
from app.models.user import DEFAULT_USER_PREFERENCES, User
from app.routers.dependencies import get_current_user
from app.services.rag_service import delete_user_chunks
from app.schemas.auth import UserResponse
from app.schemas.user import (
    ChangePasswordRequest,
    DeleteAccountRequest,
    MessageResponse,
    UserSearchItem,
    UserStatsResponse,
    UserUpdate,
)

router = APIRouter(prefix="/users", tags=["users"])

ALLOWED_AVATAR_CONTENT_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}
MAX_AVATAR_BYTES = 5 * 1024 * 1024  # 5 MB


def _remove_local_avatar(avatar_url: str | None) -> None:
    if not avatar_url or not avatar_url.startswith("/uploads/avatars/"):
        return
    filename = Path(avatar_url).name
    file_path = settings.upload_dir / "avatars" / filename
    try:
        if file_path.is_file():
            file_path.unlink()
    except OSError:
        pass


@router.get("/search", response_model=list[UserSearchItem])
def search_users(
    q: str = Query(default="", max_length=80),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[UserSearchItem]:
    """Tìm kiếm người dùng đang hoạt động theo username hoặc họ tên để gợi ý chia sẻ."""
    keyword = q.strip().lstrip("@").strip()
    if not keyword:
        return []

    pattern = f"%{keyword}%"
    stmt = (
        select(User)
        .where(
            User.is_active.is_(True),
            User.role == "user",
            User.id != current_user.id,
            or_(
                User.username.ilike(pattern),
                User.name.ilike(pattern),
            ),
        )
        .order_by(User.username.asc())
        .limit(40)
    )
    users = [
        u
        for u in db.scalars(stmt)
        if (u.preferences or {}).get("allow_username_search", True) is not False
    ][:8]
    return [
        UserSearchItem(
            id=u.id,
            name=u.name,
            username=u.username,
            avatar_url=u.avatar_url,
            avatar_color=u.avatar_color,
        )
        for u in users
    ]


@router.get("/me/stats", response_model=UserStatsResponse)
def get_my_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserStatsResponse:
    total_subjects = (
        db.scalar(
            select(func.count(Subject.id)).where(Subject.user_id == current_user.id)
        )
        or 0
    )
    total_documents = (
        db.scalar(
            select(func.count(Document.id)).where(Document.user_id == current_user.id)
        )
        or 0
    )
    total_quizzes = (
        db.scalar(
            select(func.count(QuizQuestion.id)).where(
                QuizQuestion.user_id == current_user.id
            )
        )
        or 0
    )
    total_flashcards = (
        db.scalar(
            select(func.count(Flashcard.id)).where(
                Flashcard.user_id == current_user.id
            )
        )
        or 0
    )
    total_mock_exams = (
        db.scalar(
            select(func.count(MockExamAttempt.id)).where(
                MockExamAttempt.user_id == current_user.id
            )
        )
        or 0
    )
    return UserStatsResponse(
        total_subjects=total_subjects,
        total_documents=total_documents,
        total_quizzes=total_quizzes,
        total_flashcards=total_flashcards,
        total_mock_exams=total_mock_exams,
    )


@router.patch("/me", response_model=UserResponse)
def update_me(
    data: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    update_fields = data.model_dump(exclude_unset=True)

    if "name" in update_fields and update_fields["name"] is not None:
        current_user.name = update_fields["name"]
    elif "full_name" in update_fields and update_fields["full_name"] is not None:
        current_user.name = update_fields["full_name"]

    if "username" in update_fields and update_fields["username"] is not None:
        new_username = update_fields["username"]
        if new_username != current_user.username:
            existing_id = db.scalar(
                select(User.id).where(
                    func.lower(User.username) == new_username,
                    User.id != current_user.id,
                )
            )
            if existing_id is not None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Username @{new_username} đã có người sử dụng. Vui lòng chọn tên khác.",
                )
            current_user.username = new_username

    if "avatar_url" in update_fields:
        new_url = update_fields["avatar_url"]
        if new_url is None and current_user.avatar_url:
            _remove_local_avatar(current_user.avatar_url)
        current_user.avatar_url = new_url

    if "avatar_color" in update_fields and update_fields["avatar_color"] is not None:
        current_user.avatar_color = update_fields["avatar_color"]

    if "preferences" in update_fields and update_fields["preferences"] is not None:
        merged_prefs = {
            **DEFAULT_USER_PREFERENCES,
            **(current_user.preferences or {}),
            **update_fields["preferences"],
        }
        current_user.preferences = merged_prefs

    db.add(current_user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username này đã có người sử dụng. Vui lòng chọn tên khác.",
        ) from exc
    db.refresh(current_user)
    return current_user


@router.post("/me/avatar", response_model=UserResponse)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_AVATAR_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Chỉ hỗ trợ định dạng ảnh JPG, PNG, WEBP hoặc GIF",
        )

    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tệp ảnh trống",
        )
    if len(content) > MAX_AVATAR_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dung lượng ảnh tối đa là 5MB",
        )

    ext = ALLOWED_AVATAR_CONTENT_TYPES[content_type]
    avatars_dir = settings.upload_dir / "avatars"
    avatars_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{current_user.id}_{uuid4().hex[:8]}{ext}"
    file_path = avatars_dir / filename
    file_path.write_bytes(content)

    # Clean up previous avatar file if stored locally
    _remove_local_avatar(current_user.avatar_url)

    current_user.avatar_url = f"/uploads/avatars/{filename}"
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/me/change-password", response_model=MessageResponse)
def change_password(
    data: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    if not verify_password(data.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mật khẩu hiện tại không chính xác",
        )

    current_user.password_hash = hash_password(data.new_password)
    db.add(current_user)
    db.commit()
    return MessageResponse(message="Đổi mật khẩu thành công")


@router.get("/me/export")
def export_my_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    subjects = list(
        db.scalars(
            select(Subject)
            .where(Subject.user_id == current_user.id)
            .order_by(Subject.created_at.desc())
        )
    )
    documents = list(
        db.scalars(
            select(Document)
            .where(Document.user_id == current_user.id)
            .order_by(Document.created_at.desc())
        )
    )
    summaries = list(
        db.scalars(
            select(Summary)
            .where(Summary.user_id == current_user.id)
            .order_by(Summary.created_at.desc())
        )
    )
    quizzes = list(
        db.scalars(
            select(QuizQuestion)
            .where(QuizQuestion.user_id == current_user.id)
            .order_by(QuizQuestion.created_at.desc())
        )
    )
    flashcards = list(
        db.scalars(
            select(Flashcard)
            .where(Flashcard.user_id == current_user.id)
            .order_by(Flashcard.created_at.desc())
        )
    )
    chat_messages = list(
        db.scalars(
            select(ChatMessage)
            .where(ChatMessage.user_id == current_user.id)
            .order_by(ChatMessage.created_at.asc())
        )
    )
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "stats": {
            "subjects": len(subjects),
            "documents": len(documents),
            "summaries": len(summaries),
            "quiz_questions": len(quizzes),
            "flashcards": len(flashcards),
            "chat_messages": len(chat_messages),
        },
        "user": {
            "id": current_user.id,
            "name": current_user.name,
            "email": current_user.email,
            "avatar_url": current_user.avatar_url,
            "avatar_color": current_user.avatar_color,
            "preferences": current_user.preferences or DEFAULT_USER_PREFERENCES,
            "created_at": current_user.created_at.isoformat(),
        },
        "subjects": [
            {
                "id": s.id,
                "title": s.title,
                "code": s.code,
                "description": s.description,
                "semester": s.semester,
                "credit_hours": s.credit_hours,
                "color_hex": s.color_hex,
                "created_at": s.created_at.isoformat(),
            }
            for s in subjects
        ],
        "documents": [
            {
                "id": d.id,
                "subject_id": d.subject_id,
                "title": d.title,
                "original_name": d.original_name,
                "file_type": d.file_type,
                "file_size": d.file_size,
                "page_count": d.page_count,
                "word_count": d.word_count,
                "ai_status": d.ai_status,
                "created_at": d.created_at.isoformat(),
            }
            for d in documents
        ],
        "summaries": [
            {
                "id": sm.id,
                "document_id": sm.document_id,
                "title": sm.title,
                "short_overview": sm.short_overview,
                "bullet_points": sm.bullet_points,
                "key_concepts": sm.key_concepts,
                "keywords": sm.keywords,
                "created_at": sm.created_at.isoformat(),
            }
            for sm in summaries
        ],
        "quiz_questions": [
            {
                "id": q.id,
                "document_id": q.document_id,
                "subject_id": q.subject_id,
                "question": q.question,
                "options": q.options,
                "explanation": q.explanation,
                "difficulty": q.difficulty,
                "tags": q.tags,
                "created_at": q.created_at.isoformat(),
            }
            for q in quizzes
        ],
        "flashcards": [
            {
                "id": f.id,
                "document_id": f.document_id,
                "subject_id": f.subject_id,
                "front_content": f.front_content,
                "back_content": f.back_content,
                "hint": f.hint,
                "mastery_level": f.mastery_level,
                "created_at": f.created_at.isoformat(),
            }
            for f in flashcards
        ],
        "chat_messages": [
            {
                "id": m.id,
                "conversation_id": m.conversation_id,
                "document_id": m.document_id,
                "subject_id": m.subject_id,
                "sender": m.sender,
                "content": m.content,
                "created_at": m.created_at.isoformat(),
            }
            for m in chat_messages
        ],
    }


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_account(
    data: DeleteAccountRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    if not verify_password(data.password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mật khẩu xác nhận không chính xác",
        )

    _remove_local_avatar(current_user.avatar_url)
    user_docs_dir = settings.upload_dir / "documents" / current_user.id
    if user_docs_dir.is_dir():
        shutil.rmtree(user_docs_dir, ignore_errors=True)
    delete_user_chunks(current_user.id)
    db.delete(current_user)
    db.commit()
