import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

USERNAME_PATTERN = re.compile(r"^[a-z0-9_]{3,24}$")


class UserPreferences(BaseModel):
    ai_language: Literal["vi", "en"] = "vi"
    summary_detail: Literal["concise", "standard", "detailed"] = "standard"
    default_quiz_count: Literal[5, 10, 15, 20] = 10
    default_share_permission: Literal["viewer", "learner"] = "learner"
    allow_username_search: bool = True


class UserUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    full_name: str | None = Field(default=None, min_length=1, max_length=120)
    username: str | None = Field(default=None, max_length=64)
    avatar_url: str | None = Field(default=None, max_length=500)
    avatar_color: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    preferences: UserPreferences | None = None

    @field_validator("name", "full_name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Họ và tên không được để trống")
        return value

    @field_validator("username")
    @classmethod
    def validate_username(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().lstrip("@").strip().lower()
        if not USERNAME_PATTERN.match(normalized):
            raise ValueError(
                "Username phải từ 3–24 ký tự, chỉ gồm chữ thường không dấu, số và dấu gạch dưới (_)."
            )
        return normalized

    @field_validator("avatar_url")
    @classmethod
    def normalize_avatar_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped if stripped else None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)
    confirm_password: str = Field(min_length=6, max_length=128)

    @model_validator(mode="after")
    def validate_passwords(self) -> "ChangePasswordRequest":
        if self.new_password != self.confirm_password:
            raise ValueError("Mật khẩu xác nhận không khớp")
        if self.new_password == self.current_password:
            raise ValueError("Mật khẩu mới phải khác mật khẩu hiện tại")
        return self


class DeleteAccountRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class UserStatsResponse(BaseModel):
    total_subjects: int = 0
    total_documents: int = 0
    total_quizzes: int = 0
    total_flashcards: int = 0
    total_mock_exams: int = 0


class MessageResponse(BaseModel):
    message: str


class UserSearchItem(BaseModel):
    id: str
    name: str
    username: str
    avatar_url: str | None = None
    avatar_color: str = "#0D9488"
