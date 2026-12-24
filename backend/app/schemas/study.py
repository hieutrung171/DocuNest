from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class StudySessionCreate(BaseModel):
    duration_seconds: int = Field(ge=0, le=86400)
    active_seconds: int | None = Field(default=None, ge=0, le=86400)
    interaction_count: int = Field(default=0, ge=0, le=10000)
    has_substantive_action: bool = False
    goal: str | None = Field(default=None, max_length=500)
    completed_goals: list[str] = Field(default_factory=list)
    document_ids: list[str] = Field(default_factory=list)


class StudySessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    duration_seconds: int
    active_seconds: int = 0
    interaction_count: int = 0
    has_substantive_action: bool = False
    streak_qualified: bool = True
    goal: str | None = None
    completed_goals: list[str] = Field(default_factory=list)
    document_ids: list[str] = Field(default_factory=list)
    studied_date: date
    created_at: datetime


class StudyDayHistoryItem(BaseModel):
    date: str
    day_label: str
    day_of_week: int
    minutes: int
    completed: bool
    is_today: bool = False


class StudyStatsResponse(BaseModel):
    today_seconds: int = 0
    today_minutes: int = 0
    today_sessions: int = 0
    streak_threshold_minutes: int = 5
    today_completed: bool = False
    current_streak: int = 0
    longest_streak: int = 0
    week_history: list[StudyDayHistoryItem] = Field(default_factory=list)


class StudySessionSaveResponse(BaseModel):
    saved: bool
    qualified: bool = True
    disqualified_reason: str | None = None
    session: StudySessionResponse | None = None
    stats: StudyStatsResponse


class StudyCalendarSessionItem(BaseModel):
    minutes: int
    goals_completed: list[str] = Field(default_factory=list)
    document_titles: list[str] = Field(default_factory=list)


class StudyCalendarResponse(BaseModel):
    year: int
    month: int
    streak_threshold_minutes: int = 5
    completed_dates: list[str] = Field(default_factory=list)
    minutes_by_date: dict[str, int] = Field(default_factory=dict)
    total_minutes_month: int = 0
    sessions_by_date: dict[str, list[StudyCalendarSessionItem]] = Field(
        default_factory=dict
    )
