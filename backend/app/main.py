from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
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

# Ensure uploads directory exists and serve static uploaded files (e.g. avatars)
settings.upload_dir.mkdir(parents=True, exist_ok=True)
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
