r"""
Script nâng quyền một tài khoản hiện có lên vai trò 'admin' (và mở khóa nếu đang bị khóa).

Cách dùng (chạy từ thư mục backend/):
    .\venv\Scripts\python.exe scripts\create_admin.py your-email@example.com
    .\venv\Scripts\python.exe scripts\create_admin.py --list
"""

import sys
from pathlib import Path

# Đảm bảo import được package `app` khi chạy từ thư mục `backend/` hoặc bất kỳ đâu
BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.models.user import User  # noqa: E402


def main() -> None:
    db = SessionLocal()
    try:
        if len(sys.argv) < 2 or sys.argv[1] in ("-l", "--list"):
            users = list(db.scalars(select(User).order_by(User.created_at.asc())))
            if not users:
                print("Chưa có tài khoản nào trong cơ sở dữ liệu.")
                return
            print("Danh sách tài khoản hiện có:")
            for u in users:
                status_label = "active" if u.is_active else "locked"
                print(f"  - {u.email} | {u.name} | role={u.role} | {status_label}")
            print(
                "\nĐể nâng quyền Admin, chạy:\n"
                "  .\\venv\\Scripts\\python.exe scripts\\create_admin.py <email>"
            )
            return

        target_email = sys.argv[1].strip().lower()
        user = db.scalar(select(User).where(User.email == target_email))
        if user is None:
            print(f"[LỖI] Không tìm thấy tài khoản với email: {target_email}")
            sys.exit(1)

        user.role = "admin"
        user.is_active = True
        db.add(user)
        db.commit()
        db.refresh(user)
        print(
            f"[OK] Đã nâng quyền Admin thành công cho: {user.name} ({user.email}) "
            f"[role={user.role}, is_active={user.is_active}]"
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()
