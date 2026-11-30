from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator


class UserPreferences(BaseModel):
    ai_language: Literal["vi", "en"] = "vi"
    summary_detail: Literal["concise", "standard", "detailed"] = "standard"
    default_quiz_count: Literal[5, 10, 15, 20] = 10


class UserUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    avatar_url: str | None = Field(default=None, max_length=500)
    avatar_color: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    preferences: UserPreferences | None = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Họ và tên không được để trống")
        return value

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


class MessageResponse(BaseModel):
    message: str
