from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

SharePermission = Literal["viewer", "learner"]
ShareStatus = Literal["pending", "accepted"]
DocumentAccessRole = Literal["owner", "learner", "viewer"]


class ShareUserInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    username: str
    avatar_url: str | None = None
    avatar_color: str = "#0D9488"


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
    access_role: DocumentAccessRole = "owner"
    share_id: str | None = None
    owner: ShareUserInfo | None = None


class DocumentShareCreate(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    permission: SharePermission = "learner"


class DocumentShareUpdate(BaseModel):
    permission: SharePermission


class DocumentShareItem(BaseModel):
    id: str
    document_id: str
    permission: SharePermission
    status: ShareStatus = "pending"
    created_at: datetime
    user: ShareUserInfo


class SharedDocumentItem(BaseModel):
    share_id: str
    permission: SharePermission
    status: ShareStatus = "accepted"
    shared_at: datetime
    owner: ShareUserInfo
    subject_title: str | None = None
    document: DocumentResponse


class SharedByMeItem(BaseModel):
    share_id: str
    permission: SharePermission
    status: ShareStatus = "pending"
    shared_at: datetime
    recipient: ShareUserInfo
    subject_title: str | None = None
    document: DocumentResponse
