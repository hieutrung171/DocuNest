from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


DocumentFileType = Literal["pdf", "docx", "pptx", "txt", "md"]


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    subject_id: str
    title: str
    original_name: str
    file_type: DocumentFileType
    file_size: int
    ai_status: str
    processing_progress: int
    page_count: int | None
    created_at: datetime
    updated_at: datetime
    download_url: str


class DocumentUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=200)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Tên tài liệu không được để trống")
        return value
