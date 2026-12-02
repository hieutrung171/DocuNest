from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class SummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    document_id: str
    title: str
    short_overview: str
    bullet_points: list[str]
    key_concepts: list[dict[str, Any]]
    keywords: list[str]
    estimated_reading_minutes: int
    generated_by_model: str
    version: int
    created_at: datetime
    updated_at: datetime


class GenerateQuizRequest(BaseModel):
    count: int = Field(default=5, ge=1, le=20)
    difficulty: Literal["easy", "medium", "hard"] = "medium"


class QuizQuestionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    document_id: str
    subject_id: str
    question: str
    options: list[dict[str, Any]]
    explanation: str
    difficulty: str
    reference_snippet: str | None = None
    reference_page: int | None = None
    tags: list[str]
    created_at: datetime


class GenerateFlashcardsRequest(BaseModel):
    count: int = Field(default=8, ge=1, le=20)


class CreateManualFlashcardRequest(BaseModel):
    front_content: str = Field(min_length=1, max_length=1000)
    back_content: str = Field(min_length=1, max_length=2000)
    hint: str | None = Field(default=None, max_length=500)


class RateFlashcardRequest(BaseModel):
    rating: Literal["again", "good", "easy"]


class FlashcardResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    document_id: str
    subject_id: str
    front_content: str
    back_content: str
    hint: str | None = None
    mastery_level: str
    ease_factor: float
    interval_days: int
    repetitions: int
    next_review_date: datetime
    last_reviewed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class ChatRequest(BaseModel):
    query: str = Field(min_length=1, max_length=4000)
    document_id: str | None = None
    subject_id: str | None = None
    conversation_id: str | None = None


class ChatMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    document_id: str | None = None
    subject_id: str | None = None
    conversation_id: str
    sender: str
    content: str
    citations: list[dict[str, Any]]
    created_at: datetime


class ChatExchangeResponse(BaseModel):
    user_message: ChatMessageResponse
    assistant_message: ChatMessageResponse


class ExplainTopicRequest(BaseModel):
    topic: str = Field(min_length=1, max_length=255)


class ExplainTopicResponse(BaseModel):
    topic: str
    explanation: str


class GenerateMockExamRequest(BaseModel):
    subject_id: str = Field(min_length=1)
    easy_count: int = Field(default=4, ge=0, le=30)
    medium_count: int = Field(default=4, ge=0, le=30)
    hard_count: int = Field(default=2, ge=0, le=30)
    duration_minutes: int = Field(default=15, ge=1, le=180)


class MockExamQuestionItem(BaseModel):
    id: str
    document_id: str
    document_title: str
    question: str
    options: list[dict[str, Any]]
    explanation: str
    difficulty: Literal["easy", "medium", "hard"]
    reference_snippet: str | None = None
    tags: list[str] = Field(default_factory=list)


class MockExamResponse(BaseModel):
    exam_id: str
    subject_id: str
    subject_title: str
    duration_minutes: int
    total_questions: int
    easy_count: int
    medium_count: int
    hard_count: int
    questions: list[MockExamQuestionItem]
