import datetime
from sqlalchemy import (
    Column,
    String,
    Integer,
    Float,
    Boolean,
    DateTime,
    ForeignKey,
    Text,
    JSON
)
from sqlalchemy.orm import relationship
from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    hashed_password = Column(String, nullable=True)  # Nullable for OAuth accounts
    avatar_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    subjects = relationship("Subject", back_populates="user", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="user", cascade="all, delete-orphan")


class Subject(Base):
    __tablename__ = "subjects"

    id = Column(String, primary_key=True, index=True)
    title = Column(String, nullable=False)
    code = Column(String, nullable=False, index=True)
    description = Column(Text, nullable=True)
    icon = Column(String, nullable=True)
    color_hex = Column(String, default="#0D9488")
    semester = Column(String, nullable=True)
    credit_hours = Column(Integer, default=3)
    status = Column(String, default="active")  # 'active' | 'archived'
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="subjects")
    documents = relationship("Document", back_populates="subject", cascade="all, delete-orphan")
    quizzes = relationship("Quiz", back_populates="subject", cascade="all, delete-orphan")
    flashcards = relationship("Flashcard", back_populates="subject", cascade="all, delete-orphan")


class Document(Base):
    __tablename__ = "documents"

    id = Column(String, primary_key=True, index=True)
    title = Column(String, nullable=False)
    original_name = Column(String, nullable=False)
    file_url = Column(String, nullable=False)
    file_type = Column(String, nullable=False)  # 'pdf' | 'docx' | 'pptx' | 'txt' | 'md'
    file_size = Column(Integer, nullable=False)
    subject_id = Column(String, ForeignKey("subjects.id"), nullable=False)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    
    # AI processing status
    ai_status = Column(String, default="uploaded")  # 'uploaded' | 'extracting' | 'summarizing' | 'embedding' | 'ready' | 'error'
    processing_progress = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    
    # Technical metadata (pageCount, wordCount, etc.)
    doc_metadata = Column(JSON, nullable=True)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    subject = relationship("Subject", back_populates="documents")
    user = relationship("User", back_populates="documents")
    quizzes = relationship("Quiz", back_populates="document", cascade="all, delete-orphan")
    flashcards = relationship("Flashcard", back_populates="document", cascade="all, delete-orphan")


class Quiz(Base):
    __tablename__ = "quizzes"

    id = Column(String, primary_key=True, index=True)
    subject_id = Column(String, ForeignKey("subjects.id"), nullable=False)
    document_id = Column(String, ForeignKey("documents.id"), nullable=True)
    question = Column(Text, nullable=False)
    options = Column(JSON, nullable=False)  # [{"id": "opt_a", "text": "...", "isCorrect": true}]
    explanation = Column(Text, nullable=False)
    difficulty = Column(String, default="medium")  # 'easy' | 'medium' | 'hard'
    reference_snippet = Column(Text, nullable=True)
    reference_page = Column(Integer, nullable=True)
    tags = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    subject = relationship("Subject", back_populates="quizzes")
    document = relationship("Document", back_populates="quizzes")


class Flashcard(Base):
    __tablename__ = "flashcards"

    id = Column(String, primary_key=True, index=True)
    subject_id = Column(String, ForeignKey("subjects.id"), nullable=False)
    document_id = Column(String, ForeignKey("documents.id"), nullable=True)
    front_content = Column(Text, nullable=False)
    back_content = Column(Text, nullable=False)
    hint = Column(Text, nullable=True)
    mastery_level = Column(String, default="new")  # 'new' | 'learning' | 'reviewing' | 'mastered'
    ease_factor = Column(Float, default=2.5)
    interval_days = Column(Integer, default=1)
    repetitions = Column(Integer, default=0)
    next_review_date = Column(String, nullable=False)
    last_reviewed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    subject = relationship("Subject", back_populates="flashcards")
    document = relationship("Document", back_populates="flashcards")
