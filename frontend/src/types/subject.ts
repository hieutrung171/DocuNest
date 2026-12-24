/**
 * Subject (Môn học / Học phần) Interface
 * Khớp 100% với FastAPI SubjectResponse và hỗ trợ UI DocuNest.
 */

export interface Subject {
  /** Định danh duy nhất của môn học (UUID) */
  id: string;

  /** ID của người dùng sở hữu */
  user_id: string;

  /** Tên môn học */
  title: string;

  /** Mã học phần (vd: "IT3010", "MATH101") */
  code?: string | null;

  /** Mô tả tóm tắt môn học */
  description?: string | null;

  /** Học kỳ / Năm học (vd: "Học kỳ 1 - 2026") */
  semester?: string | null;

  /** Số tín chỉ học phần */
  credit_hours: number;

  /** Màu chủ đạo định danh môn học dạng mã HEX (vd: "#0D9488") */
  color_hex: string;

  /** Thời gian tạo */
  created_at: string;

  // Frontend helper & legacy aliases
  total_documents?: number;
  colorHex?: string;
  creditHours?: number;
  userId?: string;
  createdAt?: string;
  totalDocuments?: number;
  totalQuizzes?: number;
  totalFlashcards?: number;
  status?: 'active' | 'archived';
  icon?: string;
}

export interface CreateSubjectDTO {
  title: string;
  code?: string | null;
  description?: string | null;
  semester?: string | null;
  credit_hours?: number;
  color_hex?: string;
}

export interface UpdateSubjectDTO {
  title?: string;
  code?: string | null;
  description?: string | null;
  semester?: string | null;
  credit_hours?: number;
  color_hex?: string;
}
