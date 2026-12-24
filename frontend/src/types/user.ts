/**
 * User & Preferences Interfaces khớp 100% với FastAPI schemas
 */
export interface UserPreferences {
  ai_language: 'vi' | 'en';
  summary_detail: 'concise' | 'standard' | 'detailed';
  default_quiz_count: 5 | 10 | 15 | 20;
  default_share_permission?: 'viewer' | 'learner';
  allow_username_search?: boolean;
}

export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  avatar_url?: string | null;
  avatar_color?: string;
  preferences?: UserPreferences;
  created_at: string;
  avatarUrl?: string;
}

export interface UserSearchItem {
  id: string;
  name: string;
  username: string;
  avatar_url?: string | null;
  avatar_color?: string;
}

export interface AdminStats {
  total_users: number;
  active_users: number;
  locked_users: number;
  admin_users: number;
  total_subjects: number;
  total_documents: number;
}

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  is_root_admin?: boolean;
  avatar_url?: string | null;
  avatar_color?: string;
  created_at: string;
  subject_count: number;
  document_count: number;
}

export interface AdminDocumentItem {
  id: string;
  title: string;
  original_name: string;
  file_type: string;
  file_size: number;
  page_count?: number | null;
  ai_status: string;
  created_at: string;
  owner_id: string;
  owner_name: string;
  owner_email: string;
  subject_id: string;
  subject_title: string;
}

export interface UserStats {
  total_subjects: number;
  total_documents: number;
  total_quizzes: number;
  total_flashcards: number;
  total_mock_exams?: number;
}

export interface UpdateUserDTO {
  name?: string;
  username?: string;
  avatar_url?: string | null;
  avatar_color?: string;
  preferences?: UserPreferences;
}

export interface ChangePasswordDTO {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

export interface AuthToken {
  access_token: string;
  token_type: string;
}
