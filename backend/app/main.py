from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.routers.ai import router as ai_router
from app.routers.auth import router as auth_router
from app.routers.documents import router as documents_router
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
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth_router)
app.include_router(subjects_router)
app.include_router(documents_router)
app.include_router(ai_router)
app.include_router(users_router)


@app.get("/health")
def health_check():
    return {"status": "ok"}
