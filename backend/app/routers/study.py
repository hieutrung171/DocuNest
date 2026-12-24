import calendar
from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.document import Document
from app.models.study_session import StudySession
from app.models.user import User
from app.routers.dependencies import get_current_user
from app.schemas.study import (
    StudyCalendarResponse,
    StudyCalendarSessionItem,
    StudyDayHistoryItem,
    StudySessionCreate,
    StudySessionResponse,
    StudySessionSaveResponse,
    StudyStatsResponse,
)

router = APIRouter(prefix="/study", tags=["study"])

MIN_SESSION_SAVE_SECONDS = 60
MIN_INTERACTIONS_FOR_STREAK = 3
STREAK_THRESHOLD_MINUTES = 5
STREAK_THRESHOLD_SECONDS = STREAK_THRESHOLD_MINUTES * 60
VI_DAY_LABELS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]


def _effective_seconds_expr():
    """Use active_seconds when recorded (> 0), falling back to duration_seconds for legacy rows."""
    return func.coalesce(
        func.nullif(StudySession.active_seconds, 0),
        StudySession.duration_seconds,
    )


def _compute_study_stats(db: Session, user_id: str) -> StudyStatsResponse:
    today = date.today()

    rows = db.execute(
        select(
            StudySession.studied_date,
            func.coalesce(func.sum(_effective_seconds_expr()), 0),
            func.count(StudySession.id),
        )
        .where(
            StudySession.user_id == user_id,
            StudySession.streak_qualified.is_(True),
        )
        .group_by(StudySession.studied_date)
    ).all()

    seconds_by_date: dict[date, int] = {}
    sessions_by_date: dict[date, int] = {}
    for studied_date, total_secs, session_count in rows:
        if studied_date is not None:
            seconds_by_date[studied_date] = int(total_secs or 0)
            sessions_by_date[studied_date] = int(session_count or 0)

    today_seconds = seconds_by_date.get(today, 0)
    today_minutes = today_seconds // 60
    today_sessions = sessions_by_date.get(today, 0)
    today_completed = today_seconds >= STREAK_THRESHOLD_SECONDS

    completed_dates = sorted(
        d for d, secs in seconds_by_date.items() if secs >= STREAK_THRESHOLD_SECONDS
    )
    completed_set = set(completed_dates)

    # Current streak: counts consecutive qualifying days ending today,
    # or ending yesterday if today hasn't reached 5 minutes yet.
    current_streak = 0
    if today in completed_set:
        cursor = today
    elif (today - timedelta(days=1)) in completed_set:
        cursor = today - timedelta(days=1)
    else:
        cursor = None

    while cursor is not None and cursor in completed_set:
        current_streak += 1
        cursor -= timedelta(days=1)

    # Longest streak ever achieved
    longest_streak = 0
    running = 0
    prev_day: date | None = None
    for d in completed_dates:
        if prev_day is not None and d == prev_day + timedelta(days=1):
            running += 1
        else:
            running = 1
        if running > longest_streak:
            longest_streak = running
        prev_day = d

    # Current calendar week (Monday -> Sunday) so T2..CN renders in natural Duolingo order
    week_start = today - timedelta(days=today.weekday())
    week_history: list[StudyDayHistoryItem] = []
    for offset in range(7):
        d = week_start + timedelta(days=offset)
        secs = seconds_by_date.get(d, 0)
        dow = d.weekday()  # 0 = Monday .. 6 = Sunday
        week_history.append(
            StudyDayHistoryItem(
                date=d.isoformat(),
                day_label=VI_DAY_LABELS[dow],
                day_of_week=dow,
                minutes=secs // 60,
                completed=secs >= STREAK_THRESHOLD_SECONDS,
                is_today=(d == today),
            )
        )

    return StudyStatsResponse(
        today_seconds=today_seconds,
        today_minutes=today_minutes,
        today_sessions=today_sessions,
        streak_threshold_minutes=STREAK_THRESHOLD_MINUTES,
        today_completed=today_completed,
        current_streak=current_streak,
        longest_streak=longest_streak,
        week_history=week_history,
    )


@router.get("/stats", response_model=StudyStatsResponse)
def get_study_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudyStatsResponse:
    """Trả về thống kê thời gian học hôm nay, chuỗi ngày học (Streak) và lịch sử tuần này."""
    return _compute_study_stats(db, current_user.id)


