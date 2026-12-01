from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class SubjectCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    code: str | None = Field(default=None, max_length=40)
    description: str | None = None
    semester: str | None = Field(default=None, max_length=80)
    credit_hours: int = Field(default=3, ge=1, le=10)
    color_hex: str = Field(default="#0D9488", pattern=r"^#[0-9A-Fa-f]{6}$")

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Tên môn học không được để trống")
        return value

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip().upper()
        return stripped if stripped else None


class SubjectUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    code: str | None = Field(default=None, max_length=40)
    description: str | None = None
    semester: str | None = Field(default=None, max_length=80)
    credit_hours: int | None = Field(default=None, ge=1, le=10)
    color_hex: str | None = Field(
        default=None,
        pattern=r"^#[0-9A-Fa-f]{6}$",
    )

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Tên môn học không được để trống")
        return value

    @field_validator("credit_hours", "color_hex")
    @classmethod
    def reject_null_for_required_fields(cls, value: int | str | None) -> int | str | None:
        if value is None:
            raise ValueError("Giá trị không được để trống")
        return value

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip().upper()
        return stripped if stripped else None


class SubjectResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    code: str | None
    description: str | None
    semester: str | None
    credit_hours: int
    color_hex: str
    total_documents: int = 0
    created_at: datetime
