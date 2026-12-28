from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.document import Document
from app.routers.admin import router as admin_router
from app.routers.ai import router as ai_router
from app.routers.auth import router as auth_router
from app.routers.documents import router as documents_router
from app.routers.notes import router as notes_router
from app.routers.study import router as study_router
from app.routers.subjects import router as subjects_router
from app.routers.users import router as users_router

app = FastAPI(
    title="DocuNest API",
    version="0.1.0",
)

# Ensure uploads directory exists
settings.upload_dir.mkdir(parents=True, exist_ok=True)


@app.get("/uploads/documents/{user_id}/{filename}", include_in_schema=False)
def serve_uploaded_document(
    user_id: str,
    filename: str,
    db: Session = Depends(get_db),
):
    """Phục vụ tệp tài liệu; nếu ổ đĩa tạm trên cloud vừa bị xóa thì tự khôi phục từ PostgreSQL."""
    safe_user = Path(user_id).name
    safe_file = Path(filename).name
    disk_path = (settings.upload_dir / "documents" / safe_user / safe_file).resolve()

    if not disk_path.is_file():
        storage_path = f"/uploads/documents/{safe_user}/{safe_file}"
        doc = db.scalar(select(Document).where(Document.storage_path == storage_path))
        if doc is None or not doc.file_data:
            raise HTTPException(status_code=404, detail="Not Found")
        disk_path.parent.mkdir(parents=True, exist_ok=True)
        disk_path.write_bytes(doc.file_data)
        return FileResponse(
            path=str(disk_path),
            media_type=doc.mime_type,
        )

    return FileResponse(path=str(disk_path))


# Serve other static uploaded files
app.mount("/uploads", StaticFiles(directory=str(settings.upload_dir)), name="uploads")

# CORS Middleware to allow Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=r"^https://.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers (mount both root paths and /api/* aliases for compatibility)
app.include_router(auth_router)
app.include_router(subjects_router)
app.include_router(documents_router)
app.include_router(ai_router)
app.include_router(users_router)
app.include_router(study_router)
app.include_router(notes_router)
app.include_router(admin_router)
app.include_router(auth_router, prefix="/api", include_in_schema=False)
app.include_router(subjects_router, prefix="/api", include_in_schema=False)
app.include_router(documents_router, prefix="/api", include_in_schema=False)
app.include_router(ai_router, prefix="/api", include_in_schema=False)
app.include_router(users_router, prefix="/api", include_in_schema=False)
app.include_router(study_router, prefix="/api", include_in_schema=False)
app.include_router(notes_router, prefix="/api", include_in_schema=False)
app.include_router(admin_router, prefix="/api", include_in_schema=False)


@app.get("/health")
def health_check():
    return {"status": "ok"}
