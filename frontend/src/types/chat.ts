/**
 * ChatMessage (Tin nhắn RAG Q&A kèm Citation nguồn) Interface
 * Hệ thống hỏi đáp thông minh dựa trên tài liệu đã vector hóa.
 */

export type MessageSender = 'user' | 'assistant' | 'system';

export interface Citation {
  /** Định danh trích dẫn */
  id: string;

  /** ID tài liệu gốc được trích xuất */
  documentId: string;

  /** Tiêu đề tài liệu */
  documentTitle: string;

  /** Trang cụ thể trong tài liệu (nếu có) */
  pageNumber?: number;

  /** Đoạn trích dẫn nguyên văn dùng làm căn cứ trả lời */
  snippet: string;

  /** Điểm tương đồng ngữ nghĩa (Cosine Similarity score, từ 0.0 đến 1.0) */
  similarityScore?: number;
}

export interface ChatMessage {
  /** Định danh duy nhất của tin nhắn */
  id: string;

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
