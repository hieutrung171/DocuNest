/**
 * LearningProgress (Thống kê tiến độ & Thói quen học tập) Interface
 * Theo dõi mức độ nắm vững tài liệu, streak và hiệu suất ôn tập.
 */

export interface SubjectProgressBreakdown {
  subjectId: string;
  subjectTitle: string;
  documentsProcessed: number;
  quizzesTaken: number;
  averageScore: number;
  flashcardsMastered: number;
  studyTimeMinutes: number;
}

export interface DailyActivityPoint {
  /** Ngày theo định dạng YYYY-MM-DD */
  date: string;

  /** Số phút học trong ngày */
  minutesSpent: number;

  /** Số thẻ ôn tập hoặc câu hỏi đã làm */
  itemsReviewedCount: number;
}

export interface LearningProgress {
  /** Định danh tiến độ học */
  id: string;

  /** ID người dùng */
  userId: string;

  /** Tổng thời gian học tập tích lũy (tính bằng phút) */
  totalStudyMinutes: number;

  /** Tổng số tài liệu đã đọc hoặc xử lý */
  documentsReadCount: number;

  /** Tổng số bài trắc nghiệm đã hoàn thành */
  quizzesCompletedCount: number;

  /** Điểm số trắc nghiệm trung bình (thang điểm 100%) */
  quizAverageScore: number;

  /** Tổng số thẻ ghi nhớ đã thuộc thành thạo (mastered) */
  flashcardsMasteredCount: number;

  /** Chuỗi ngày học liên tục hiện tại (Current Streak) */
  currentStreakDays: number;

  /** Chuỗi ngày học liên tục dài nhất đạt được (Longest Streak) */
  longestStreakDays: number;

  /** Hoạt động theo từng ngày gần đây (dành cho Heatmap học tập) */
  activityHistory?: DailyActivityPoint[];

  /** Phân rã tiến độ theo từng môn học cụ thể */
  subjectBreakdowns?: SubjectProgressBreakdown[];

  /** Thời điểm hoạt động học gần nhất */
  lastActiveAt: string;

  /** Thời gian cập nhật */
  updatedAt: string;
}
