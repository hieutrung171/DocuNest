from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.ai_content import ChatMessage, Flashcard, QuizQuestion, Summary
from app.models.document import Document
from app.models.document_share import DocumentShare
from app.models.subject import Subject
from app.models.user import User
from app.routers.dependencies import get_current_user
from app.schemas.ai import (
    ChatExchangeResponse,
    ChatMessageResponse,
    ChatRequest,
    CreateManualFlashcardRequest,
    ExplainTopicRequest,
    ExplainTopicResponse,
    FlashcardResponse,
    GenerateFlashcardsRequest,
    GenerateMockExamRequest,
    GenerateQuizRequest,
    MockExamQuestionItem,
    MockExamResponse,
    QuizQuestionResponse,
    RateFlashcardRequest,
    SummaryResponse,
)
from app.services.ai_service import (
    explain_topic_in_document,
    generate_flashcards,
    generate_mock_exam,
    generate_quiz,
    generate_rag_answer,
    generate_summary,
)
from app.services.rag_service import (
    chunk_text,
    extract_pdf_pages_bytes,
    get_document_overview_pages,
    get_specific_pages,
    index_document_chunks,
    parse_page_references,
    query_relevant_chunks,
    search_document_pages,
)

router = APIRouter(prefix="/ai", tags=["ai"])


