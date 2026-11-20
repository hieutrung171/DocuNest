/**
 * Flashcard (Thẻ ghi nhớ thông minh theo Spaced Repetition) Interface
 * Áp dụng thuật toán lặp lại ngắt quãng (như SM-2).
 */

export type MasteryLevel = 'new' | 'learning' | 'reviewing' | 'mastered';

export interface Flashcard {
  /** Định danh thẻ ghi nhớ */
  id: string;

  /** ID tài liệu nguồn */
  documentId?: string;

  /** ID môn học */
  subjectId: string;

  /** Nội dung mặt trước (Câu hỏi / Khái niệm) */
  frontContent: string;

  /** Nội dung mặt sau (Câu trả lời / Giải thích) */
  backContent: string;

  /** Gợi ý cho người học (Hint) */
  hint?: string;

  /** Mức độ làm chủ kiến thức hiện tại */
  masteryLevel: MasteryLevel;

  /** Hệ số dễ dàng (Ease factor - thuật toán SM-2) */
  easeFactor: number;

  /** Khoảng cách ngày ôn tập tiếp theo (Repetition interval) */
  intervalDays: number;

  /** Số lần đã ôn tập thành công liên tiếp */
  repetitions: number;

  /** Ngày đến hạn ôn tập tiếp theo (ISO Date) */
  nextReviewDate: string;

  /** Thời điểm ôn tập gần nhất */
  lastReviewedAt?: string;

  /** Thời gian tạo */
  createdAt: string;

  /** Thời gian cập nhật */
  updatedAt: string;
}

export type ReviewGrade = 1 | 2 | 3 | 4 | 5; // 1: Quên hoàn toàn, 5: Nhớ hoàn hảo