@router.get("/calendar", response_model=StudyCalendarResponse)
def get_study_calendar(
    year: int | None = Query(default=None, ge=2000, le=2100),
    month: int | None = Query(default=None, ge=1, le=12),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudyCalendarResponse:
    """Trả về lịch Streak theo tháng kèm nhật ký các phiên học & mục tiêu đã hoàn thành theo từng ngày."""
    today = date.today()
    target_year = year or today.year
    target_month = month or today.month
    _, last_day = calendar.monthrange(target_year, target_month)
    start_date = date(target_year, target_month, 1)
    end_date = date(target_year, target_month, last_day)

    sessions = db.scalars(
        select(StudySession)
        .where(
            StudySession.user_id == current_user.id,
            StudySession.streak_qualified.is_(True),
            StudySession.studied_date >= start_date,
            StudySession.studied_date <= end_date,
        )
        .order_by(StudySession.studied_date.asc(), StudySession.created_at.asc())
    ).all()

    # Batch resolve document titles for all referenced document IDs
    all_doc_ids: set[str] = set()
    for sess in sessions:
        for doc_id in sess.document_ids or []:
            if doc_id:
                all_doc_ids.add(str(doc_id))

    doc_title_map: dict[str, str] = {}
    if all_doc_ids:
        doc_rows = db.execute(
            select(Document.id, Document.title).where(Document.id.in_(all_doc_ids))
        ).all()
        doc_title_map = {str(doc_id): title for doc_id, title in doc_rows if title}

    seconds_by_date: dict[str, int] = {}
    sessions_by_date: dict[str, list[StudyCalendarSessionItem]] = {}
    total_seconds_month = 0

    for sess in sessions:
        if sess.studied_date is None:
            continue
        iso = sess.studied_date.isoformat()
        secs = int(sess.active_seconds or sess.duration_seconds or 0)
        total_seconds_month += secs
        seconds_by_date[iso] = seconds_by_date.get(iso, 0) + secs

        doc_titles: list[str] = []
        seen_titles: set[str] = set()
        for doc_id in sess.document_ids or []:
            title = doc_title_map.get(str(doc_id))
            if title and title not in seen_titles:
                seen_titles.add(title)
                doc_titles.append(title)

        goals_list = [
            str(g).strip()
            for g in (sess.completed_goals or [])
            if str(g).strip()
        ]

        sessions_by_date.setdefault(iso, []).append(
            StudyCalendarSessionItem(
                minutes=max(1, secs // 60) if secs >= MIN_SESSION_SAVE_SECONDS else 0,
                goals_completed=goals_list,
                document_titles=doc_titles,
            )
        )

    completed_dates: list[str] = []
    minutes_by_date: dict[str, int] = {}
    for iso in sorted(seconds_by_date.keys()):
        secs = seconds_by_date[iso]
        mins = secs // 60
        if mins > 0:
            minutes_by_date[iso] = mins
        if secs >= STREAK_THRESHOLD_SECONDS:
            completed_dates.append(iso)

    return StudyCalendarResponse(
        year=target_year,
        month=target_month,
        streak_threshold_minutes=STREAK_THRESHOLD_MINUTES,
        completed_dates=completed_dates,
        minutes_by_date=minutes_by_date,
        total_minutes_month=total_seconds_month // 60,
        sessions_by_date=sessions_by_date,
    )


@router.post(
    "/sessions",
    response_model=StudySessionSaveResponse,
    status_code=status.HTTP_200_OK,
)
def record_study_session(
    data: StudySessionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudySessionSaveResponse:
    """Ghi nhận một phiên học — chỉ tính chuỗi khi có thời gian tập trung và tương tác thật."""
    raw_active = (
        data.active_seconds
        if data.active_seconds is not None
        else data.duration_seconds
    )
    effective_active = (
        min(raw_active, data.duration_seconds)
        if data.duration_seconds > 0
        else raw_active
    )

    if effective_active < MIN_SESSION_SAVE_SECONDS:
        return StudySessionSaveResponse(
            saved=False,
            qualified=False,
            disqualified_reason="too_short",
            session=None,
            stats=_compute_study_stats(db, current_user.id),
        )

    interaction_qualified = (
        data.interaction_count >= MIN_INTERACTIONS_FOR_STREAK
        or bool(data.has_substantive_action)
    )

    clean_goal = (data.goal or "").strip()[:500] or None
    clean_completed_goals: list[str] = []
    seen_goals: set[str] = set()
    for item in data.completed_goals or []:
        text_val = str(item).strip()[:200]
        if text_val and text_val not in seen_goals:
            seen_goals.add(text_val)
            clean_completed_goals.append(text_val)
        if len(clean_completed_goals) >= 30:
            break

    clean_doc_ids = [
        str(doc_id).strip()[:64]
        for doc_id in (data.document_ids or [])
        if str(doc_id).strip()
    ][:20]

    session_row = StudySession(
        user_id=current_user.id,
        duration_seconds=data.duration_seconds,
        active_seconds=effective_active,
        interaction_count=data.interaction_count,
        has_substantive_action=bool(data.has_substantive_action),
        streak_qualified=interaction_qualified,
        goal=clean_goal,
        completed_goals=clean_completed_goals,
        document_ids=clean_doc_ids,
        studied_date=date.today(),
    )
    db.add(session_row)
    db.commit()
    db.refresh(session_row)

    return StudySessionSaveResponse(
        saved=interaction_qualified,
        qualified=interaction_qualified,
        disqualified_reason=None if interaction_qualified else "insufficient_interaction",
        session=StudySessionResponse.model_validate(session_row),
        stats=_compute_study_stats(db, current_user.id),
    )
