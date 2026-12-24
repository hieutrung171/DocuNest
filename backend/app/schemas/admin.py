from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class AdminStatsResponse(BaseModel):
    total_users: int
    active_users: int
    locked_users: int
    admin_users: int
    total_subjects: int
    total_documents: int


class AdminUserItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    email: str
    role: Literal["user", "admin"]
    is_active: bool
    is_root_admin: bool = False
    avatar_url: str | None = None
    avatar_color: str = "#0D9488"
    created_at: datetime
    subject_count: int = 0
    document_count: int = 0


class UpdateUserStatusRequest(BaseModel):
    is_active: bool


class UpdateUserRoleRequest(BaseModel):
    role: Literal["user", "admin"]


class AdminDocumentItem(BaseModel):
    id: str
    title: str
    original_name: str
    file_type: str
    file_size: int
    page_count: int | None = None
    ai_status: str
    created_at: datetime
    owner_id: str
    owner_name: str
    owner_email: str
    subject_id: str
    subject_title: str
