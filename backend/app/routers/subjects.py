from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.document import Document
from app.models.subject import Subject
from app.models.user import User
from app.routers.dependencies import get_current_user
from app.schemas.subject import SubjectCreate, SubjectResponse, SubjectUpdate


router = APIRouter(prefix="/subjects", tags=["subjects"])


def get_owned_subject(db: Session, subject_id: str, user_id: str) -> Subject:
    subject = db.scalar(
        select(Subject).where(
            Subject.id == subject_id,
            Subject.user_id == user_id,
        )
    )
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy môn học",
        )
    return subject


@router.get("", response_model=list[SubjectResponse])
def list_subjects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SubjectResponse]:
    subjects = list(
        db.scalars(
            select(Subject)
            .where(Subject.user_id == current_user.id)
            .order_by(Subject.created_at.desc())
        )
    )
    doc_counts = dict(
        db.execute(
            select(Document.subject_id, func.count(Document.id))
            .where(Document.user_id == current_user.id)
            .group_by(Document.subject_id)
        ).all()
    )
    return [
        SubjectResponse(
            id=s.id,
            user_id=s.user_id,
            title=s.title,
            code=s.code,
            description=s.description,
            semester=s.semester,
            credit_hours=s.credit_hours,
            color_hex=s.color_hex,
            total_documents=int(doc_counts.get(s.id, 0)),
            created_at=s.created_at,
        )
        for s in subjects
    ]


@router.post(
    "",
    response_model=SubjectResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_subject(
    data: SubjectCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Subject:
    subject = Subject(
        user_id=current_user.id,
        **data.model_dump(),
    )
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return subject


@router.get("/{subject_id}", response_model=SubjectResponse)
def read_subject(
    subject_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Subject:
    return get_owned_subject(db, subject_id, current_user.id)


@router.patch("/{subject_id}", response_model=SubjectResponse)
def update_subject(
    subject_id: str,
    data: SubjectUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Subject:
    subject = get_owned_subject(db, subject_id, current_user.id)
    for field, value in data.model_dump(exclude_unset=True).items():
        if field == "title" and value is not None:
            value = value.strip()
            if not value:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Tên môn học không được để trống",
                )
        if field == "code" and value is not None:
            value = value.strip().upper() or None
        setattr(subject, field, value)
    db.commit()
    db.refresh(subject)
    return subject


@router.delete("/{subject_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subject(
    subject_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    subject = get_owned_subject(db, subject_id, current_user.id)
    db.delete(subject)
    db.commit()