def _get_accessible_document(
    db: Session,
    document_id: str,
    user_id: str,
    *,
    require_learner: bool = False,
) -> tuple[Document, str]:
    doc = db.scalar(select(Document).where(Document.id == document_id))
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài liệu",
        )
    if doc.user_id == user_id:
        return doc, "owner"

    share = db.scalar(
        select(DocumentShare).where(
            DocumentShare.document_id == doc.id,
            DocumentShare.shared_with_user_id == user_id,
        )
    )
    if share is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài liệu",
        )
    if share.status != "accepted":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn cần chấp nhận lời mời chia sẻ trước khi truy cập tài liệu này.",
        )
    if require_learner and share.permission != "learner":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn chỉ có quyền xem tài liệu này. Cần quyền 'Học cùng' để tạo Quiz, Flashcard hoặc Hỏi đáp AI.",
        )
    return doc, share.permission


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
    doc, access_role = _get_accessible_document(db, document_id, current_user.id)
    own_summary = db.scalar(
        select(Summary)
        .where(
            Summary.document_id == document_id,
            Summary.user_id == current_user.id,
        )
        .order_by(Summary.version.desc())
        .limit(1)
    )
    if own_summary is not None or access_role == "owner":
        return own_summary
    # Người được chia sẻ (viewer/learner) có thể đọc bản tóm tắt sẵn có của chủ sở hữu
    return db.scalar(
        select(Summary)
        .where(
            Summary.document_id == document_id,
            Summary.user_id == doc.user_id,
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
    doc, _ = _get_accessible_document(
        db, document_id, current_user.id, require_learner=True
    )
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


@router.delete("/summaries/{summary_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_summary(
    summary_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    summary = db.scalar(
        select(Summary).where(
            Summary.id == summary_id,
            Summary.user_id == current_user.id,
        )
    )
    if summary is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy bản tóm tắt",
        )
    db.delete(summary)
    db.commit()


@router.post(
    "/documents/{document_id}/explain-topic",
    response_model=ExplainTopicResponse,
)
def explain_document_topic(
    document_id: str,
    data: ExplainTopicRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExplainTopicResponse:
    doc, _ = _get_accessible_document(
        db, document_id, current_user.id, require_learner=True
    )
    topic = data.topic.strip()

    excerpts: list[str] = []

    # 1. Tìm trực tiếp các đoạn chứa đúng tên thuật toán/khái niệm trong toàn bộ extracted_text
    if doc.extracted_text:
        full_text = doc.extracted_text
        lower_text = full_text.lower()
        needle = topic.lower()
        # Lấy từ khóa chính (bỏ phần ngoặc nếu có, ví dụ "Heuristic (h)" -> "heuristic")
        core_needle = needle.split("(")[0].strip() or needle

        search_pos = 0
        while len(excerpts) < 3:
            idx = lower_text.find(core_needle, search_pos)
            if idx == -1:
                break
            start = max(0, idx - 500)
            end = min(len(full_text), idx + 1500)
            snippet = full_text[start:end].strip()
            if snippet:
                excerpts.append(snippet)
            search_pos = end

    # 2. Bổ sung thêm các đoạn ngữ nghĩa từ ChromaDB (tái sử dụng vector gốc của chủ sở hữu doc.user_id)
    rag_chunks = query_relevant_chunks(
        query=topic,
        user_id=doc.user_id,
        document_id=doc.id,
        top_k=3,
    )
    for chunk in rag_chunks:
        snippet = (chunk.get("snippet") or "").strip()
        if snippet and snippet not in excerpts:
            excerpts.append(snippet)

    explanation = explain_topic_in_document(
        document_title=doc.title,
        topic=topic,
        context_excerpts=excerpts,
        preferences=current_user.preferences,
    )
    return ExplainTopicResponse(topic=topic, explanation=explanation)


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
    if document_id and document_id != "all":
        _get_accessible_document(db, document_id, current_user.id)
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
    doc, _ = _get_accessible_document(
        db, document_id, current_user.id, require_learner=True
    )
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
    _get_accessible_document(db, document_id, current_user.id)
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
    doc, _ = _get_accessible_document(
        db, document_id, current_user.id, require_learner=True
    )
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
    doc, _ = _get_accessible_document(
        db, document_id, current_user.id, require_learner=True
    )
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
def _resolve_chat_conversation_id(
    user_id: str,
    document_id: str | None = None,
    subject_id: str | None = None,
    conversation_id: str | None = None,
) -> str:
    if conversation_id:
        return conversation_id
    if document_id and document_id != "all":
        return f"doc_{document_id}"
    if subject_id and subject_id != "all":
        return f"subj_{subject_id}"
    return f"general_{user_id}"


def _resolve_disk_path(storage_path: str | None) -> str | None:
    if not storage_path:
        return None
    rel_path = storage_path.lstrip("/")
    if rel_path.startswith("uploads/"):
        rel_path = rel_path[len("uploads/") :]
    return str((settings.upload_dir / rel_path).resolve())


@router.get("/chat/messages", response_model=list[ChatMessageResponse])
def list_chat_messages(
    document_id: str | None = Query(default=None),
    subject_id: str | None = Query(default=None),
    conversation_id: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ChatMessage]:
    conv_id = _resolve_chat_conversation_id(
        user_id=current_user.id,
        document_id=document_id,
        subject_id=subject_id,
        conversation_id=conversation_id,
    )
    stmt = select(ChatMessage).where(
        ChatMessage.user_id == current_user.id,
        ChatMessage.conversation_id == conv_id,
    )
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

    # Xác định chính xác danh sách tài liệu trong phạm vi hỏi đáp
    scope_docs: list[Document] = []
    if doc_id:
        doc, _ = _get_accessible_document(
            db, doc_id, current_user.id, require_learner=True
        )
        subj_id = doc.subject_id
        scope_docs = [doc]
        scope_label = f'tài liệu "{doc.title}"'
    elif subj_id:
        subject = db.scalar(
            select(Subject).where(
                Subject.id == subj_id,
                Subject.user_id == current_user.id,
            )
        )
        scope_docs = list(
            db.scalars(
                select(Document).where(
                    Document.user_id == current_user.id,
                    Document.subject_id == subj_id,
                )
            )
        )
        subject_name = subject.title if subject else "môn học đã chọn"
        scope_label = f'môn học "{subject_name}" ({len(scope_docs)} tài liệu)'
    else:
        scope_docs = list(
            db.scalars(
                select(Document).where(Document.user_id == current_user.id)
            )
        )
        scope_label = f"toàn bộ tài liệu đã tải lên ({len(scope_docs)} tài liệu)"

    conversation_id = _resolve_chat_conversation_id(
        user_id=current_user.id,
        document_id=doc.id if doc else None,
        subject_id=subj_id,
        conversation_id=data.conversation_id,
    )

    # Nếu phạm vi được chọn chưa có tài liệu nào -> thông báo ngay
    if not scope_docs:
        answer = (
            f"Trong phạm vi **{scope_label}** hiện chưa có tài liệu nào được tải lên. "
            "Hãy tải lên ít nhất một tài liệu để bắt đầu hỏi đáp RAG."
        )
        user_msg = ChatMessage(
            user_id=current_user.id,
            document_id=None,
            subject_id=subj_id,
            conversation_id=conversation_id,
            sender="user",
            content=data.query.strip(),
            citations=[],
        )
        assistant_msg = ChatMessage(
            user_id=current_user.id,
            document_id=None,
            subject_id=subj_id,
            conversation_id=conversation_id,
            sender="assistant",
            content=answer,
            citations=[],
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

    # 1. Tìm kiếm chính xác theo từng trang trong phạm vi tài liệu đã chọn
    chunks: list[dict] = []
    per_doc_k = 4 if doc else 3
    max_total_chunks = 4 if doc else 6

    all_page_hits: list[dict] = []
    for target_doc in scope_docs:
        disk_path = _resolve_disk_path(target_doc.storage_path)
        doc_hits = search_document_pages(
            query=data.query,
            document_id=target_doc.id,
            document_title=target_doc.title,
            extracted_text=target_doc.extracted_text,
            disk_path_str=disk_path,
            file_type=target_doc.file_type,
            top_k=per_doc_k,
        )
        all_page_hits.extend(doc_hits)

    if all_page_hits:
        all_page_hits.sort(
            key=lambda item: (item.get("raw_score", 0.0), item.get("similarity_score", 0.0)),
            reverse=True,
        )
        chunks = all_page_hits[:max_total_chunks]

    # 1b. Câu hỏi nhắc tới trang/slide cụ thể (vd: "bài tập ở trang 47") -> lấy đúng trang đó,
    # kèm ảnh gốc trang PDF để AI đọc được hình vẽ/đồ thị (văn bản trích xuất không có các thông tin này)
    pdf_attachment: bytes | None = None
    attached_pages: list[int] = []
    page_refs = parse_page_references(data.query)
    page_target_doc = doc or (scope_docs[0] if len(scope_docs) == 1 else None)
    if page_refs and page_target_doc:
        target_disk_path = _resolve_disk_path(page_target_doc.storage_path)
        explicit_chunks = get_specific_pages(
            document_id=page_target_doc.id,
            document_title=page_target_doc.title,
            extracted_text=page_target_doc.extracted_text,
            disk_path_str=target_disk_path,
            file_type=page_target_doc.file_type,
            page_numbers=page_refs,
        )
        if explicit_chunks:
            explicit_keys = {
                (str(c["document_id"]), int(c["page_number"])) for c in explicit_chunks
            }
            # Giữ thêm vài trang liên quan (vd: trang mô tả thuật toán BFS) để AI áp dụng đúng quy ước tài liệu
            related_chunks = [
                c
                for c in chunks
                if (str(c.get("document_id")), int(c.get("page_number") or 0)) not in explicit_keys
            ]
            chunks = explicit_chunks + related_chunks[:3]
            if page_target_doc.file_type == "pdf":
                attached_pages = [int(c["page_number"]) for c in explicit_chunks][:3]
                pdf_attachment = extract_pdf_pages_bytes(target_disk_path, attached_pages)
                if not pdf_attachment:
                    attached_pages = []

    # Lấy lịch sử chat gần nhất của đúng phạm vi (conversation_id) để hỗ trợ hỏi nối tiếp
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

    # Kiểm tra xem câu hỏi có phải dạng hỏi tổng quan / mở rộng / nối tiếp xung quanh tài liệu không
    q_lower = data.query.strip().lower()
    overview_or_study_phrases = (
        "tóm tắt",
        "tổng quan",
        "nội dung chính",
        "tài liệu này",
        "file này",
        "môn này",
        "chương này",
        "gồm những gì",
        "có những gì",
        "nói về gì",
        "ý chính",
        "chủ đề chính",
        "khái niệm quan trọng",
        "thuật toán chính",
        "công thức",
        "ôn thi",
        "giới thiệu",
        "ví dụ",
        "vẽ",
        "hình",
        "sơ đồ",
        "minh họa",
        "code",
        "mã giả",
        "python",
        "bài tập",
        "giải thích",
        "dễ hiểu",
        "chi tiết hơn",
        "cụ thể hơn",
        "so sánh",
        "tại sao",
        "vì sao",
        "tương tự",
        "áp dụng",
        "cách làm",
        "diagram",
        "draw",
        "example",
        "explain",
        "summary",
        "summarize",
    )
    is_overview_or_study_query = any(p in q_lower for p in overview_or_study_phrases)
    is_conversational_followup = bool(history) and (
        is_overview_or_study_query or len(q_lower.split()) <= 8
    )

    # Nếu là câu hỏi nối tiếp mà chưa khớp trang nào -> lấy ngữ cảnh từ câu hỏi trước trong hội thoại
    if not chunks and is_conversational_followup:
        last_user_msgs = [m.content for m in recent_msgs if m.sender == "user"]
        if last_user_msgs:
            prev_query = last_user_msgs[-1]
            followup_hits: list[dict] = []
            for target_doc in scope_docs:
                followup_hits.extend(
                    search_document_pages(
                        query=prev_query,
                        document_id=target_doc.id,
                        document_title=target_doc.title,
                        extracted_text=target_doc.extracted_text,
                        disk_path_str=_resolve_disk_path(target_doc.storage_path),
                        file_type=target_doc.file_type,
                        top_k=per_doc_k,
                    )
                )
            if followup_hits:
                followup_hits.sort(
                    key=lambda item: (item.get("raw_score", 0.0), item.get("similarity_score", 0.0)),
                    reverse=True,
                )
                chunks = followup_hits[:max_total_chunks]

    # Nếu không tìm thấy bất kỳ trang nào khớp từ khóa, KHÔNG phải câu hỏi tổng quan/học tập & KHÔNG phải câu nối tiếp
    # -> Trả lời NGAY lập tức rằng tài liệu/môn học đang chọn không có nội dung này
    if not chunks and not is_overview_or_study_query and not is_conversational_followup:
        suggested_titles: list[str] = []
        scope_ids = {d.id for d in scope_docs}
        other_docs = list(
            db.scalars(
                select(Document).where(Document.user_id == current_user.id)
            )
        )
        for other in other_docs:
            if other.id in scope_ids:
                continue
            # Chỉ tìm nhanh trên extracted_text trong RAM (không mở PDF bằng pypdf) để gợi ý tức thì
            other_hits = search_document_pages(
                query=data.query,
                document_id=other.id,
                document_title=other.title,
                extracted_text=other.extracted_text,
                disk_path_str=None,
                file_type=other.file_type,
                top_k=1,
            )
            if other_hits:
                suggested_titles.append(other.title)
                if len(suggested_titles) >= 2:
                    break

        if suggested_titles:
            joined = ", ".join(f"**{t}**" for t in suggested_titles)
            answer = (
                f"Trong phạm vi **{scope_label}** hiện **không có nội dung** liên quan đến câu hỏi của bạn.\n\n"
                f"Gợi ý: Nội dung này có xuất hiện trong tài liệu {joined}. "
                "Bạn hãy chuyển sang chọn tài liệu đó hoặc chọn **Tất cả tài liệu** để hỏi đáp nhé."
            )
        else:
            answer = (
                f"Trong phạm vi **{scope_label}** hiện **không có nội dung** liên quan đến câu hỏi của bạn.\n\n"
                "Bạn có thể chuyển sang chọn **Tất cả tài liệu** hoặc tải lên tài liệu chứa nội dung này để hỏi tiếp."
            )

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
            citations=[],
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

    # Với câu hỏi tổng quan chưa khớp từ khóa cụ thể -> lấy các trang mở đầu để AI tóm lược phạm vi đang chọn
    used_overview_fallback = False
    if not chunks:
        used_overview_fallback = True
        for target_doc in scope_docs[:3]:
            disk_path = _resolve_disk_path(target_doc.storage_path)
            chunks.extend(
                get_document_overview_pages(
                    document_id=target_doc.id,
                    document_title=target_doc.title,
                    extracted_text=target_doc.extracted_text,
                    disk_path_str=disk_path,
                    file_type=target_doc.file_type,
                    max_pages=2 if doc else 1,
                )
            )

    # 3. Gọi Gemini sinh câu trả lời bám sát & mở rộng hữu ích xung quanh phạm vi tài liệu đã chọn
    answer = generate_rag_answer(
        question=data.query.strip(),
        context_chunks=chunks,
        history=history,
        preferences=current_user.preferences,
        scope_label=scope_label,
        pdf_attachment=pdf_attachment,
        attached_pages=attached_pages,
    )

    # Nếu AI xác nhận không có thông tin trong phạm vi -> không gắn citation giả
    is_not_found = "hiện không có thông tin" in answer.lower()

    # Khử trùng lặp dẫn chứng theo (document_id, page_number)
    citations: list[dict] = []
    if not is_not_found and not used_overview_fallback:
        seen_cite_keys: set[tuple[str, int | None]] = set()
        for c in chunks:
            page_num = c.get("page_number")
            doc_key = str(c.get("document_id", ""))
            if page_num is None:
                continue
            cite_key = (doc_key, int(page_num))
            if cite_key in seen_cite_keys:
                continue
            seen_cite_keys.add(cite_key)
            citations.append(
                {
                    "id": f"cit_{uuid4().hex[:8]}",
                    "documentId": doc_key,
                    "documentTitle": c.get("document_title", "Tài liệu"),
                    "pageNumber": int(page_num),
                    "snippet": (c.get("snippet") or "")[:240],
                    "similarityScore": c.get("similarity_score", 0.8),
                }
            )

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
    subject_id: str | None = Query(default=None),
    conversation_id: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    conv_id = _resolve_chat_conversation_id(
        user_id=current_user.id,
        document_id=document_id,
        subject_id=subject_id,
        conversation_id=conversation_id,
    )
    stmt = delete(ChatMessage).where(
        ChatMessage.user_id == current_user.id,
        ChatMessage.conversation_id == conv_id,
    )
    db.execute(stmt)
    db.commit()


# ==============================================================================
# 5. MOCK EXAM (THI THỬ TÍNH GIỜ)
# ==============================================================================
@router.post(
    "/mock-exam/generate",
    response_model=MockExamResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_mock_exam(
    data: GenerateMockExamRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MockExamResponse:
    total = data.easy_count + data.medium_count + data.hard_count
    if total < 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tổng số câu hỏi phải lớn hơn hoặc bằng 1.",
        )
    if total > 40:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mỗi đề thi thử tối đa 40 câu hỏi để đảm bảo chất lượng sinh đề.",
        )

    subject = db.scalar(
        select(Subject).where(
            Subject.id == data.subject_id,
            Subject.user_id == current_user.id,
        )
    )
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy môn học đã chọn.",
        )

    subject_docs = list(
        db.scalars(
            select(Document)
            .where(
                Document.user_id == current_user.id,
                Document.subject_id == subject.id,
            )
            .order_by(Document.created_at.asc())
        )
    )
    docs_with_text = [
        (d.id, d.title, d.extracted_text.strip())
        for d in subject_docs
        if d.extracted_text and d.extracted_text.strip()
    ]
    if not docs_with_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f'Môn "{subject.title}" chưa có tài liệu nào trích xuất được văn bản. Hãy tải lên tài liệu bài giảng trước khi tạo đề thi thử.',
        )

    raw_questions = generate_mock_exam(
        subject_title=subject.title,
        documents_context=docs_with_text,
        easy_count=data.easy_count,
        medium_count=data.medium_count,
        hard_count=data.hard_count,
        preferences=current_user.preferences,
    )
    if not raw_questions:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI không thể sinh đề thi từ tài liệu môn học này. Vui lòng thử lại.",
        )

    question_items = [MockExamQuestionItem(**q) for q in raw_questions]
    actual_easy = sum(1 for q in question_items if q.difficulty == "easy")
    actual_medium = sum(1 for q in question_items if q.difficulty == "medium")
    actual_hard = sum(1 for q in question_items if q.difficulty == "hard")

    return MockExamResponse(
        exam_id=f"exam_{uuid4().hex[:10]}",
        subject_id=subject.id,
        subject_title=subject.title,
        duration_minutes=data.duration_minutes,
        total_questions=len(question_items),
        easy_count=actual_easy,
        medium_count=actual_medium,
        hard_count=actual_hard,
        questions=question_items,
    )
