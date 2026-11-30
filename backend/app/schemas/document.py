from datetime import datetime

from pydantic import BaseModel, ConfigDict


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    subject_id: str
    title: str
    original_name: str
    storage_path: str
    file_type: str
    mime_type: str
    file_size: int
    ai_status: str
    processing_progress: int
    error_message: str | None = None
    page_count: int | None = None
    word_count: int | None = None
    created_at: datetime
    updated_at: datetime


class DocumentDetailResponse(DocumentResponse):
    extracted_text: str | None = None
