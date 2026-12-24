from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.document import Document
from app.models.document_share import DocumentShare
from app.models.note import Note
from app.models.subject import Subject
from app.models.user import User
from app.routers.dependencies import get_current_user
from app.schemas.note import NoteCreate, NoteResponse, NoteUpdate

router = APIRouter(prefix="/notes", tags=["notes"])


def _to_response(
    note: Note,
    doc: Document | None = None,
    subject: Subject | None = None,
) -> NoteResponse:
    return NoteResponse(
        id=note.id,
        user_id=note.user_id,
        document_id=note.document_id,
        document_title=doc.title if doc else None,
        subject_id=subject.id if subject else (doc.subject_id if doc else None),
        subject_title=subject.title if subject else None,
        subject_color=subject.color_hex if subject else None,
        title=note.title,
        content=note.content,
        created_at=note.created_at,
        updated_at=note.updated_at,
    )


def _load_note_response(db: Session, note: Note) -> NoteResponse:
    doc: Document | None = None
    subject: Subject | None = None
    if note.document_id:
        doc = db.get(Document, note.document_id)
        if doc and doc.subject_id:
            subject = db.get(Subject, doc.subject_id)
    elif note.subject_id:
        subject = db.get(Subject, note.subject_id)
    return _to_response(note, doc, subject)


def _get_accessible_document(
    db: Session,
    document_id: str,
    user_id: str,
    *,
    require_learner: bool = False,
) -> Document:
    doc = db.get(Document, document_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài liệu hoặc bạn không có quyền truy cập.",
        )
    if doc.user_id == user_id:
        return doc
    share = db.scalar(
        select(DocumentShare).where(
            DocumentShare.document_id == document_id,
            DocumentShare.shared_with_user_id == user_id,
        )
    )
    if not share:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài liệu hoặc bạn không có quyền truy cập.",
        )
    if share.status != "accepted":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn cần chấp nhận lời mời chia sẻ trước khi tạo ghi chú cho tài liệu này.",
        )
    if require_learner and share.permission != "learner":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài liệu ở chế độ Chỉ xem không cho phép tạo hoặc chỉnh sửa ghi chú.",
        )
    return doc


@router.get("", response_model=list[NoteResponse])
def list_notes(
    document_id: str | None = Query(default=None),
    subject_id: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = (
        select(Note, Document, Subject)
        .outerjoin(Document, Note.document_id == Document.id)
        .outerjoin(Subject, func.coalesce(Document.subject_id, Note.subject_id) == Subject.id)
        .where(Note.user_id == current_user.id)
    )

    if document_id:
        stmt = stmt.where(Note.document_id == document_id)

    if subject_id:
        if subject_id == "standalone":
            stmt = stmt.where(Note.document_id.is_(None), Note.subject_id.is_(None))
        else:
            stmt = stmt.where(Subject.id == subject_id)

    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Note.title.ilike(pattern),
                Note.content.ilike(pattern),
                Document.title.ilike(pattern),
            )
        )

    stmt = stmt.order_by(Note.updated_at.desc(), Note.created_at.desc())
    rows = db.execute(stmt).all()
    return [_to_response(note, doc, subject) for note, doc, subject in rows]


@router.post("", response_model=NoteResponse, status_code=status.HTTP_201_CREATED)
def create_or_upsert_note(
    payload: NoteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc: Document | None = None
    if payload.document_id:
        doc = _get_accessible_document(
            db,
            payload.document_id,
            current_user.id,
            require_learner=True,
        )

    if not doc and payload.subject_id:
        subject = db.get(Subject, payload.subject_id)
        if not subject or subject.user_id != current_user.id:
            raise HTTPException(status_code=404, detail="Subject not found")

    now = datetime.now(timezone.utc)

    # Upsert existing note for this document when saving from Focus Mode / document workspace
    if payload.upsert_by_document and payload.document_id:
        existing = db.scalar(
            select(Note)
            .where(
                Note.user_id == current_user.id,
                Note.document_id == payload.document_id,
            )
            .order_by(Note.updated_at.desc())
        )
        if existing:
            if payload.title is not None and payload.title.strip():
                existing.title = payload.title.strip()
            existing.content = payload.content
            existing.updated_at = now
            db.commit()
            db.refresh(existing)
            return _load_note_response(db, existing)

    resolved_title = (
        payload.title.strip()
        if payload.title is not None and payload.title.strip()
        else (doc.title if doc else "")
    )

    note = Note(
        user_id=current_user.id,
        document_id=doc.id if doc else None,
        subject_id=None if doc else payload.subject_id,
        title=resolved_title,
        content=payload.content,
        created_at=now,
        updated_at=now,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return _load_note_response(db, note)


@router.patch("/{note_id}", response_model=NoteResponse)
def update_note(
    note_id: str,
    payload: NoteUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = db.scalar(
        select(Note).where(
            Note.id == note_id,
            Note.user_id == current_user.id,
        )
    )
    if not note:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy ghi chú.",
        )

    if note.document_id:
        _get_accessible_document(
            db,
            note.document_id,
            current_user.id,
            require_learner=True,
        )

    if payload.title is not None:
        note.title = payload.title.strip()
    if payload.content is not None:
        note.content = payload.content
    note.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(note)
    return _load_note_response(db, note)


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(
    note_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = db.scalar(
        select(Note).where(
            Note.id == note_id,
            Note.user_id == current_user.id,
        )
    )
    if not note:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy ghi chú.",
        )

    if note.document_id:
        _get_accessible_document(
            db,
            note.document_id,
            current_user.id,
            require_learner=True,
        )

    db.delete(note)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
