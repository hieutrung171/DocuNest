from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.ai_content import ChatMessage, Flashcard, QuizQuestion, Summary
from app.models.document import Document
from app.models.user import User
from app.routers.dependencies import get_current_user
from app.schemas.ai import (
    ChatExchangeResponse,
    ChatMessageResponse,
    ChatRequest,
    CreateManualFlashcardRequest,
    FlashcardResponse,
    GenerateFlashcardsRequest,
    GenerateQuizRequest,
    QuizQuestionResponse,
    RateFlashcardRequest,
    SummaryResponse,
)
from app.services.ai_service import (
    generate_flashcards,
    generate_quiz,
    generate_rag_answer,
    generate_summary,
)
from app.services.rag_service import (
    chunk_text,
    index_document_chunks,
    query_relevant_chunks,
)

router = APIRouter(prefix="/ai", tags=["ai"])


def _get_owned_document(db: Session, document_id: str, user_id: str) -> Document:
    doc = db.scalar(
        select(Document).where(
            Document.id == document_id,
            Document.user_id == user_id,
        )
    )
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài liệu",
        )
    return doc


def _ensure_document_text(doc: Document) -> str:
    if not doc.extracted_text or not doc.extracted_text.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tài liệu này chưa có nội dung văn bản trích xuất (ví dụ PDF scan ảnh) để AI phân tích.",
        )
    return doc.extracted_text


# ==============================================================================
# 1. SUMMARIES
# ==============================================================================
@router.get("/summaries", response_model=list[SummaryResponse])
def list_summaries(
    subject_id: str | None = Query(default=None),
    document_id: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Summary]:
    stmt = select(Summary).where(Summary.user_id == current_user.id)
    if document_id and document_id != "all":
        stmt = stmt.where(Summary.document_id == document_id)
    elif subject_id and subject_id != "all":
        doc_ids = list(
            db.scalars(
                select(Document.id).where(
                    Document.user_id == current_user.id,
                    Document.subject_id == subject_id,
                )
            )
        )
        if not doc_ids:
            return []
        stmt = stmt.where(Summary.document_id.in_(doc_ids))
    return list(db.scalars(stmt.order_by(Summary.updated_at.desc())))


