from datetime import datetime
from typing import Optional, List, Dict, Any, Literal
from pydantic import BaseModel, EmailStr, Field


# ==========================================
# 1. USER & AUTH SCHEMAS
# ==========================================
class UserBase(BaseModel):
    email: EmailStr
    name: str
    avatar_url: Optional[str] = None


class UserCreate(UserBase):
    password: str


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(UserBase):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# ==========================================
# 2. SUBJECT SCHEMAS
# ==========================================
class SubjectBase(BaseModel):
    title: str
    code: str
    description: Optional[str] = None
    icon: Optional[str] = None
    color_hex: Optional[str] = "#0D9488"
    semester: Optional[str] = None
    credit_hours: Optional[int] = 3


class SubjectCreate(SubjectBase):
    pass


class SubjectUpdate(BaseModel):
    title: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    color_hex: Optional[str] = None
    semester: Optional[str] = None
    credit_hours: Optional[int] = None
    status: Optional[Literal["active", "archived"]] = None


class SubjectResponse(SubjectBase):
    id: str
    status: Literal["active", "archived"]
    user_id: str
    total_documents: int = 0
    total_quizzes: int = 0
    total_flashcards: int = 0
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ==========================================
# 3. DOCUMENT SCHEMAS
# ==========================================
DocumentFileType = Literal["pdf", "docx", "pptx", "txt", "md", "image"]
DocumentAIStatus = Literal["uploaded", "extracting", "summarizing", "embedding", "ready", "error"]


class TableOfContentItem(BaseModel):
    title: str
    page: int
    level: int


class DocumentMetadata(BaseModel):
    page_count: Optional[int] = None
    word_count: Optional[int] = None
    language: Optional[str] = None
    author: Optional[str] = None
    table_of_contents: Optional[List[TableOfContentItem]] = None


class DocumentCreate(BaseModel):
    title: str
    subject_id: str


class DocumentResponse(BaseModel):
    id: str
    title: str
    original_name: str
    file_url: str
    file_type: DocumentFileType
    file_size: int
    subject_id: str
    user_id: str
    ai_status: DocumentAIStatus
    processing_progress: int = 0
    error_message: Optional[str] = None
    metadata: Optional[DocumentMetadata] = None
    summary_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ==========================================
# 4. SUMMARY SCHEMAS
# ==========================================
class SummaryKeyConcept(BaseModel):
    term: str
    definition: str
    page_reference: Optional[int] = None


class SummaryResponse(BaseModel):
    id: str
    document_id: str
    title: str
    short_overview: str
    bullet_points: List[str]
    key_concepts: List[SummaryKeyConcept]
    keywords: List[str]
    estimated_reading_minutes: int
    generated_by_model: str
    version: int = 1
    created_at: datetime
    updated_at: datetime


# ==========================================
# 5. QUIZ SCHEMAS
# ==========================================
QuizDifficulty = Literal["easy", "medium", "hard"]


class QuizOption(BaseModel):
    id: str
    text: str
    is_correct: bool


class QuizCreateRequest(BaseModel):
    document_id: Optional[str] = None
    subject_id: str
    question_count: int = 5
    difficulty: QuizDifficulty = "medium"


class QuizQuestionResponse(BaseModel):
    id: str
    subject_id: str
    document_id: Optional[str] = None
    question: str
    options: List[QuizOption]
    explanation: str
    difficulty: QuizDifficulty
    reference_snippet: Optional[str] = None
    reference_page: Optional[int] = None
    tags: List[str] = []
    created_at: datetime

    class Config:
        from_attributes = True


# ==========================================
# 6. FLASHCARD SCHEMAS
# ==========================================
MasteryLevel = Literal["new", "learning", "reviewing", "mastered"]


class FlashcardCreateRequest(BaseModel):
    document_id: Optional[str] = None
    subject_id: str
    front_content: str
    back_content: str
    hint: Optional[str] = None


class FlashcardReviewRequest(BaseModel):
    rating: Literal["again", "good", "easy"]  # SM-2 grade mapping


class FlashcardResponse(BaseModel):
    id: str
    subject_id: str
    document_id: Optional[str] = None
    front_content: str
    back_content: str
    hint: Optional[str] = None
    mastery_level: MasteryLevel
    ease_factor: float = 2.5
    interval_days: int = 1
    repetitions: int = 0
    next_review_date: str
    last_reviewed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ==========================================
# 7. CHAT & RAG SCHEMAS
# ==========================
class Citation(BaseModel):
    id: str
    document_id: str
    document_title: str
    page_number: Optional[int] = None
    snippet: str
    similarity_score: Optional[float] = None


class ChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    subject_id: Optional[str] = None
    document_id: Optional[str] = None
    content: str


class ChatMessageResponse(BaseModel):
    id: str
    conversation_id: str
    sender: Literal["user", "assistant", "system"]
    content: str
    citations: Optional[List[Citation]] = None
    created_at: datetime
