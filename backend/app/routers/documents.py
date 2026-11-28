from typing import List, Optional
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..schemas import DocumentResponse

router = APIRouter(prefix="/api/documents", tags=["documents"])


@router.get("/", response_model=List[DocumentResponse])
def get_documents(subject_id: Optional[str] = None, db: Session = Depends(get_db)):
    """Placeholder: List all documents with optional filtering by subject_id."""
    # TODO: Query documents from database
    return []


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    subject_id: str = Form(...),
    title: Optional[str] = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    """
    Placeholder: Upload a document file (PDF, DOCX, PPTX).
    Saves file to uploads/ directory, creates DB record, and triggers async parsing/embedding task.
    """
    # TODO: Validate extension, save file, trigger parser service
    raise HTTPException(status_code=501, detail="Upload document endpoint not yet implemented")


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(document_id: str, db: Session = Depends(get_db)):
    """Placeholder: Retrieve document details and processing status."""
    # TODO: Fetch document by ID
    raise HTTPException(status_code=501, detail="Get document endpoint not yet implemented")


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: str, db: Session = Depends(get_db)):
    """Placeholder: Delete a document, its physical file, and vector embeddings in ChromaDB."""
    # TODO: Remove file from storage and embeddings from ChromaDB
    raise HTTPException(status_code=501, detail="Delete document endpoint not yet implemented")
