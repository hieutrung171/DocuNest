from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..schemas import SubjectCreate, SubjectUpdate, SubjectResponse

router = APIRouter(prefix="/api/subjects", tags=["subjects"])


@router.get("/", response_model=List[SubjectResponse])
def get_subjects(db: Session = Depends(get_db)):
    """Placeholder: List all subjects belonging to the authenticated user."""
    # TODO: Query subjects filtered by user_id
    return []


@router.post("/", response_model=SubjectResponse, status_code=status.HTTP_201_CREATED)
def create_subject(subject_data: SubjectCreate, db: Session = Depends(get_db)):
    """Placeholder: Create a new subject."""
    # TODO: Save subject to database
    raise HTTPException(status_code=501, detail="Create subject endpoint not yet implemented")


@router.get("/{subject_id}", response_model=SubjectResponse)
def get_subject(subject_id: str, db: Session = Depends(get_db)):
    """Placeholder: Retrieve details of a specific subject."""
    # TODO: Find subject by ID
    raise HTTPException(status_code=501, detail="Get subject endpoint not yet implemented")


@router.put("/{subject_id}", response_model=SubjectResponse)
def update_subject(subject_id: str, subject_data: SubjectUpdate, db: Session = Depends(get_db)):
    """Placeholder: Update an existing subject."""
    # TODO: Update subject attributes
    raise HTTPException(status_code=501, detail="Update subject endpoint not yet implemented")


@router.delete("/{subject_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subject(subject_id: str, db: Session = Depends(get_db)):
    """Placeholder: Delete a subject and cascade delete related documents."""
    # TODO: Remove subject from database
    raise HTTPException(status_code=501, detail="Delete subject endpoint not yet implemented")
