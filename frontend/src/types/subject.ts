/**
 * Subject (Môn học / Học phần) Interface
 * Quản lý thông tin môn học, tổ chức tài liệu và tiến độ học tập.
 */

export interface Subject {
  /** Định danh duy nhất của môn học */
  id: string;

  /** Tên môn học (vd: "Cấu trúc dữ liệu và giải thuật") */
  title: string;

  /** Mã học phần (vd: "IT3010", "MATH101") */
  code: string;

  /** Mô tả tóm tắt môn học */
  description?: string;

  /** Tên biểu tượng (từ Lucide Icons, vd: "Binary", "Calculator", "BookOpen") */
  icon?: string;

  /** Màu chủ đạo định danh môn học dạng mã HEX (vd: "#0D9488") */
  colorHex?: string;

  /** Học kỳ / Năm học (vd: "Học kỳ 1 - 2026") */
  semester?: string;

  /** Số tín chỉ học phần */
  creditHours?: number;

  /** Tổng số tài liệu đã tải lên môn học */
  totalDocuments: number;

  /** Tổng số câu trắc nghiệm đã tạo */
  totalQuizzes: number;

  /** Tổng số thẻ flashcard đã tạo */
  totalFlashcards: number;

  /** Trạng thái lưu trữ (active: đang học, archived: đã hoàn thành) */
  status: 'active' | 'archived';

  /** ID của người dùng sở hữu */
  userId: string;

  /** Thời gian tạo */
  createdAt: string;

  /** Thời gian cập nhật gần nhất */
  updatedAt: string;
}

export type CreateSubjectDTO = Omit<
  Subject,
  'id' | 'totalDocuments' | 'totalQuizzes' | 'totalFlashcards' | 'createdAt' | 'updatedAt'
>;

export type UpdateSubjectDTO = Partial<CreateSubjectDTO>;
