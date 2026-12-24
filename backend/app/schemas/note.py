from datetime import datetime

from pydantic import BaseModel, Field


class NoteCreate(BaseModel):
    title: str | None = Field(default=None, max_length=255)
    content: str = Field(default="")
    document_id: str | None = None
    upsert_by_document: bool = False
    subject_id: str | None = None


class NoteUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=255)
    content: str | None = None


class NoteResponse(BaseModel):
    id: str
    user_id: str
    document_id: str | None = None
    document_title: str | None = None
    subject_id: str | None = None
    subject_title: str | None = None
    subject_color: str | None = None
    title: str
    content: str
    created_at: datetime
    updated_at: datetime
