'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Shield,
  Sparkles,
  AlertTriangle,
  Download,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  X,
  User as UserIcon,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useAuth } from '@/context/AuthContext';
import { subjectsApi, usersApi } from '@/lib/api';
import type { Subject, UserPreferences } from '@/types';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

const DEFAULT_PREFS: UserPreferences = {
  ai_language: 'vi',
  summary_detail: 'standard',
  default_quiz_count: 10,
};

const SUMMARY_DETAIL_OPTIONS: Array<{
  value: UserPreferences['summary_detail'];
  label: string;
  desc: string;
}> = [
  {
    value: 'concise',
    label: 'Ngắn gọn',
    desc: 'Chỉ giữ các ý cốt lõi và gạch đầu dòng trọng tâm.',
  },
  {
    value: 'standard',
    label: 'Tiêu chuẩn',
    desc: 'Cân bằng giữa tổng quan chương và giải thích khái niệm.',
  },
  {
    value: 'detailed',
    label: 'Chuyên sâu',
    desc: 'Phân tích kỹ công thức, ví dụ và liên kết kiến thức.',
  },
];

const QUIZ_COUNT_OPTIONS: Array<UserPreferences['default_quiz_count']> = [5, 10, 15, 20];

export default function SettingsPage() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading, updateUserState, logout } = useAuth();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Section 1: Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Section 2: Preferences state
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFS);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  // Section 3: Data & Danger Zone state
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteEmailConfirm, setDeleteEmailConfirm] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Redirect unauthenticated users
  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace('/login');
    }
  }, [isAuthLoading, user, router]);

  // Sync preferences from user
  useEffect(() => {
    if (user?.preferences) {
      setPrefs({
        ai_language: user.preferences.ai_language || 'vi',
        summary_detail: user.preferences.summary_detail || 'standard',
        default_quiz_count: user.preferences.default_quiz_count || 10,
      });
    }
  }, [user]);

  // Fetch subjects for sidebar
  useEffect(() => {
    if (!user) return;
    subjectsApi.getAll().then(setSubjects).catch(() => {});
  }, [user]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // 1. Handle Change Password
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Vui lòng điền đầy đủ các trường mật khẩu.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('Mật khẩu mới phải có tối thiểu 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Mật khẩu xác nhận không khớp với mật khẩu mới.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('Mật khẩu mới phải khác mật khẩu hiện tại.');
      return;
    }

    try {
      setIsChangingPassword(true);
      await usersApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setToast({ type: 'success', message: 'Đổi mật khẩu thành công.' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Đổi mật khẩu thất bại.';
      setPasswordError(msg);
    } finally {
      setIsChangingPassword(false);
    }
  };

  // 2. Handle Save Preferences
  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSavingPrefs(true);
      const updatedUser = await usersApi.updateMe({ preferences: prefs });
      updateUserState(updatedUser);
      setToast({ type: 'success', message: 'Đã lưu tùy chọn học tập & AI.' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể lưu tùy chọn.';
      setToast({ type: 'error', message: msg });
    } finally {
      setIsSavingPrefs(false);
    }
  };

  // 3. Handle Export Data (JSON)
  const handleExportData = async () => {
    try {
      setIsExporting(true);
      const data = await usersApi.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `docunest-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setToast({ type: 'success', message: 'Đã xuất tệp sao lưu dữ liệu học tập.' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể xuất dữ liệu.';
      setToast({ type: 'error', message: msg });
    } finally {
      setIsExporting(false);
    }
  };

  // 4. Handle Delete Account
  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);

    if (!user) return;
    if (deleteEmailConfirm.trim().toLowerCase() !== user.email.toLowerCase()) {
      setDeleteError('Địa chỉ email xác nhận không khớp với tài khoản hiện tại.');
      return;
    }
    if (!deletePassword) {
      setDeleteError('Vui lòng nhập mật khẩu để xác nhận xóa tài khoản.');
      return;
    }

    try {
      setIsDeletingAccount(true);
      await usersApi.deleteAccount(deletePassword);
      setIsDeleteModalOpen(false);
      logout();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể xóa tài khoản.';
      setDeleteError(msg);
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const prefsChanged =
    user &&
    (prefs.ai_language !== (user.preferences?.ai_language || 'vi') ||
      prefs.summary_detail !== (user.preferences?.summary_detail || 'standard') ||
      prefs.default_quiz_count !== (user.preferences?.default_quiz_count || 10));

  if (isAuthLoading || !user) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-[#0D9488] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="dms-app-layout">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        subjects={subjects}
      />

      <div className="dms-workspace">
        <Header
          pageTitle="Cài đặt"
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        {/* Floating Toast */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div
              className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border text-xs font-medium shadow-md bg-white ${
                toast.type === 'success'
                  ? 'border-emerald-200 text-emerald-700'
                  : 'border-red-200 text-red-600'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle size={15} className="shrink-0 text-red-500" />
              )}
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="ml-2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        )}

        <div className="dms-content-wrapper">
          <main className="dms-main-view">
            <div className="max-w-3xl mx-auto w-full py-2 space-y-6 pb-16 shrink-0">
              {/* Page Heading */}
              <div className="flex items-start justify-between gap-4 border-b border-neutral-200/80 pb-5">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-neutral-900">
                    Cài đặt tài khoản
                  </h1>
                  <p className="text-xs text-neutral-500 mt-1">
                    Quản lý bảo mật mật khẩu, tùy chọn trợ lý AI và dữ liệu cá nhân.
                  </p>
                </div>
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-200 bg-white text-xs font-medium text-neutral-700 hover:bg-neutral-50 hover:border-neutral-300 transition-colors shrink-0"
                >
                  <UserIcon size={14} />
                  <span>Hồ sơ cá nhân</span>
                </Link>
              </div>

              {/* Quick anchor tabs */}
              <nav className="flex flex-wrap items-center gap-2">
                <a
                  href="#security"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-neutral-700 bg-white border border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50 transition-colors"
                >
                  <Shield size={13} className="text-neutral-500" />
                  <span>Bảo mật & Mật khẩu</span>
                </a>
                <a
                  href="#preferences"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-neutral-700 bg-white border border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50 transition-colors"
                >
                  <Sparkles size={13} className="text-neutral-500" />
                  <span>Tùy chọn học tập & AI</span>
                </a>
                <a
                  href="#danger-zone"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-red-600 bg-white border border-red-200/80 hover:bg-red-50/60 transition-colors"
                >
                  <AlertTriangle size={13} />
                  <span>Dữ liệu & Vùng nguy hiểm</span>
                </a>
              </nav>

            {/* =================================================================
                SECTION 1: BẢO MẬT & MẬT KHẨU
               ================================================================= */}
            <section
              id="security"
              className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200/80 scroll-mt-6"
            >
              <div className="p-6 pb-4">
                <div className="flex items-center gap-2">
                  <Shield size={16} className="text-[#0D9488]" />
                  <h2 className="text-sm font-semibold text-neutral-900">
                    Bảo mật & Mật khẩu
                  </h2>
                </div>
                <p className="text-xs text-neutral-500 mt-1">
                  Cập nhật mật khẩu định kỳ để giữ an toàn cho tài liệu học tập của bạn.
                </p>
              </div>

              <form onSubmit={handleChangePassword}>
                <div className="p-6 space-y-4">
                  {passwordError && (
                    <div className="p-3 rounded-md bg-red-50 border border-red-200/80 text-xs text-red-600 flex items-center gap-2">
                      <AlertCircle size={14} className="shrink-0" />
                      <span>{passwordError}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                      Mật khẩu hiện tại
                    </label>
                    <div className="relative">
                      <input
                        type={showCurrentPw ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Nhập mật khẩu hiện tại"
                        className="h-10 w-full pl-3 pr-10 text-sm text-neutral-900 bg-white border border-neutral-200 rounded-md placeholder:text-neutral-400 focus:outline-none focus:border-[#0D9488] focus:ring-1 focus:ring-[#0D9488] transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw(!showCurrentPw)}
                        tabIndex={-1}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                      >
                        {showCurrentPw ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                        Mật khẩu mới
                      </label>
                      <div className="relative">
                        <input
                          type={showNewPw ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Tối thiểu 6 ký tự"
                          className="h-10 w-full pl-3 pr-10 text-sm text-neutral-900 bg-white border border-neutral-200 rounded-md placeholder:text-neutral-400 focus:outline-none focus:border-[#0D9488] focus:ring-1 focus:ring-[#0D9488] transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPw(!showNewPw)}
                          tabIndex={-1}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                        >
                          {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                        Xác nhận mật khẩu mới
                      </label>
                      <input
                        type={showNewPw ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Nhập lại mật khẩu mới"
                        className="h-10 w-full px-3 text-sm text-neutral-900 bg-white border border-neutral-200 rounded-md placeholder:text-neutral-400 focus:outline-none focus:border-[#0D9488] focus:ring-1 focus:ring-[#0D9488] transition-colors"
                      />
                    </div>
                  </div>
                </div>

                <div className="px-6 py-3.5 bg-neutral-50/60 border-t border-neutral-200/80 flex items-center justify-end rounded-b-lg">
                  <button
                    type="submit"
                    disabled={
                      isChangingPassword ||
                      !currentPassword ||
                      !newPassword ||
                      !confirmPassword
                    }
                    className="h-9 px-4 rounded-md bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-medium transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isChangingPassword && (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    )}
                    <span>{isChangingPassword ? 'Đang cập nhật...' : 'Đổi mật khẩu'}</span>
                  </button>
                </div>
              </form>
            </section>

            {/* =================================================================
                SECTION 2: TÙY CHỌN HỌC TẬP & AI (PREFERENCES)
               ================================================================= */}
            <section
              id="preferences"
              className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200/80 scroll-mt-6"
            >
              <div className="p-6 pb-4">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-[#0D9488]" />
                  <h2 className="text-sm font-semibold text-neutral-900">
                    Tùy chọn học tập & AI
                  </h2>
                </div>
                <p className="text-xs text-neutral-500 mt-1">
                  Cá nhân hóa cách trợ lý AI tóm tắt tài liệu, tạo câu hỏi trắc nghiệm và phản hồi.
                </p>
              </div>

              <form onSubmit={handleSavePreferences}>
                <div className="p-6 space-y-6">
                  {/* AI Language */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-800">
                        Ngôn ngữ phản hồi mặc định của AI
                      </label>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        Áp dụng cho tóm tắt tài liệu, tạo quiz và hỏi đáp RAG.
                      </p>
                    </div>
                    <div className="inline-flex rounded-md border border-neutral-200 p-0.5 bg-neutral-50 self-start">
                      <button
                        type="button"
                        onClick={() => setPrefs((p) => ({ ...p, ai_language: 'vi' }))}
                        className={`px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                          prefs.ai_language === 'vi'
                            ? 'bg-white text-neutral-900 shadow-2xs border border-neutral-200/70'
                            : 'text-neutral-500 hover:text-neutral-800'
                        }`}
                      >
                        Tiếng Việt
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrefs((p) => ({ ...p, ai_language: 'en' }))}
                        className={`px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                          prefs.ai_language === 'en'
                            ? 'bg-white text-neutral-900 shadow-2xs border border-neutral-200/70'
                            : 'text-neutral-500 hover:text-neutral-800'
                        }`}
                      >
                        Tiếng Anh
                      </button>
                    </div>
                  </div>

                  {/* Summary Detail Level */}
                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-800">
                        Mức độ chi tiết khi tóm tắt tài liệu
                      </label>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        Chọn độ sâu kiến thức bạn muốn khi AI phân tích bài giảng.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {SUMMARY_DETAIL_OPTIONS.map((opt) => {
                        const active = prefs.summary_detail === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setPrefs((p) => ({ ...p, summary_detail: opt.value }))
                            }
                            className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                              active
                                ? 'border-[#0D9488] bg-[#0D9488]/[0.04] ring-1 ring-[#0D9488]'
                                : 'border-neutral-200 bg-white hover:border-neutral-300'
                            }`}
                          >
                            <div className="text-xs font-semibold text-neutral-900">
                              {opt.label}
                            </div>
                            <p className="text-[11px] text-neutral-500 mt-1 leading-relaxed">
                              {opt.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Default Quiz Count */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-800">
                        Số lượng câu hỏi mặc định khi tạo Quiz
                      </label>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        Số câu trắc nghiệm gợi ý cho mỗi lần tạo đề ôn tập.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {QUIZ_COUNT_OPTIONS.map((count) => {
                        const active = prefs.default_quiz_count === count;
                        return (
                          <button
                            key={count}
                            type="button"
                            onClick={() =>
                              setPrefs((p) => ({ ...p, default_quiz_count: count }))
                            }
                            className={`h-8 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? 'border-[#0D9488] bg-[#0D9488] text-white'
                                : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                            }`}
                          >
                            {count} câu
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="px-6 py-3.5 bg-neutral-50/60 border-t border-neutral-200/80 flex items-center justify-end rounded-b-lg">
                  <button
                    type="submit"
                    disabled={isSavingPrefs || !prefsChanged}
                    className="h-9 px-4 rounded-md bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-medium transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isSavingPrefs && (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    )}
                    <span>{isSavingPrefs ? 'Đang lưu...' : 'Lưu tùy chọn'}</span>
                  </button>
                </div>
              </form>
            </section>

            {/* =================================================================
                SECTION 3: QUẢN LÝ DỮ LIỆU & VÙNG NGUY HIỂM
               ================================================================= */}
            <section
              id="danger-zone"
              className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200/80 scroll-mt-6"
            >
              <div className="p-6 pb-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={16} className="text-red-500" />
                  <h2 className="text-sm font-semibold text-neutral-900">
                    Quản lý dữ liệu & Vùng nguy hiểm
                  </h2>
                </div>
                <p className="text-xs text-neutral-500 mt-1">
                  Sao lưu toàn bộ dữ liệu học tập của bạn hoặc xóa tài khoản vĩnh viễn.
                </p>
              </div>

              {/* Export Data */}
              <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-xs font-semibold text-neutral-900">
                    Xuất dữ liệu học tập (JSON)
                  </h3>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    Tải xuống bản sao hồ sơ, tùy chọn AI và toàn bộ danh sách môn học của bạn.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportData}
                  disabled={isExporting}
                  className="h-9 px-3.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 hover:border-neutral-300 text-xs font-medium text-neutral-700 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {isExporting ? (
                    <div className="w-3.5 h-3.5 border-2 border-neutral-400 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}
                  <span>{isExporting ? 'Đang xuất...' : 'Xuất dữ liệu'}</span>
                </button>
              </div>

              {/* Delete Account */}
              <div className="p-6 bg-red-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-b-lg">
                <div>
                  <h3 className="text-xs font-semibold text-red-700">Xóa tài khoản</h3>
                  <p className="text-[11px] text-neutral-600 mt-0.5">
                    Xóa vĩnh viễn tài khoản và toàn bộ môn học liên quan khỏi hệ thống. Hành động này không thể hoàn tác.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteEmailConfirm('');
                    setDeletePassword('');
                    setDeleteError(null);
                    setIsDeleteModalOpen(true);
                  }}
                  className="h-9 px-3.5 rounded-md border border-red-200 bg-white hover:bg-red-600 hover:text-white hover:border-red-600 text-xs font-medium text-red-600 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 size={14} />
                  <span>Xóa tài khoản</span>
                </button>
              </div>
            </section>
            </div>
          </main>
        </div>
      </div>

      {/* Delete Account Confirmation Modal */}
      {isDeleteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => !isDeletingAccount && setIsDeleteModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-neutral-200 rounded-lg shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-600">
                <AlertTriangle size={16} />
                <h3 className="text-sm font-semibold">Xác nhận xóa tài khoản</h3>
              </div>
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => setIsDeleteModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleDeleteAccount}>
              <div className="p-5 space-y-4">
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Tất cả dữ liệu của tài khoản{' '}
                  <strong className="font-semibold text-neutral-900">{user.email}</strong>{' '}
                  (bao gồm toàn bộ môn học) sẽ bị xóa vĩnh viễn và không thể khôi phục.
                </p>

                {deleteError && (
                  <div className="p-3 rounded-md bg-red-50 border border-red-200/80 text-xs text-red-600">
                    {deleteError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Nhập lại email của bạn để xác nhận
                  </label>
                  <input
                    type="email"
                    value={deleteEmailConfirm}
                    onChange={(e) => setDeleteEmailConfirm(e.target.value)}
                    placeholder={user.email}
                    className="h-10 w-full px-3 text-sm text-neutral-900 bg-white border border-neutral-200 rounded-md placeholder:text-neutral-400 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Nhập mật khẩu hiện tại
                  </label>
                  <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-10 w-full px-3 text-sm text-neutral-900 bg-white border border-neutral-200 rounded-md placeholder:text-neutral-400 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 bg-neutral-50 border-t border-neutral-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeletingAccount}
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="h-9 px-3.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 cursor-pointer disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isDeletingAccount || !deleteEmailConfirm || !deletePassword}
                  className="h-9 px-4 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isDeletingAccount && (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  )}
                  <span>{isDeletingAccount ? 'Đang xóa...' : 'Xóa vĩnh viễn'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
