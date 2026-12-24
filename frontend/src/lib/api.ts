import { SUBJECT_PALETTE, getSubjectColor } from './subjectColors';
import type {
  User,
  UserRole,
  UserStats,
  UserSearchItem,
  AdminStats,
  AdminUserItem,
  AdminDocumentItem,
  UpdateUserDTO,
  ChangePasswordDTO,
  AuthToken,
  Subject,
  CreateSubjectDTO,
  UpdateSubjectDTO,
  Document,
  DocumentFileType,
  DocumentAIStatus,
  SharePermission,
  ShareStatus,
  DocumentAccessRole,
  ShareUserInfo,
  DocumentShareItem,
  SharedDocumentItem,
  SharedByMeItem,
  Summary,
  QuizQuestion,
  QuizDifficulty,
  MockExamAttemptSummary,
  MockExamAttemptDetail,
  MockExamQuestion,
  Flashcard,
  ChatMessage,
  ChatSession,
  Citation,
  StudyStats,
  StudySessionSaveResult,
  StudyCalendarData,
  Note,
  CreateNoteDTO,
  UpdateNoteDTO,
} from '@/types';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

/**
 * Chuyển đổi đường dẫn media tương đối (/uploads/...) thành URL đầy đủ của Backend
 */
export function resolveMediaUrl(path?: string | null): string | null {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

/**
 * Standard fetch wrapper attaching Authorization header, handling JSON parsing,
 * and redirecting on 401 Unauthorized.
 */
export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string>),
  };

  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('access_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  // Handle 401 Unauthorized
  if (response.status === 401) {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('docunest_user');

      // Only redirect if not already on an auth page
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/register') {
        window.location.href = '/login';
      }
    }
  }

  // Handle No Content response
  if (response.status === 204) {
    return null as T;
  }

  let responseData: unknown = null;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    try {
      responseData = await response.json();
    } catch {
      responseData = null;
    }
  } else {
    try {
      responseData = await response.text();
    } catch {
      responseData = null;
    }
  }

  if (!response.ok) {
    let errorDetail = `Lỗi hệ thống (${response.status})`;
    if (responseData && typeof responseData === 'object' && 'detail' in responseData) {
      const detail = (responseData as { detail: unknown }).detail;
      if (typeof detail === 'string') {
        errorDetail = detail;
      } else if (Array.isArray(detail) && detail.length > 0) {
        errorDetail = detail.map((err) => err.msg || JSON.stringify(err)).join(', ');
      }
    }
    throw new ApiError(response.status, errorDetail, responseData);
  }

  return responseData as T;
}

/**
 * Normalizes subject data from backend to ensure both snake_case (FastAPI)
 * and camelCase (legacy UI components) properties are populated.
 */
export function normalizeSubject(sub: Subject): Subject {
  const color = getSubjectColor({
    id: sub.id,
    title: sub.title,
    color_hex: sub.color_hex,
    colorHex: sub.colorHex,
  });
  const credits = sub.credit_hours ?? sub.creditHours ?? 3;
  const userId = sub.user_id || sub.userId || '';
  const createdAt = sub.created_at || sub.createdAt || new Date().toISOString();

  return {
    ...sub,
    color_hex: color,
    colorHex: color,
    credit_hours: credits,
    creditHours: credits,
    user_id: userId,
    userId: userId,
    created_at: createdAt,
    createdAt: createdAt,
    total_documents: sub.total_documents ?? sub.totalDocuments ?? 0,
    totalDocuments: sub.total_documents ?? sub.totalDocuments ?? 0,
    totalQuizzes: sub.totalQuizzes ?? 0,
    totalFlashcards: sub.totalFlashcards ?? 0,
    status: sub.status ?? 'active',
  };
}