@router.get("/documents/{document_id}/summary", response_model=SummaryResponse | None)
def get_document_summary(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Summary | None:
    _get_owned_document(db, document_id, current_user.id)
    return db.scalar(
        select(Summary)
        .where(
            Summary.document_id == document_id,
            Summary.user_id == current_user.id,
        )
        .order_by(Summary.version.desc())
        .limit(1)
    )


@router.post(
    "/documents/{document_id}/summary",
    response_model=SummaryResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_or_regenerate_summary(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Summary:
    doc = _get_owned_document(db, document_id, current_user.id)
    text = _ensure_document_text(doc)

    generated = generate_summary(
        title=doc.title,
        extracted_text=text,
        preferences=current_user.preferences,
    )

    existing = db.scalar(
        select(Summary)
        .where(
            Summary.document_id == doc.id,
            Summary.user_id == current_user.id,
        )
        .order_by(Summary.version.desc())
        .limit(1)
    )
    if existing is not None:
        existing.title = generated["title"]
        existing.short_overview = generated["short_overview"]
        existing.bullet_points = generated["bullet_points"]
        existing.key_concepts = generated["key_concepts"]
        existing.keywords = generated["keywords"]
        existing.estimated_reading_minutes = generated["estimated_reading_minutes"]
        existing.generated_by_model = generated["generated_by_model"]
        existing.version += 1
        db.add(existing)
        db.commit()
        db.refresh(existing)
        return existing

    summary = Summary(
        user_id=current_user.id,
        document_id=doc.id,
        **generated,
    )
    db.add(summary)
    db.commit()
    db.refresh(summary)
    return summary


# ==============================================================================
# 2. QUIZZES
# ==============================================================================
@router.get("/quizzes", response_model=list[QuizQuestionResponse])
def list_quizzes(
    subject_id: str | None = Query(default=None),
    document_id: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[QuizQuestion]:
    stmt = select(QuizQuestion).where(QuizQuestion.user_id == current_user.id)
    if document_id and document_id != "all":
        stmt = stmt.where(QuizQuestion.document_id == document_id)
    if subject_id and subject_id != "all":
        stmt = stmt.where(QuizQuestion.subject_id == subject_id)
    return list(db.scalars(stmt.order_by(QuizQuestion.created_at.desc())))


@router.post(
    "/documents/{document_id}/quizzes",
    response_model=list[QuizQuestionResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_document_quizzes(
    document_id: str,
    data: GenerateQuizRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[QuizQuestion]:
    doc = _get_owned_document(db, document_id, current_user.id)
    text = _ensure_document_text(doc)

    generated_items = generate_quiz(
        title=doc.title,
        extracted_text=text,
        count=data.count,
        difficulty=data.difficulty,
        preferences=current_user.preferences,
    )
    if not generated_items:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI không thể sinh câu hỏi trắc nghiệm từ tài liệu này.",
        )

    # Xóa bộ câu hỏi cũ của tài liệu này để thay bằng bộ mới nhất
    db.execute(
        delete(QuizQuestion).where(
            QuizQuestion.document_id == doc.id,
            QuizQuestion.user_id == current_user.id,
        )
    )

    created: list[QuizQuestion] = []
    for item in generated_items:
        q = QuizQuestion(
            user_id=current_user.id,
            document_id=doc.id,
            subject_id=doc.subject_id,
            question=item["question"],
            options=item["options"],
            explanation=item["explanation"],
            difficulty=item["difficulty"],
            reference_snippet=item.get("reference_snippet"),
            tags=item.get("tags", []),
        )
        db.add(q)
        created.append(q)

    db.commit()
    for q in created:
        db.refresh(q)
    return created


# ==============================================================================
# 3. FLASHCARDS
# ==============================================================================
@router.get("/documents/{document_id}/flashcards", response_model=list[FlashcardResponse])
def list_document_flashcards(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Flashcard]:
    _get_owned_document(db, document_id, current_user.id)
    return list(
        db.scalars(
            select(Flashcard)
            .where(
                Flashcard.document_id == document_id,
                Flashcard.user_id == current_user.id,
            )
            .order_by(Flashcard.created_at.desc())
        )
    )


@router.post(
    "/documents/{document_id}/flashcards",
    response_model=list[FlashcardResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_document_flashcards(
    document_id: str,
    data: GenerateFlashcardsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Flashcard]:
    doc = _get_owned_document(db, document_id, current_user.id)
    text = _ensure_document_text(doc)

    generated_cards = generate_flashcards(
        title=doc.title,
        extracted_text=text,
        count=data.count,
        preferences=current_user.preferences,
    )
    if not generated_cards:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI không thể sinh flashcard từ tài liệu này.",
        )

    created: list[Flashcard] = []
    for c in generated_cards:
        card = Flashcard(
            user_id=current_user.id,
            document_id=doc.id,
            subject_id=doc.subject_id,
            front_content=c["front_content"],
            back_content=c["back_content"],
            hint=c.get("hint"),
        )
        db.add(card)
        created.append(card)

    db.commit()
    for card in created:
        db.refresh(card)
    return created


@router.post(
    "/documents/{document_id}/flashcards/manual",
    response_model=FlashcardResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_manual_flashcard(
    document_id: str,
    data: CreateManualFlashcardRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Flashcard:
    doc = _get_owned_document(db, document_id, current_user.id)
    card = Flashcard(
        user_id=current_user.id,
        document_id=doc.id,
        subject_id=doc.subject_id,
        front_content=data.front_content.strip(),
        back_content=data.back_content.strip(),
        hint=data.hint.strip() if data.hint else None,
    )
    db.add(card)
    db.commit()
    db.refresh(card)
    return card


@router.patch("/flashcards/{card_id}/rate", response_model=FlashcardResponse)
def rate_flashcard(
    card_id: str,
    data: RateFlashcardRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Flashcard:
    card = db.scalar(
        select(Flashcard).where(
            Flashcard.id == card_id,
            Flashcard.user_id == current_user.id,
        )
    )
    if card is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy flashcard",
        )

    now = datetime.now(timezone.utc)
    if data.rating == "again":
        card.repetitions = 0
        card.interval_days = 1
        card.mastery_level = "learning"
        card.ease_factor = max(1.3, card.ease_factor - 0.2)
    elif data.rating == "good":
        card.repetitions += 1
        card.interval_days = (
            1 if card.repetitions == 1 else max(2, int(round(card.interval_days * card.ease_factor)))
        )
        card.mastery_level = "reviewing" if card.repetitions < 3 else "mastered"
    else:  # easy
        card.repetitions += 1
        card.ease_factor = min(3.0, card.ease_factor + 0.15)
        card.interval_days = max(4, int(round(card.interval_days * card.ease_factor * 1.3)))
        card.mastery_level = "mastered"

    card.last_reviewed_at = now
    card.next_review_date = now + timedelta(days=card.interval_days)
    db.add(card)
    db.commit()
    db.refresh(card)
    return card


# ==============================================================================
# 4. RAG CHAT
# ==============================================================================
@router.get("/chat/messages", response_model=list[ChatMessageResponse])
def list_chat_messages(
    document_id: str | None = Query(default=None),
    subject_id: str | None = Query(default=None),
    conversation_id: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ChatMessage]:
    stmt = select(ChatMessage).where(ChatMessage.user_id == current_user.id)
    if conversation_id:
        stmt = stmt.where(ChatMessage.conversation_id == conversation_id)
    elif document_id and document_id != "all":
        stmt = stmt.where(ChatMessage.document_id == document_id)
    elif subject_id and subject_id != "all":
        stmt = stmt.where(ChatMessage.subject_id == subject_id)
    return list(db.scalars(stmt.order_by(ChatMessage.created_at.asc())))


@router.post("/chat", response_model=ChatExchangeResponse)
def rag_chat(
    data: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatExchangeResponse:
    doc: Document | None = None
    doc_id = data.document_id if data.document_id and data.document_id != "all" else None
    subj_id = data.subject_id if data.subject_id and data.subject_id != "all" else None

    if doc_id:
        doc = _get_owned_document(db, doc_id, current_user.id)
        subj_id = doc.subject_id

    conversation_id = (
        data.conversation_id
        or (f"doc_{doc.id}" if doc else None)
        or (f"subj_{subj_id}" if subj_id else f"general_{current_user.id}")
    )

    # 1. Tìm các đoạn trích dẫn liên quan từ ChromaDB
    chunks = query_relevant_chunks(
        query=data.query,
        user_id=current_user.id,
        document_id=doc.id if doc else None,
        subject_id=subj_id,
        top_k=4,
    )

    # Nếu chưa có trong ChromaDB nhưng tài liệu có extracted_text, tự động index và dùng luôn
    if not chunks and doc and doc.extracted_text:
        index_document_chunks(
            document_id=doc.id,
            user_id=current_user.id,
            subject_id=doc.subject_id,
            document_title=doc.title,
            text=doc.extracted_text,
        )
        chunks = query_relevant_chunks(
            query=data.query,
            user_id=current_user.id,
            document_id=doc.id,
            top_k=4,
        )
        if not chunks:
            fallback_parts = chunk_text(doc.extracted_text)[:3]
            chunks = [
                {
                    "document_id": doc.id,
                    "document_title": doc.title,
                    "chunk_index": i,
                    "snippet": part,
                    "similarity_score": 0.8,
                }
                for i, part in enumerate(fallback_parts)
            ]

    # 2. Lấy lịch sử chat gần nhất
    recent_msgs = list(
        db.scalars(
            select(ChatMessage)
            .where(
                ChatMessage.user_id == current_user.id,
                ChatMessage.conversation_id == conversation_id,
            )
            .order_by(ChatMessage.created_at.asc())
        )
    )
    history = [{"sender": m.sender, "content": m.content} for m in recent_msgs[-6:]]

    # 3. Gọi Gemini sinh câu trả lời bám sát ngữ cảnh RAG
    answer = generate_rag_answer(
        question=data.query.strip(),
        context_chunks=chunks,
        history=history,
        preferences=current_user.preferences,
    )

    citations = [
        {
            "id": f"cit_{uuid4().hex[:8]}",
            "documentId": c.get("document_id", ""),
            "documentTitle": c.get("document_title", "Tài liệu"),
            "snippet": (c.get("snippet") or "")[:240],
            "similarityScore": c.get("similarity_score", 0.8),
        }
        for c in chunks
    ]

    # 4. Lưu cả câu hỏi lẫn câu trả lời vào PostgreSQL
    user_msg = ChatMessage(
        user_id=current_user.id,
        document_id=doc.id if doc else None,
        subject_id=subj_id,
        conversation_id=conversation_id,
        sender="user",
        content=data.query.strip(),
        citations=[],
    )
    assistant_msg = ChatMessage(
        user_id=current_user.id,
        document_id=doc.id if doc else None,
        subject_id=subj_id,
        conversation_id=conversation_id,
        sender="assistant",
        content=answer,
        citations=citations,
    )
    db.add(user_msg)
    db.add(assistant_msg)
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    return ChatExchangeResponse(
        user_message=user_msg,
        assistant_message=assistant_msg,
    )


@router.delete("/chat/messages", status_code=status.HTTP_204_NO_CONTENT)
def clear_chat_messages(
    document_id: str | None = Query(default=None),
    conversation_id: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    stmt = delete(ChatMessage).where(ChatMessage.user_id == current_user.id)
    if conversation_id:
        stmt = stmt.where(ChatMessage.conversation_id == conversation_id)
    elif document_id:
        stmt = stmt.where(ChatMessage.document_id == document_id)
    db.execute(stmt)
    db.commit()
