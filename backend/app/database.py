import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from dotenv import load_dotenv

load_dotenv()

# Database URL: default to local SQLite database
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./docunest.db")

# check_same_thread=False is required only for SQLite
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """Dependency injection helper for FastAPI routes to provide database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
