/**
 * QuizQuestion (Câu hỏi trắc nghiệm & Ôn tập) Interface
 * Hỗ trợ tạo tự động từ tài liệu hoặc ngân hàng câu hỏi môn học.
 */

export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export interface QuizOption {
  /** Định danh duy nhất của đáp án (vd: "opt_a", "opt_b") */
  id: string;

  /** Nội dung đáp án */
  text: string;

  /** Đánh dấu là đáp án đúng hay không */
  isCorrect: boolean;
}

export interface QuizQuestion {
  /** Định danh câu hỏi */
  id: string;

  /** ID tài liệu nguồn (nếu sinh từ 1 tài liệu cụ thể) */
  documentId?: string;

  /** ID môn học */
  subjectId: string;

  /** Nội dung câu hỏi trắc nghiệm */
  question: string;

  /** Danh sách các lựa chọn đáp án (thường 4 lựa chọn A, B, C, D) */
  options: QuizOption[];

  /** Lời giải thích chi tiết tại sao đáp án đó đúng */
  explanation: string;

  /** Mức độ khó của câu hỏi */
  difficulty: QuizDifficulty;

  /** Số trang hoặc trích đoạn tài liệu làm căn cứ ra câu hỏi */
  referenceSnippet?: string;
  referencePage?: number;

  /** Danh sách nhãn phân loại kiến thức (vd: ["Bộ nhớ đệm", "Phần cứng"]) */
  tags: string[];

  /** Lựa chọn của người dùng trong phiên làm bài hiện tại (nếu có) */
  userSelectedOptionId?: string;

  /** Thời gian tạo */
  createdAt: string;
}

export interface QuizSessionResult {
  sessionId: string;
  subjectId: string;
  totalQuestions: number;
  correctAnswersCount: number;
  scorePercentage: number;
  timeSpentSeconds: number;
  completedAt: string;
}
