export interface StudyDayHistoryItem {
  date: string;
  day_label: string;
  day_of_week: number; // 0 = Mon .. 6 = Sun
  minutes: number;
  completed: boolean;
  is_today: boolean;
}

export interface StudyStats {
  today_seconds: number;
  today_minutes: number;
  today_sessions: number;
  streak_threshold_minutes: number;
  today_completed: boolean;
  current_streak: number;
  longest_streak: number;
  week_history: StudyDayHistoryItem[];
}

export interface StudySessionRecord {
  id: string;
  user_id: string;
  duration_seconds: number;
  active_seconds?: number;
  interaction_count?: number;
  has_substantive_action?: boolean;
  streak_qualified?: boolean;
  goal?: string | null;
  completed_goals: string[];
  document_ids: string[];
  studied_date: string;
  created_at: string;
}

export interface StudySessionSaveResult {
  saved: boolean;
  qualified?: boolean;
  disqualified_reason?: string | null;
  session: StudySessionRecord | null;
  stats: StudyStats;
}

export interface StudyCalendarSessionItem {
  minutes: number;
  goals_completed: string[];
  document_titles: string[];
}

export interface StudyCalendarData {
  year: number;
  month: number;
  streak_threshold_minutes: number;
  completed_dates: string[];
  minutes_by_date: Record<string, number>;
  total_minutes_month: number;
  sessions_by_date: Record<string, StudyCalendarSessionItem[]>;
}
