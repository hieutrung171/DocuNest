/**
 * Summary (Tóm tắt thông minh & Từ khóa quan trọng) Interface
 * Được sinh tự động từ tài liệu qua LLM.
 */

export interface SummaryKeyConcept {
  /** Thuật ngữ hoặc khái niệm quan trọng */
  term: string;

  /** Định nghĩa hoặc giải thích ngắn gọn */
  definition: string;

  /** Phân tích chi tiết hơn (cơ chế, công thức, ưu nhược điểm...) */
  details?: string;

  /** Số trang tham chiếu xuất hiện khái niệm */
  pageReference?: number;
}

export interface Summary {
  /** Định danh bản tóm tắt */
  id: string;

  /** ID tài liệu nguồn */
  documentId: string;

  /** Tiêu đề bản tóm tắt */
  title: string;

  /** Đoạn tóm tắt tổng quan ngắn gọn (Executive summary) */
  shortOverview: string;

  /** Các ý chính quan trọng (Bullet points) */
  bulletPoints: string[];

  /** Danh sách khái niệm và từ khóa chính */
  keyConcepts: SummaryKeyConcept[];

  /** Danh sách tag từ khóa (Tags / Keywords) */
  keywords: string[];

  /** Ước tính thời gian đọc bản tóm tắt (phút) */
  estimatedReadingMinutes: number;

  /** Model AI đã thực hiện tóm tắt (vd: "gemini-1.5-pro", "gemini-1.5-flash") */
  generatedByModel: string;

  /** Phiên bản tóm tắt (hỗ trợ tái tạo tóm tắt mới) */
  version: number;

  /** Thời gian tạo */
  createdAt: string;

  /** Thời gian cập nhật */
  updatedAt: string;
}
