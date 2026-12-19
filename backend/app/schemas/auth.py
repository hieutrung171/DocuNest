from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.schemas.user import USERNAME_PATTERN, UserPreferences


class UserRegister(BaseModel):
    name: str | None = Field(default=None, max_length=120)
    full_name: str | None = Field(default=None, max_length=120)
    username: str = Field(min_length=3, max_length=64)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)

    @field_validator("username")
    @classmethod
    def validate_username(cls, value: str) -> str:
        normalized = value.strip().lstrip("@").strip().lower()
        if not USERNAME_PATTERN.match(normalized):
            raise ValueError(
                "Username phải từ 3–24 ký tự, chỉ gồm chữ thường không dấu, số và dấu gạch dưới (_)."
            )
        return normalized

    @model_validator(mode="after")
    def validate_display_name(self) -> "UserRegister":
        resolved = (self.name or self.full_name or "").strip()
        if not resolved:
            raise ValueError("Họ và tên không được để trống")
        self.name = resolved
        return self


class UserLogin(BaseModel):
    identifier: str | None = Field(default=None, max_length=255)
    email: str | None = Field(default=None, max_length=255)
    username: str | None = Field(default=None, max_length=255)
    password: str = Field(min_length=1, max_length=128)

    @model_validator(mode="after")
    def resolve_identifier(self) -> "UserLogin":
        raw = self.identifier or self.email or self.username or ""
        cleaned = raw.strip()
        if cleaned.startswith("@"):
            cleaned = cleaned[1:].strip()
        if not cleaned:
            raise ValueError("Vui lòng nhập email hoặc username")
        self.identifier = cleaned.lower()
        return self


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    username: str
    email: str
    role: Literal["user", "admin"] = "user"
    is_active: bool = True
    avatar_url: str | None = None
    avatar_color: str = "#0D9488"
    preferences: UserPreferences = Field(default_factory=UserPreferences)
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ForgotPasswordResponse(BaseModel):
    message: str
    email_sent: bool = False
    dev_otp: str | None = None


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    new_password: str = Field(min_length=6, max_length=128)
    confirm_password: str = Field(min_length=6, max_length=128)

    @model_validator(mode="after")
    def validate_match(self) -> "ResetPasswordRequest":
        if self.new_password != self.confirm_password:
            raise ValueError("Mật khẩu xác nhận không khớp")
        return self


class ResetPasswordResponse(BaseModel):
    message: str