// -------------------------------------------------------------
// Auth API Endpoints
// -------------------------------------------------------------
export const authApi = {
  /**
   * Đăng ký tài khoản mới (gồm Họ tên, Username, Email và Mật khẩu)
   */
  async register(data: {
    name: string;
    username: string;
    email: string;
    password: string;
  }): Promise<User> {
    return apiFetch<User>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Đăng nhập bằng Email hoặc Username lấy access_token
   */
  async login(data: { identifier: string; password: string }): Promise<AuthToken> {
    return apiFetch<AuthToken>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Lấy thông tin user hiện tại qua JWT Bearer
   */
  async getMe(): Promise<User> {
    return apiFetch<User>('/auth/me', {
      method: 'GET',
    });
  },

  /**
   * Yêu cầu mã OTP 6 chữ số để đặt lại mật khẩu
   */
  async forgotPassword(email: string): Promise<{
    message: string;
    email_sent: boolean;
    dev_otp?: string | null;
  }> {
    return apiFetch('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  /**
   * Xác thực OTP và đặt lại mật khẩu mới
   */
  async resetPassword(data: {
    email: string;
    otp: string;
    new_password: string;
    confirm_password: string;
  }): Promise<{ message: string }> {
    return apiFetch('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * URL khởi chạy luồng Google OAuth 2.0 trên Backend
   */
  getGoogleLoginUrl(): string {
    return `${API_BASE_URL}/auth/google/login`;
  },
};

// -------------------------------------------------------------
// Subjects API Endpoints
// -------------------------------------------------------------
export const subjectsApi = {
  /**
   * Lấy danh sách môn học của người dùng hiện tại
   */
  async getAll(): Promise<Subject[]> {
    const list = await apiFetch<Subject[]>('/subjects', {
      method: 'GET',
    });
    return Array.isArray(list) ? list.map(normalizeSubject) : [];
  },

  /**
   * Lấy chi tiết một môn học theo ID
   */
  async getById(subjectId: string): Promise<Subject> {
    const sub = await apiFetch<Subject>(`/subjects/${subjectId}`, {
      method: 'GET',
    });
    return normalizeSubject(sub);
  },

  /**
   * Tạo môn học mới
   */
  async create(data: CreateSubjectDTO): Promise<Subject> {
    const payload = {
      title: data.title,
      code: data.code || null,
      description: data.description || null,
      semester: data.semester || null,
      credit_hours: data.credit_hours ?? 3,
      color_hex: data.color_hex || SUBJECT_PALETTE[0],
    };
    const created = await apiFetch<Subject>('/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return normalizeSubject(created);
  },

  /**
   * Cập nhật thông tin môn học
   */
  async update(subjectId: string, data: UpdateSubjectDTO): Promise<Subject> {
    const updated = await apiFetch<Subject>(`/subjects/${subjectId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
    return normalizeSubject(updated);
  },

  /**
   * Xóa môn học
   */
  async delete(subjectId: string): Promise<void> {
    await apiFetch<void>(`/subjects/${subjectId}`, {
      method: 'DELETE',
    });
  },
};

// -------------------------------------------------------------
// Users Profile & Settings API Endpoints
// -------------------------------------------------------------
export const usersApi = {
  /**
   * Tìm kiếm người dùng đang hoạt động theo username hoặc tên (autocomplete chia sẻ)
   */
  async search(query: string): Promise<UserSearchItem[]> {
    const trimmed = query.trim().replace(/^@+/, '').trim();
    if (!trimmed) return [];
    return apiFetch<UserSearchItem[]>(
      `/api/users/search?q=${encodeURIComponent(trimmed)}`,
      { method: 'GET' }
    );
  },

  /**
   * Lấy thống kê học tập thực tế từ database
   */
  async getStats(): Promise<UserStats> {
    return apiFetch<UserStats>('/users/me/stats', {
      method: 'GET',
    });
  },

  /**
   * Cập nhật thông tin hồ sơ (họ tên, avatar, preferences)
   */
  async updateMe(data: UpdateUserDTO): Promise<User> {
    return apiFetch<User>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  /**
   * Tải ảnh đại diện từ máy tính lên server
   */
  async uploadAvatar(file: File): Promise<User> {
    const formData = new FormData();
    formData.append('file', file);
    return apiFetch<User>('/users/me/avatar', {
      method: 'POST',
      body: formData,
    });
  },

  /**
   * Đổi mật khẩu tài khoản
   */
  async changePassword(data: ChangePasswordDTO): Promise<{ message: string }> {
    return apiFetch<{ message: string }>('/users/me/change-password', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Xuất toàn bộ dữ liệu học tập dạng JSON
   */
  async exportData(): Promise<Record<string, unknown>> {
    return apiFetch<Record<string, unknown>>('/users/me/export', {
      method: 'GET',
    });
  },

  /**
   * Xóa tài khoản vĩnh viễn (cần xác nhận mật khẩu)
   */
  async deleteAccount(password: string): Promise<void> {
    await apiFetch<void>('/users/me', {
      method: 'DELETE',
      body: JSON.stringify({ password }),
    });
  },
};

// -------------------------------------------------------------
// Admin RBAC API Endpoints (Requires role === 'admin')
// -------------------------------------------------------------
export const adminApi = {
  async getStats(): Promise<AdminStats> {
    return apiFetch<AdminStats>('/api/admin/stats', { method: 'GET' });
  },

  async listUsers(params?: {
    search?: string;
    role?: UserRole | 'all';
    isActive?: 'all' | 'active' | 'locked';
  }): Promise<AdminUserItem[]> {
    const qs = new URLSearchParams();
    if (params?.search && params.search.trim()) {
      qs.set('search', params.search.trim());
    }
    if (params?.role && params.role !== 'all') {
      qs.set('role', params.role);
    }
    if (params?.isActive === 'active') {
      qs.set('is_active', 'true');
    } else if (params?.isActive === 'locked') {
      qs.set('is_active', 'false');
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<AdminUserItem[]>(`/api/admin/users${suffix}`, {
      method: 'GET',
    });
  },

  async updateUserStatus(userId: string, isActive: boolean): Promise<AdminUserItem> {
    return apiFetch<AdminUserItem>(`/api/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive }),
    });
  },

  async updateUserRole(userId: string, role: UserRole): Promise<AdminUserItem> {
    return apiFetch<AdminUserItem>(`/api/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  async listDocuments(params?: {
    search?: string;
    fileType?: string;
  }): Promise<AdminDocumentItem[]> {
    const qs = new URLSearchParams();
    if (params?.search && params.search.trim()) {
      qs.set('search', params.search.trim());
    }
    if (params?.fileType && params.fileType !== 'all') {
      qs.set('file_type', params.fileType);
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<AdminDocumentItem[]>(`/api/admin/documents${suffix}`, {
      method: 'GET',
    });
  },

  async deleteDocument(documentId: string): Promise<void> {
    await apiFetch<void>(`/api/admin/documents/${documentId}`, {
      method: 'DELETE',
    });
  },
};

// -------------------------------------------------------------
// Documents API Endpoints
// -------------------------------------------------------------
interface BackendDocument {
  id: string;
  user_id: string;
  subject_id: string;
  title: string;
  original_name: string;
  storage_path: string;
  file_type: string;
  mime_type: string;
  file_size: number;
  ai_status: string;
  processing_progress: number;
  error_message?: string | null;
  page_count?: number | null;
  word_count?: number | null;
  extracted_text?: string | null;
  access_role?: DocumentAccessRole;
  share_id?: string | null;
  owner?: ShareUserInfo | null;
  created_at: string;
  updated_at: string;
}

interface BackendSharedDocumentItem {
  share_id: string;
  permission: SharePermission;
  status: ShareStatus;
  shared_at: string;
  owner: ShareUserInfo;
  subject_title?: string | null;
  document: BackendDocument;
}

interface BackendSharedByMeItem {
  share_id: string;
  permission: SharePermission;
  status: ShareStatus;
  shared_at: string;
  recipient: ShareUserInfo;
  subject_title?: string | null;
  document: BackendDocument;
}

export function normalizeDocument(raw: BackendDocument): Document {
  return {
    id: raw.id,
    title: raw.title,
    originalName: raw.original_name,
    fileUrl: resolveMediaUrl(raw.storage_path) || raw.storage_path,
    fileType: (raw.file_type || 'pdf') as DocumentFileType,
    fileSize: raw.file_size,
    subjectId: raw.subject_id,
    aiStatus: (raw.ai_status || 'uploaded') as DocumentAIStatus,
    processingProgress: raw.processing_progress ?? 100,
    errorMessage: raw.error_message || undefined,
    metadata: {
      pageCount: raw.page_count ?? undefined,
      wordCount: raw.word_count ?? undefined,
    },
    userId: raw.user_id,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

export const documentsApi = {
  /**
   * Lấy danh sách tài liệu của người dùng hiện tại (có thể lọc theo môn học)
   */
  async getAll(subjectId?: string): Promise<Document[]> {
    const query =
      subjectId && subjectId !== 'all'
        ? `?subject_id=${encodeURIComponent(subjectId)}`
        : '';
    const list = await apiFetch<BackendDocument[]>(`/documents${query}`, {
      method: 'GET',
    });
    return Array.isArray(list) ? list.map(normalizeDocument) : [];
  },

  /**
   * Tải tài liệu mới lên Backend (lưu ổ cứng + trích xuất text + lưu PostgreSQL)
   */
  async upload(file: File, subjectId: string, title?: string): Promise<Document> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('subject_id', subjectId);
    if (title && title.trim()) {
      formData.append('title', title.trim());
    }
    const created = await apiFetch<BackendDocument>('/documents/upload', {
      method: 'POST',
      body: formData,
    });
    return normalizeDocument(created);
  },

  /**
   * Lấy chi tiết tài liệu bao gồm văn bản đã trích xuất và quyền truy cập
   */
  async getById(
    documentId: string
  ): Promise<
    Document & {
      extractedText?: string | null;
      accessRole: DocumentAccessRole;
      shareId?: string | null;
      owner?: ShareUserInfo | null;
    }
  > {
    const raw = await apiFetch<BackendDocument>(`/documents/${documentId}`, {
      method: 'GET',
    });
    return {
      ...normalizeDocument(raw),
      extractedText: raw.extracted_text ?? null,
      accessRole: raw.access_role ?? 'owner',
      shareId: raw.share_id ?? null,
      owner: raw.owner ?? null,
    };
  },

  /**
   * Quét OCR bằng Gemini cho tệp PDF scan / ảnh công thức
   */
  async runOcr(
    documentId: string
  ): Promise<Document & { extractedText?: string | null }> {
    const raw = await apiFetch<BackendDocument>(`/documents/${documentId}/ocr`, {
      method: 'POST',
    });
    return {
      ...normalizeDocument(raw),
      extractedText: raw.extracted_text ?? null,
    };
  },

  /**
   * Xóa tài liệu khỏi cả ổ cứng và PostgreSQL
   */
  async delete(documentId: string): Promise<void> {
    await apiFetch<void>(`/documents/${documentId}`, {
      method: 'DELETE',
    });
  },

  /**
   * Chia sẻ tài liệu cho người dùng khác qua username
   */
  async share(
    documentId: string,
    username: string,
    permission: SharePermission
  ): Promise<DocumentShareItem> {
    return apiFetch<DocumentShareItem>(`/api/documents/${documentId}/share`, {
      method: 'POST',
      body: JSON.stringify({ username, permission }),
    });
  },

  /**
   * Lấy danh sách người đang được chia sẻ tài liệu (chủ sở hữu)
   */
  async listShares(documentId: string): Promise<DocumentShareItem[]> {
    return apiFetch<DocumentShareItem[]>(`/api/documents/${documentId}/shares`, {
      method: 'GET',
    });
  },

  /**
   * Đổi quyền của một bản ghi chia sẻ (viewer <-> learner)
   */
  async updateShare(
    documentId: string,
    shareId: string,
    permission: SharePermission
  ): Promise<DocumentShareItem> {
    return apiFetch<DocumentShareItem>(
      `/api/documents/${documentId}/shares/${shareId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ permission }),
      }
    );
  },

  /**
   * Thu hồi quyền truy cập hoặc người nhận tự rời khỏi tài liệu được chia sẻ
   */
  async deleteShare(documentId: string, shareId: string): Promise<void> {
    await apiFetch<void>(`/api/documents/${documentId}/shares/${shareId}`, {
      method: 'DELETE',
    });
  },

  /**
   * Lấy danh sách tài liệu người khác đã chia sẻ với mình
   */
  async listSharedWithMe(statusFilter?: ShareStatus): Promise<SharedDocumentItem[]> {
    const query = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
    const list = await apiFetch<BackendSharedDocumentItem[]>(
      `/api/documents/shared-with-me${query}`,
      { method: 'GET' }
    );
    return Array.isArray(list)
      ? list.map((item) => ({
          share_id: item.share_id,
          permission: item.permission,
          status: item.status ?? 'accepted',
          shared_at: item.shared_at,
          owner: item.owner,
          subject_title: item.subject_title ?? null,
          document: normalizeDocument(item.document),
        }))
      : [];
  },

  /**
   * Lấy danh sách tài liệu mà người dùng hiện tại đã chia sẻ cho người khác
   */
  async listSharedByMe(): Promise<SharedByMeItem[]> {
    const list = await apiFetch<BackendSharedByMeItem[]>(
      '/api/documents/shared-by-me',
      { method: 'GET' }
    );
    return Array.isArray(list)
      ? list.map((item) => ({
          share_id: item.share_id,
          permission: item.permission,
          status: item.status ?? 'pending',
          shared_at: item.shared_at,
          recipient: item.recipient,
          subject_title: item.subject_title ?? null,
          document: normalizeDocument(item.document),
        }))
      : [];
  },

  /**
   * Người nhận chấp nhận lời mời chia sẻ tài liệu
   */
  async acceptShare(shareId: string): Promise<SharedDocumentItem> {
    const item = await apiFetch<BackendSharedDocumentItem>(
      `/api/documents/shares/${shareId}/accept`,
      { method: 'POST' }
    );
    return {
      share_id: item.share_id,
      permission: item.permission,
      status: item.status ?? 'accepted',
      shared_at: item.shared_at,
      owner: item.owner,
      subject_title: item.subject_title ?? null,
      document: normalizeDocument(item.document),
    };
  },

  /**
   * Người nhận từ chối lời mời chia sẻ tài liệu
   */
  async declineShare(shareId: string): Promise<void> {
    await apiFetch<void>(`/api/documents/shares/${shareId}/decline`, {
      method: 'POST',
    });
  },
};

// -------------------------------------------------------------
// AI Workspace Endpoints (Summary, Quiz, Flashcard, RAG Chat)
// -------------------------------------------------------------
interface BackendSummary {
  id: string;
  user_id: string;
  document_id: string;
  title: string;
  short_overview: string;
  bullet_points: string[];
  key_concepts: { term: string; definition: string; details?: string; pageReference?: number }[];
  keywords: string[];
  estimated_reading_minutes: number;
  generated_by_model: string;
  version: number;
  created_at: string;
  updated_at: string;
}

interface BackendQuizQuestion {
  id: string;
  user_id: string;
  document_id: string;
  subject_id: string;
  question: string;
  options: { id: string; text: string; isCorrect: boolean }[];
  explanation: string;
  difficulty: QuizDifficulty;
  reference_snippet?: string | null;
  reference_page?: number | null;
  tags: string[];
  created_at: string;
}

interface BackendFlashcard {
  id: string;
  user_id: string;
  document_id: string;
  subject_id: string;
  front_content: string;
  back_content: string;
  hint?: string | null;
  mastery_level: 'new' | 'learning' | 'reviewing' | 'mastered';
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  next_review_date: string;
  last_reviewed_at?: string | null;
  created_at: string;
  updated_at: string;
}

interface BackendChatSession {
  id: string;
  user_id: string;
  title: string;
  subject_id?: string | null;
  created_at: string;
  updated_at: string;
}

interface BackendChatMessage {
  id: string;
  user_id: string;
  session_id?: string | null;
  document_id?: string | null;
  subject_id?: string | null;
  conversation_id: string;
  sender: 'user' | 'assistant' | 'system';
  content: string;
  citations: Citation[];
  created_at: string;
}

function normalizeChatSession(raw: BackendChatSession): ChatSession {
  return {
    id: raw.id,
    userId: raw.user_id,
    title: raw.title,
    subjectId: raw.subject_id ?? null,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

function normalizeSummary(raw: BackendSummary): Summary {
  return {
    id: raw.id,
    documentId: raw.document_id,
    title: raw.title,
    shortOverview: raw.short_overview,
    bulletPoints: raw.bullet_points || [],
    keyConcepts: raw.key_concepts || [],
    keywords: raw.keywords || [],
    estimatedReadingMinutes: raw.estimated_reading_minutes || 3,
    generatedByModel: raw.generated_by_model || 'gemini-2.5-flash',
    version: raw.version || 1,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

function normalizeQuiz(raw: BackendQuizQuestion): QuizQuestion {
  return {
    id: raw.id,
    documentId: raw.document_id,
    subjectId: raw.subject_id,
    question: raw.question,
    options: raw.options || [],
    explanation: raw.explanation,
    difficulty: raw.difficulty || 'medium',
    referenceSnippet: raw.reference_snippet || undefined,
    referencePage: raw.reference_page || undefined,
    tags: raw.tags || [],
    createdAt: raw.created_at,
  };
}

function normalizeFlashcard(raw: BackendFlashcard): Flashcard {
  return {
    id: raw.id,
    documentId: raw.document_id,
    subjectId: raw.subject_id,
    frontContent: raw.front_content,
    backContent: raw.back_content,
    hint: raw.hint || undefined,
    masteryLevel: raw.mastery_level || 'new',
    easeFactor: raw.ease_factor ?? 2.5,
    intervalDays: raw.interval_days ?? 1,
    repetitions: raw.repetitions ?? 0,
    nextReviewDate: raw.next_review_date,
    lastReviewedAt: raw.last_reviewed_at || undefined,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

function normalizeChatMessage(raw: BackendChatMessage): ChatMessage {
  return {
    id: raw.id,
    sessionId: raw.session_id ?? null,
    conversationId: raw.conversation_id,
    sender: raw.sender,
    content: raw.content,
    citations: raw.citations || [],
    status: 'completed',
    createdAt: raw.created_at,
  };
}

export const aiApi = {
  async listSummaries(subjectId?: string): Promise<Summary[]> {
    const query =
      subjectId && subjectId !== 'all'
        ? `?subject_id=${encodeURIComponent(subjectId)}`
        : '';
    const list = await apiFetch<BackendSummary[]>(`/ai/summaries${query}`, {
      method: 'GET',
    });
    return Array.isArray(list) ? list.map(normalizeSummary) : [];
  },

  async getDocumentSummary(documentId: string): Promise<Summary | null> {
    const raw = await apiFetch<BackendSummary | null>(
      `/ai/documents/${documentId}/summary`,
      { method: 'GET' }
    );
    return raw ? normalizeSummary(raw) : null;
  },

  async generateSummary(documentId: string): Promise<Summary> {
    const raw = await apiFetch<BackendSummary>(
      `/ai/documents/${documentId}/summary`,
      { method: 'POST' }
    );
    return normalizeSummary(raw);
  },

  async deleteSummary(summaryId: string): Promise<void> {
    await apiFetch<void>(`/ai/summaries/${summaryId}`, {
      method: 'DELETE',
    });
  },

  async explainTopic(
    documentId: string,
    topic: string
  ): Promise<{ topic: string; explanation: string }> {
    return apiFetch<{ topic: string; explanation: string }>(
      `/ai/documents/${documentId}/explain-topic`,
      {
        method: 'POST',
        body: JSON.stringify({ topic }),
      }
    );
  },

  async listQuizzes(params?: {
    subjectId?: string;
    documentId?: string;
  }): Promise<QuizQuestion[]> {
    const qs = new URLSearchParams();
    if (params?.subjectId && params.subjectId !== 'all') {
      qs.set('subject_id', params.subjectId);
    }
    if (params?.documentId && params.documentId !== 'all') {
      qs.set('document_id', params.documentId);
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const list = await apiFetch<BackendQuizQuestion[]>(`/ai/quizzes${suffix}`, {
      method: 'GET',
    });
    return Array.isArray(list) ? list.map(normalizeQuiz) : [];
  },

  async generateQuiz(
    documentId: string,
    count: number,
    difficulty: QuizDifficulty
  ): Promise<QuizQuestion[]> {
    const list = await apiFetch<BackendQuizQuestion[]>(
      `/ai/documents/${documentId}/quizzes`,
      {
        method: 'POST',
        body: JSON.stringify({ count, difficulty }),
      }
    );
    return Array.isArray(list) ? list.map(normalizeQuiz) : [];
  },

  async listFlashcards(documentId: string): Promise<Flashcard[]> {
    const list = await apiFetch<BackendFlashcard[]>(
      `/ai/documents/${documentId}/flashcards`,
      { method: 'GET' }
    );
    return Array.isArray(list) ? list.map(normalizeFlashcard) : [];
  },

  async generateFlashcards(documentId: string, count = 8): Promise<Flashcard[]> {
    const list = await apiFetch<BackendFlashcard[]>(
      `/ai/documents/${documentId}/flashcards`,
      {
        method: 'POST',
        body: JSON.stringify({ count }),
      }
    );
    return Array.isArray(list) ? list.map(normalizeFlashcard) : [];
  },

  async createManualFlashcard(
    documentId: string,
    frontContent: string,
    backContent: string,
    hint?: string
  ): Promise<Flashcard> {
    const raw = await apiFetch<BackendFlashcard>(
      `/ai/documents/${documentId}/flashcards/manual`,
      {
        method: 'POST',
        body: JSON.stringify({
          front_content: frontContent,
          back_content: backContent,
          hint: hint || null,
        }),
      }
    );
    return normalizeFlashcard(raw);
  },

  async rateFlashcard(
    cardId: string,
    rating: 'again' | 'good' | 'easy'
  ): Promise<Flashcard> {
    const raw = await apiFetch<BackendFlashcard>(`/ai/flashcards/${cardId}/rate`, {
      method: 'PATCH',
      body: JSON.stringify({ rating }),
    });
    return normalizeFlashcard(raw);
  },

  async listChatMessages(params?: {
    documentId?: string;
    subjectId?: string;
    conversationId?: string;
  }): Promise<ChatMessage[]> {
    const qs = new URLSearchParams();
    if (params?.documentId && params.documentId !== 'all') {
      qs.set('document_id', params.documentId);
    }
    if (params?.subjectId && params.subjectId !== 'all') {
      qs.set('subject_id', params.subjectId);
    }
    if (params?.conversationId) {
      qs.set('conversation_id', params.conversationId);
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const list = await apiFetch<BackendChatMessage[]>(
      `/ai/chat/messages${suffix}`,
      { method: 'GET' }
    );
    return Array.isArray(list) ? list.map(normalizeChatMessage) : [];
  },

  async listChatSessions(): Promise<ChatSession[]> {
    const list = await apiFetch<BackendChatSession[]>('/ai/chat/sessions', {
      method: 'GET',
    });
    return Array.isArray(list) ? list.map(normalizeChatSession) : [];
  },

  async createChatSession(payload?: {
    title?: string;
    subjectId?: string | null;
  }): Promise<ChatSession> {
    const raw = await apiFetch<BackendChatSession>('/ai/chat/sessions', {
      method: 'POST',
      body: JSON.stringify({
        title: payload?.title || null,
        subject_id:
          payload?.subjectId && payload.subjectId !== 'all'
            ? payload.subjectId
            : null,
      }),
    });
    return normalizeChatSession(raw);
  },

  async listSessionMessages(sessionId: string): Promise<ChatMessage[]> {
    const list = await apiFetch<BackendChatMessage[]>(
      `/ai/chat/sessions/${encodeURIComponent(sessionId)}/messages`,
      { method: 'GET' }
    );
    return Array.isArray(list) ? list.map(normalizeChatMessage) : [];
  },

  async deleteChatSession(sessionId: string): Promise<void> {
    await apiFetch<void>(
      `/ai/chat/sessions/${encodeURIComponent(sessionId)}`,
      { method: 'DELETE' }
    );
  },

  async sendChatMessage(payload: {
    query: string;
    documentId?: string;
    subjectId?: string;
    conversationId?: string;
    sessionId?: string | null;
    allowGeneralKnowledge?: boolean;
    lang?: 'vi' | 'en';
  }): Promise<{
    userMessage: ChatMessage;
    assistantMessage: ChatMessage;
    session: ChatSession | null;
    status: 'grounded' | 'other_subject_match' | 'not_found' | 'general_knowledge';
    suggestedSubject: { id: string; name: string } | null;
    isGeneralKnowledge: boolean;
  }> {
    const res = await apiFetch<{
      user_message: BackendChatMessage;
      assistant_message: BackendChatMessage;
      session?: BackendChatSession | null;
      status?: 'grounded' | 'other_subject_match' | 'not_found' | 'general_knowledge';
      suggested_subject?: { id: string; name: string } | null;
      is_general_knowledge?: boolean;
    }>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        query: payload.query,
        document_id:
          payload.documentId && payload.documentId !== 'all'
            ? payload.documentId
            : null,
        subject_id:
          payload.subjectId && payload.subjectId !== 'all'
            ? payload.subjectId
            : null,
        conversation_id: payload.conversationId || null,
        session_id: payload.sessionId || null,
        allow_general_knowledge: Boolean(payload.allowGeneralKnowledge),
        lang: payload.lang || null,
      }),
    });
    const ragStatus = res.status || 'grounded';
    const suggestedSubject = res.suggested_subject || null;
    const isGeneralKnowledge = Boolean(res.is_general_knowledge);
    const assistant = normalizeChatMessage(res.assistant_message);
    assistant.ragStatus = ragStatus;
    assistant.suggestedSubject = suggestedSubject;
    assistant.isGeneralKnowledge = isGeneralKnowledge;
    assistant.originalPrompt = payload.query;

    return {
      userMessage: normalizeChatMessage(res.user_message),
      assistantMessage: assistant,
      session: res.session ? normalizeChatSession(res.session) : null,
      status: ragStatus,
      suggestedSubject,
      isGeneralKnowledge,
    };
  },

  async clearChatMessages(params?: {
    documentId?: string;
    subjectId?: string;
    conversationId?: string;
  }): Promise<void> {
    const qs = new URLSearchParams();
    if (params?.documentId && params.documentId !== 'all') {
      qs.set('document_id', params.documentId);
    }
    if (params?.subjectId && params.subjectId !== 'all') {
      qs.set('subject_id', params.subjectId);
    }
    if (params?.conversationId) qs.set('conversation_id', params.conversationId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    await apiFetch<void>(`/ai/chat/messages${suffix}`, {
      method: 'DELETE',
    });
  },

  async generateMockExam(payload: {
    subjectId: string;
    easyCount: number;
    mediumCount: number;
    hardCount: number;
    durationMinutes: number;
  }): Promise<{
    examId: string;
    subjectId: string;
    subjectTitle: string;
    durationMinutes: number;
    totalQuestions: number;
    easyCount: number;
    mediumCount: number;
    hardCount: number;
    questions: {
      id: string;
      documentId: string;
      documentTitle: string;
      question: string;
      options: { id: string; text: string; isCorrect: boolean }[];
      explanation: string;
      difficulty: 'easy' | 'medium' | 'hard';
      referenceSnippet?: string;
      tags: string[];
    }[];
  }> {
    const raw = await apiFetch<{
      exam_id: string;
      subject_id: string;
      subject_title: string;
      duration_minutes: number;
      total_questions: number;
      easy_count: number;
      medium_count: number;
      hard_count: number;
      questions: {
        id: string;
        document_id: string;
        document_title: string;
        question: string;
        options: { id: string; text: string; isCorrect: boolean }[];
        explanation: string;
        difficulty: 'easy' | 'medium' | 'hard';
        reference_snippet?: string | null;
        tags?: string[];
      }[];
    }>('/ai/mock-exam/generate', {
      method: 'POST',
      body: JSON.stringify({
        subject_id: payload.subjectId,
        easy_count: payload.easyCount,
        medium_count: payload.mediumCount,
        hard_count: payload.hardCount,
        duration_minutes: payload.durationMinutes,
      }),
    });
    return {
      examId: raw.exam_id,
      subjectId: raw.subject_id,
      subjectTitle: raw.subject_title,
      durationMinutes: raw.duration_minutes,
      totalQuestions: raw.total_questions,
      easyCount: raw.easy_count,
      mediumCount: raw.medium_count,
      hardCount: raw.hard_count,
      questions: (raw.questions || []).map((q) => ({
        id: q.id,
        documentId: q.document_id,
        documentTitle: q.document_title,
        question: q.question,
        options: q.options || [],
        explanation: q.explanation || '',
        difficulty: q.difficulty || 'medium',
        referenceSnippet: q.reference_snippet || undefined,
        tags: q.tags || [],
      })),
    };
  },

  async saveMockExamAttempt(payload: {
    subjectId: string | null;
    subjectName: string;
    durationMinutes: number;
    isRetry?: boolean;
    timeSpentSeconds: number;
    questions: MockExamQuestion[];
    userAnswers: Record<string, string>;
  }): Promise<MockExamAttemptSummary> {
    const raw = await apiFetch<{
      id: string;
      subject_id: string | null;
      subject_name: string;
      score: number;
      correct_count: number;
      total_questions: number;
      duration_minutes: number;
      is_retry?: boolean;
      difficulty_breakdown: { easy: number; medium: number; hard: number };
      time_spent_seconds: number;
      created_at: string;
    }>('/ai/mock-exam/attempts', {
      method: 'POST',
      body: JSON.stringify({
        subject_id: payload.subjectId,
        subject_name: payload.subjectName,
        duration_minutes: payload.durationMinutes,
        is_retry: Boolean(payload.isRetry),
        time_spent_seconds: payload.timeSpentSeconds,
        questions: payload.questions.map((q) => ({
          id: q.id,
          document_id: q.documentId,
          document_title: q.documentTitle,
          question: q.question,
          options: q.options,
          explanation: q.explanation,
          difficulty: q.difficulty,
          reference_snippet: q.referenceSnippet || null,
          tags: q.tags || [],
        })),
        user_answers: payload.userAnswers,
      }),
    });
    return {
      id: raw.id,
      subjectId: raw.subject_id,
      subjectName: raw.subject_name,
      score: raw.score,
      correctCount: raw.correct_count,
      totalQuestions: raw.total_questions,
      durationMinutes: raw.duration_minutes,
      isRetry: Boolean(raw.is_retry),
      difficultyBreakdown: {
        easy: raw.difficulty_breakdown?.easy ?? 0,
        medium: raw.difficulty_breakdown?.medium ?? 0,
        hard: raw.difficulty_breakdown?.hard ?? 0,
      },
      timeSpentSeconds: raw.time_spent_seconds,
      createdAt: raw.created_at,
    };
  },

  async listMockExamAttempts(subjectId?: string): Promise<MockExamAttemptSummary[]> {
    const query =
      subjectId && subjectId !== 'all'
        ? `?subject_id=${encodeURIComponent(subjectId)}`
        : '';
    const list = await apiFetch<
      {
        id: string;
        subject_id: string | null;
        subject_name: string;
        score: number;
        correct_count: number;
        total_questions: number;
        duration_minutes: number;
        is_retry?: boolean;
        difficulty_breakdown: { easy: number; medium: number; hard: number };
        time_spent_seconds: number;
        created_at: string;
      }[]
    >(`/ai/mock-exam/attempts${query}`, { method: 'GET' });
    if (!Array.isArray(list)) return [];
    return list.map((raw) => ({
      id: raw.id,
      subjectId: raw.subject_id,
      subjectName: raw.subject_name,
      score: raw.score,
      correctCount: raw.correct_count,
      totalQuestions: raw.total_questions,
      durationMinutes: raw.duration_minutes,
      isRetry: Boolean(raw.is_retry),
      difficultyBreakdown: {
        easy: raw.difficulty_breakdown?.easy ?? 0,
        medium: raw.difficulty_breakdown?.medium ?? 0,
        hard: raw.difficulty_breakdown?.hard ?? 0,
      },
      timeSpentSeconds: raw.time_spent_seconds,
      createdAt: raw.created_at,
    }));
  },

  async getMockExamAttempt(attemptId: string): Promise<MockExamAttemptDetail> {
    const raw = await apiFetch<{
      id: string;
      subject_id: string | null;
      subject_name: string;
      score: number;
      correct_count: number;
      total_questions: number;
      duration_minutes: number;
      is_retry?: boolean;
      difficulty_breakdown: { easy: number; medium: number; hard: number };
      time_spent_seconds: number;
      created_at: string;
      questions: {
        id: string;
        document_id: string;
        document_title: string;
        question: string;
        options: { id: string; text: string; isCorrect: boolean }[];
        explanation: string;
        difficulty: 'easy' | 'medium' | 'hard';
        reference_snippet?: string | null;
        tags?: string[];
      }[];
      user_answers: Record<string, string>;
    }>(`/ai/mock-exam/attempts/${encodeURIComponent(attemptId)}`, {
      method: 'GET',
    });
    return {
      id: raw.id,
      subjectId: raw.subject_id,
      subjectName: raw.subject_name,
      score: raw.score,
      correctCount: raw.correct_count,
      totalQuestions: raw.total_questions,
      durationMinutes: raw.duration_minutes,
      isRetry: Boolean(raw.is_retry),
      difficultyBreakdown: {
        easy: raw.difficulty_breakdown?.easy ?? 0,
        medium: raw.difficulty_breakdown?.medium ?? 0,
        hard: raw.difficulty_breakdown?.hard ?? 0,
      },
      timeSpentSeconds: raw.time_spent_seconds,
      createdAt: raw.created_at,
      questions: (raw.questions || []).map((q) => ({
        id: q.id,
        documentId: q.document_id,
        documentTitle: q.document_title,
        question: q.question,
        options: q.options || [],
        explanation: q.explanation || '',
        difficulty: q.difficulty || 'medium',
        referenceSnippet: q.reference_snippet || undefined,
        tags: q.tags || [],
      })),
      userAnswers: raw.user_answers || {},
    };
  },

  async deleteMockExamAttempt(attemptId: string): Promise<void> {
    await apiFetch<void>(`/ai/mock-exam/attempts/${encodeURIComponent(attemptId)}`, {
      method: 'DELETE',
    });
  },
};

// -------------------------------------------------------------
// Study Space & Daily Streak API Endpoints
// -------------------------------------------------------------
export const studyApi = {
  async getStats(): Promise<StudyStats> {
    return apiFetch<StudyStats>('/api/study/stats', {
      method: 'GET',
    });
  },

  async getCalendar(year?: number, month?: number): Promise<StudyCalendarData> {
    const qs = new URLSearchParams();
    if (year) qs.set('year', String(year));
    if (month) qs.set('month', String(month));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<StudyCalendarData>(`/api/study/calendar${suffix}`, {
      method: 'GET',
    });
  },

  async recordSession(payload: {
    durationSeconds: number;
    activeSeconds?: number;
    interactionCount?: number;
    hasSubstantiveAction?: boolean;
    goal?: string | null;
    completedGoals?: string[];
    documentIds?: string[];
  }): Promise<StudySessionSaveResult> {
    return apiFetch<StudySessionSaveResult>('/api/study/sessions', {
      method: 'POST',
      body: JSON.stringify({
        duration_seconds: Math.max(0, Math.round(payload.durationSeconds)),
        active_seconds:
          payload.activeSeconds !== undefined
            ? Math.max(0, Math.round(payload.activeSeconds))
            : Math.max(0, Math.round(payload.durationSeconds)),
        interaction_count: Math.max(0, Math.round(payload.interactionCount ?? 0)),
        has_substantive_action: Boolean(payload.hasSubstantiveAction),
        goal: payload.goal || null,
        completed_goals: payload.completedGoals || [],
        document_ids: payload.documentIds || [],
      }),
    });
  },
};

// -------------------------------------------------------------
// Notes API Endpoints
// -------------------------------------------------------------
interface BackendNote {
  id: string;
  user_id: string;
  document_id?: string | null;
  document_title?: string | null;
  subject_id?: string | null;
  subject_title?: string | null;
  subject_color?: string | null;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

function normalizeNote(raw: BackendNote): Note {
  return {
    id: raw.id,
    userId: raw.user_id,
    documentId: raw.document_id ?? null,
    documentTitle: raw.document_title ?? null,
    subjectId: raw.subject_id ?? null,
    subjectTitle: raw.subject_title ?? null,
    subjectColor: raw.subject_id || raw.subject_title
      ? getSubjectColor({
          id: raw.subject_id,
          name: raw.subject_title,
          color: raw.subject_color,
        })
      : null,
    title: raw.title ?? '',
    content: raw.content ?? '',
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

export const notesApi = {
  async list(params?: {
    documentId?: string;
    subjectId?: string;
    q?: string;
  }): Promise<Note[]> {
    const qs = new URLSearchParams();
    if (params?.documentId) qs.set('document_id', params.documentId);
    if (params?.subjectId && params.subjectId !== 'all') {
      qs.set('subject_id', params.subjectId);
    }
    if (params?.q && params.q.trim()) qs.set('q', params.q.trim());
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const list = await apiFetch<BackendNote[]>(`/api/notes${suffix}`, {
      method: 'GET',
    });
    return Array.isArray(list) ? list.map(normalizeNote) : [];
  },

  async create(payload: CreateNoteDTO): Promise<Note> {
    const raw = await apiFetch<BackendNote>('/api/notes', {
      method: 'POST',
      body: JSON.stringify({
        title: payload.title ?? null,
        content: payload.content ?? '',
        document_id: payload.documentId ?? null,
        upsert_by_document: Boolean(payload.upsertByDocument),
        subject_id: payload.subjectId ?? null,
      }),
    });
    return normalizeNote(raw);
  },

  async update(noteId: string, payload: UpdateNoteDTO): Promise<Note> {
    const body: Record<string, string | null> = {};
    if (payload.title !== undefined) body.title = payload.title;
    if (payload.content !== undefined) body.content = payload.content;
    const raw = await apiFetch<BackendNote>(`/api/notes/${noteId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    return normalizeNote(raw);
  },

  async delete(noteId: string): Promise<void> {
    await apiFetch<void>(`/api/notes/${noteId}`, {
      method: 'DELETE',
    });
  },
};
