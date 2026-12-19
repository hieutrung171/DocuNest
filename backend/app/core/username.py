import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User


def normalize_username_base(email_or_raw: str) -> str:
    """Tạo phần gốc username hợp lệ (chữ thường, số, _) từ email hoặc chuỗi nhập vào."""
    local_part = email_or_raw.strip().lower().split("@")[0]
    cleaned = re.sub(r"[^a-z0-9_]+", "_", local_part).strip("_")
    cleaned = re.sub(r"_+", "_", cleaned)
    if len(cleaned) < 3:
        cleaned = f"{cleaned or 'user'}_dn"
    return cleaned[:20]


def generate_unique_username(
    db: Session,
    email_or_raw: str,
    exclude_user_id: str | None = None,
) -> str:
    """Sinh username duy nhất trong bảng users (3–24 ký tự), tự thêm hậu tố số nếu trùng."""
    base = normalize_username_base(email_or_raw)
    candidate = base
    suffix = 1
    while True:
        stmt = select(User.id).where(User.username == candidate)
        if exclude_user_id:
            stmt = stmt.where(User.id != exclude_user_id)
        if db.scalar(stmt) is None:
            return candidate
        suffix += 1
        candidate = f"{base[:19]}{suffix}"
