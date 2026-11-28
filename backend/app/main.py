from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base
from .routers import auth, subjects, documents, ai

# Initialize SQLite tables on startup
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="DocuNest Backend API",
    description="Smart Document Management & AI Study Workspace Backend API",
    version="1.0.0",
)

# Configure CORS Middleware for Frontend (Next.js at http://localhost:3000)
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Health Check Route
@app.get("/api/health", tags=["health"])
def health_check():
    """Health check endpoint to verify backend server status."""
    return {"status": "ok"}


# Include Application Routers
app.include_router(auth.router)
app.include_router(subjects.router)
app.include_router(documents.router)
app.include_router(ai.router)
