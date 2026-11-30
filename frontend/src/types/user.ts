/**
 * User & Preferences Interfaces khớp 100% với FastAPI schemas
 */
export interface UserPreferences {
  ai_language: 'vi' | 'en';
  summary_detail: 'concise' | 'standard' | 'detailed';
  default_quiz_count: 5 | 10 | 15 | 20;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar_url?: string | null;
  avatar_color?: string;
  preferences?: UserPreferences;
  created_at: string;
  avatarUrl?: string;
  role?: string;
}

export interface UserStats {
  total_subjects: number;
  total_documents: number;
  total_quizzes: number;
  total_flashcards: number;
}

export interface UpdateUserDTO {
  name?: string;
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
