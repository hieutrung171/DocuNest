/**
 * Document (Tài liệu học tập) Interface
 * Hỗ trợ PDF, DOCX, PPTX kèm trạng thái xử lý AI (OCR, Embedding, Vector Indexing).
 */

export type DocumentFileType = 'pdf' | 'docx' | 'pptx' | 'txt' | 'md' | 'image';

export type DocumentAIStatus =
  | 'uploaded'    // Vừa tải lên, đang xếp hàng chờ xử lý
  | 'extracting'  // Đang trích xuất nội dung văn bản / OCR
  | 'summarizing' // Đang tạo tóm tắt AI
  | 'embedding'   // Đang tạo vector embedding & chunking
  | 'ready'       // Đã xử lý hoàn tất, sẵn sàng cho RAG Chat, Tóm tắt, Thi thử
  | 'error';      // Gặp lỗi trong quá trình xử lý

export interface DocumentMetadata {
  /** Tổng số trang (với PDF/PPTX/DOCX) */
  pageCount?: number;

  /** Tổng số từ trích xuất được */
  wordCount?: number;

  /** Ngôn ngữ chính phát hiện được (vd: "vi", "en") */
  language?: string;

  /** Tác giả gốc nếu có trong metadata file */
  author?: string;

  /** Danh sách các chương mục / headings chính trích xuất được */
  tableOfContents?: {
    title: string;
    page: number;
    level: number;
  }[];
}

export interface Document {
  /** Định danh duy nhất của tài liệu */
  id: string;

  /** Tiêu đề hiển thị của tài liệu */
  title: string;

  /** Tên tệp gốc khi người dùng tải lên (vd: "chuong-3-mang-may-tinh.pdf") */
  originalName: string;

  /** Đường dẫn truy cập file đã lưu (CDN URL hoặc Storage path) */
  fileUrl: string;

  /** Định dạng tệp tin */
  fileType: DocumentFileType;

  /** Kích thước tệp tin tính bằng bytes */
  fileSize: number;

  /** ID môn học chứa tài liệu này */
  subjectId: string;

  /** Trạng thái quy trình xử lý AI */
  aiStatus: DocumentAIStatus;

  /** Tiến độ xử lý AI (từ 0 đến 100%) */
  processingProgress: number;

  /** Thông báo lỗi chi tiết nếu aiStatus === 'error' */
  errorMessage?: string;

  /** Thông số kỹ thuật của tài liệu */
  metadata?: DocumentMetadata;

  /** ID tóm tắt liên kết (nếu đã xử lý AI xong) */
  summaryId?: string;

  /** ID người dùng sở hữu */
  userId: string;

  /** Thời gian tạo */
  createdAt: string;

  /** Thời gian cập nhật */
  updatedAt: string;
}

export interface DocumentUploadResponse {
  documentId: string;
  uploadUrl?: string;
  status: DocumentAIStatus;
}

export type SharePermission = 'viewer' | 'learner';
export type ShareStatus = 'pending' | 'accepted';
export type DocumentAccessRole = 'owner' | 'learner' | 'viewer';

export interface ShareUserInfo {
  id: string;
  name: string;
  username: string;
  avatar_url?: string | null;
  avatar_color?: string;
}

export interface DocumentShareItem {
  id: string;
  document_id: string;
  permission: SharePermission;
  status: ShareStatus;
  created_at: string;
  user: ShareUserInfo;
}

export interface SharedDocumentItem {
  share_id: string;
  permission: SharePermission;
  status: ShareStatus;
  shared_at: string;
  owner: ShareUserInfo;
  subject_title?: string | null;
  document: Document;
}

export interface SharedByMeItem {
  share_id: string;
  permission: SharePermission;
  status: ShareStatus;
  shared_at: string;
  recipient: ShareUserInfo;
  subject_title?: string | null;
  document: Document;
}
