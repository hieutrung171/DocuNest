/**
 * ChatMessage (Tin nhắn RAG Q&A kèm Citation nguồn) Interface
 * Hệ thống hỏi đáp thông minh dựa trên tài liệu đã vector hóa.
 */

export type MessageSender = 'user' | 'assistant' | 'system';

export type ChatRagStatus =
  | 'grounded'
  | 'other_subject_match'
  | 'not_found'
  | 'general_knowledge';

export interface SuggestedSubjectInfo {
  id: string;
  name: string;
}

export interface Citation {
  /** Định danh trích dẫn */
  id: string;

  /** Loại nguồn: tài liệu tải lên hoặc nguồn web xác thực từ tìm kiếm */
  sourceType?: 'document' | 'web';

  /** ID tài liệu gốc được trích xuất */
  documentId: string;

  /** Tiêu đề tài liệu hoặc tiêu đề trang web */
  documentTitle: string;

  /** Trang cụ thể trong tài liệu (nếu có) */
  pageNumber?: number;

  /** URL xác thực (chỉ có với nguồn web từ search grounding) */
  url?: string;

  /** Tên miền của nguồn web xác thực */
  domain?: string;

  /** Đoạn trích dẫn nguyên văn dùng làm căn cứ trả lời */
  snippet?: string;

  /** Điểm tương đồng ngữ nghĩa (Cosine Similarity score, từ 0.0 đến 1.0) */
  similarityScore?: number;
}

export interface ChatSession {
  id: string;
  userId: string;
  title: string;
  subjectId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  /** Định danh duy nhất của tin nhắn */
  id: string;

  /** ID phiên chat (Multi-session) */
  sessionId?: string | null;

  /** ID phiên hội thoại (Conversation / Session ID) */
  conversationId: string;

  /** Người gửi tin nhắn */
  sender: MessageSender;

  /** Nội dung văn bản của câu hỏi hoặc câu trả lời (Markdown hỗ trợ) */
  content: string;

  /** Danh sách các trích dẫn nguồn RAG (chỉ có khi sender === 'assistant') */
  citations?: Citation[];

  /** Trạng thái gửi / sinh câu trả lời */
  status?: 'sending' | 'streaming' | 'completed' | 'error';

  /** Trạng thái 3-Tier RAG cho tin nhắn phản hồi */
  ragStatus?: ChatRagStatus;

  /** Môn học gợi ý nếu câu hỏi thuộc môn khác (Tier 2) */
  suggestedSubject?: SuggestedSubjectInfo | null;

  /** Đánh dấu câu trả lời dùng kiến thức chung ngoài tài liệu (Tier 3) */
  isGeneralKnowledge?: boolean;

  /** Câu hỏi gốc để hỗ trợ bấm hỏi lại theo môn khác hoặc kiến thức chung */
  originalPrompt?: string;

  /** Lượng token sử dụng trong lượt phản hồi này */
  tokenUsage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };

  /** Thời gian tạo tin nhắn */
  createdAt: string;
}

export interface Conversation {
  id: string;
  subjectId?: string;
  documentId?: string;
  title: string;
  lastMessageAt: string;
  createdAt: string;
}
