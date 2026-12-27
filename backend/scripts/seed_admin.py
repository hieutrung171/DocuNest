"""Idempotent seed script to ensure a default admin account exists."""

import os
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import func, or_, select  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.models.user import User  # noqa: E402


def main() -> None:
    username = os.getenv("DEFAULT_ADMIN_USERNAME", "admin").strip().lower()
    email = os.getenv("DEFAULT_ADMIN_EMAIL", "admin@docunest.id.vn").strip().lower()
    password = os.getenv("DEFAULT_ADMIN_PASSWORD", "admin@123")
    name = os.getenv("DEFAULT_ADMIN_NAME", "Administrator").strip()

    db = SessionLocal()
    try:
        existing = db.scalar(
            select(User).where(
                or_(
                    func.lower(User.username) == username,
                    func.lower(User.email) == email,
                )
            )
        )
        if existing is not None:
            if existing.role != "admin" or not existing.is_active:
                existing.role = "admin"
                existing.is_active = True
                db.add(existing)
                db.commit()
                print(f"[seed_admin] Promoted existing user @{existing.username} to admin.")
            else:
                print(f"[seed_admin] Admin @{existing.username} already exists.")
            return

        admin = User(
            name=name,
            username=username,
            email=email,
            password_hash=hash_password(password),
            role="admin",
            is_active=True,
        )
        db.add(admin)
        db.commit()
        print(f"[seed_admin] Created default admin @{username} ({email}).")
    finally:
        db.close()


if __name__ == "__main__":
    main()
