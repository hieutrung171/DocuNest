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
import { useLanguage } from '@/contexts/LanguageContext';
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
  const { t } = useLanguage();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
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
      setToast({ type: 'success', message: 'Đã xuất tệp sao lưu toàn bộ dữ liệu học tập.' });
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
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="dms-app-layout">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        subjects={subjects}
      />

      <div className="dms-workspace">
        <Header
          pageTitle={t('nav.settings')}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        {/* Floating Toast */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div
              className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border text-xs font-medium shadow-md bg-surface ${
                toast.type === 'success'
                  ? 'border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'border-rose-500/30 text-rose-600 dark:text-rose-400'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 size={15} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle size={15} className="shrink-0 text-rose-500" />
              )}
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="ml-2 text-text-muted hover:text-text-primary cursor-pointer"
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
              <div className="flex items-start justify-between gap-4 border-b border-border-subtle pb-5">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-text-primary">
                    {t('settings.pageTitle')}
                  </h1>
                  <p className="text-xs text-text-muted mt-1">
                    {t('settings.pageSubtitle')}
                  </p>
                </div>
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-default bg-surface text-xs font-medium text-text-primary hover:bg-surface-hover transition-colors shrink-0"
                >
                  <UserIcon size={14} />
                  <span>{t('settings.profileLink')}</span>
                </Link>
              </div>

              {/* Quick anchor tabs */}
              <nav className="flex flex-wrap items-center gap-2">
                <a
                  href="#security"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-text-primary bg-surface border border-border-default hover:bg-surface-hover transition-colors"
                >
                  <Shield size={13} className="text-text-muted" />
                  <span>{t('settings.tabSecurity')}</span>
                </a>
                <a
                  href="#preferences"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-text-primary bg-surface border border-border-default hover:bg-surface-hover transition-colors"
                >
                  <Sparkles size={13} className="text-text-muted" />
                  <span>{t('settings.tabPreferences')}</span>
                </a>
                <a
                  href="#danger-zone"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-rose-600 dark:text-rose-400 bg-surface border border-rose-500/30 hover:bg-rose-500/10 transition-colors"
                >
                  <AlertTriangle size={13} />
                  <span>{t('settings.tabDanger')}</span>
                </a>
              </nav>

              {/* =================================================================
                  SECTION 1: BẢO MẬT & MẬT KHẨU
                 ================================================================= */}
              <section
                id="security"
                className="bg-surface border border-border-default rounded-xl divide-y divide-border-subtle scroll-mt-6"
              >
                <div className="p-6 pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Shield size={16} className="text-primary" />
                      <h2 className="text-sm font-semibold text-text-primary">
                        {t('settings.tabSecurity')}
                      </h2>
                    </div>
                    <Link
                      href="/forgot-password"
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      {t('auth.forgotPassword')}
                    </Link>
                  </div>
                  <p className="text-xs text-text-muted mt-1">
                    {t('settings.securityDesc')}
                  </p>
                </div>

                <form onSubmit={handleChangePassword}>
                  <div className="p-6 space-y-4">
                    {passwordError && (
                      <div className="p-3 rounded-md bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                        <AlertCircle size={14} className="shrink-0" />
                        <span>{passwordError}</span>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-text-secondary mb-1.5">
                        {t('settings.currentPassword')}
                      </label>
                      <div className="relative">
                        <input
                          type={showCurrentPw ? 'text' : 'password'}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder={t('settings.currentPasswordPlaceholder')}
                          className="h-10 w-full pl-3 pr-10 text-sm text-text-primary bg-canvas border border-border-default rounded-md placeholder:text-text-muted focus:bg-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPw(!showCurrentPw)}
                          tabIndex={-1}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
                        >
                          {showCurrentPw ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-text-secondary mb-1.5">
                          {t('settings.newPassword')}
                        </label>
                        <div className="relative">
                          <input
                            type={showNewPw ? 'text' : 'password'}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder={t('auth.passwordPlaceholder')}
                            className="h-10 w-full pl-3 pr-10 text-sm text-text-primary bg-canvas border border-border-default rounded-md placeholder:text-text-muted focus:bg-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPw(!showNewPw)}
                            tabIndex={-1}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
                          >
                            {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-text-secondary mb-1.5">
                          {t('settings.confirmNewPassword')}
                        </label>
                        <input
                          type={showNewPw ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder={t('auth.confirmPasswordPlaceholder')}
                          className="h-10 w-full px-3 text-sm text-text-primary bg-canvas border border-border-default rounded-md placeholder:text-text-muted focus:bg-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-3.5 bg-canvas/60 border-t border-border-subtle flex items-center justify-end rounded-b-xl">
                    <button
                      type="submit"
                      disabled={
                        isChangingPassword ||
                        !currentPassword ||
                        !newPassword ||
                        !confirmPassword
                      }
                      className="btn btn-primary h-9 px-4 text-xs font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isChangingPassword && (
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      )}
                      <span>{isChangingPassword ? t('settings.changingPassword') : t('settings.changePasswordBtn')}</span>
                    </button>
                  </div>
                </form>
              </section>

              {/* =================================================================
                  SECTION 2: TÙY CHỌN HỌC TẬP & AI (PREFERENCES)
                 ================================================================= */}
              <section
                id="preferences"
                className="bg-surface border border-border-default rounded-xl divide-y divide-border-subtle scroll-mt-6"
              >
                <div className="p-6 pb-4">
                  <div className="flex items-center gap-2">
                    <Sparkles size={16} className="text-primary" />
                    <h2 className="text-sm font-semibold text-text-primary">
                      {t('settings.tabPreferences')}
                    </h2>
                  </div>
                  <p className="text-xs text-text-muted mt-1">
                    {t('settings.prefsDesc')}
                  </p>
                </div>

                <form onSubmit={handleSavePreferences}>
                  <div className="p-6 space-y-6">
                    {/* AI Language */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-text-primary">
                          {t('settings.aiLangLabel')}
                        </label>
                        <p className="text-[11px] text-text-muted mt-0.5">
                          {t('settings.aiLangDesc')}
                        </p>
                      </div>
                      <div className="inline-flex rounded-lg border border-border-default p-0.5 bg-canvas self-start">
                        <button
                          type="button"
                          onClick={() => setPrefs((p) => ({ ...p, ai_language: 'vi' }))}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                            prefs.ai_language === 'vi'
                              ? 'bg-surface text-text-primary shadow-2xs border border-border-subtle'
                              : 'text-text-muted hover:text-text-primary'
                          }`}
                        >
                          {t('settings.langVi')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrefs((p) => ({ ...p, ai_language: 'en' }))}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                            prefs.ai_language === 'en'
                              ? 'bg-surface text-text-primary shadow-2xs border border-border-subtle'
                              : 'text-text-muted hover:text-text-primary'
                          }`}
                        >
                          {t('settings.langEn')}
                        </button>
                      </div>
                    </div>

                    {/* Summary Detail Level */}
                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-text-primary">
                          {t('settings.summaryDetailLabel')}
                        </label>
                        <p className="text-[11px] text-text-muted mt-0.5">
                          {t('settings.summaryDetailDesc')}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {SUMMARY_DETAIL_OPTIONS.map((opt) => {
                          const active = prefs.summary_detail === opt.value;
                          const labelKey =
                            opt.value === 'concise'
                              ? 'settings.detailConcise'
                              : opt.value === 'detailed'
                              ? 'settings.detailDetailed'
                              : 'settings.detailStandard';
                          const descKey = `${labelKey}Desc`;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                setPrefs((p) => ({ ...p, summary_detail: opt.value }))
                              }
                              className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                                active
                                  ? 'border-primary bg-primary-subtle/50 ring-1 ring-primary'
                                  : 'border-border-default bg-canvas hover:bg-surface-hover'
                              }`}
                            >
                              <div className="text-xs font-semibold text-text-primary">
                                {t(labelKey)}
                              </div>
                              <p className="text-[11px] text-text-muted mt-1 leading-relaxed">
                                {t(descKey)}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Default Quiz Count */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-text-primary">
                          {t('settings.defaultQuizLabel')}
                        </label>
                        <p className="text-[11px] text-text-muted mt-0.5">
                          {t('settings.defaultQuizDesc')}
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
                              className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                                active
                                  ? 'border-primary bg-primary text-white'
                                  : 'border-border-default bg-canvas text-text-secondary hover:text-text-primary'
                              }`}
                            >
                              {count} {t('common.questions')}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-3.5 bg-canvas/60 border-t border-border-subtle flex items-center justify-end rounded-b-xl">
                    <button
                      type="submit"
                      disabled={isSavingPrefs || !prefsChanged}
                      className="btn btn-primary h-9 px-4 text-xs font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isSavingPrefs && (
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      )}
                      <span>{isSavingPrefs ? t('common.saving') : t('settings.savePrefsBtn')}</span>
                    </button>
                  </div>
                </form>
              </section>

              {/* =================================================================
                  SECTION 3: QUẢN LÝ DỮ LIỆU & VÙNG NGUY HIỂM
                 ================================================================= */}
              <section
                id="danger-zone"
                className="bg-surface border border-border-default rounded-xl divide-y divide-border-subtle scroll-mt-6"
              >
                <div className="p-6 pb-4">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={16} className="text-rose-500" />
                    <h2 className="text-sm font-semibold text-text-primary">
                      {t('settings.dangerTitle')}
                    </h2>
                  </div>
                  <p className="text-xs text-text-muted mt-1">
                    {t('settings.dangerDesc')}
                  </p>
                </div>

                {/* Export Data */}
                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xs font-semibold text-text-primary">
                      {t('settings.exportTitle')}
                    </h3>
                    <p className="text-[11px] text-text-muted mt-0.5">
                      {t('settings.exportDesc')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportData}
                    disabled={isExporting}
                    className="btn btn-secondary h-9 px-3.5 text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {isExporting ? (
                      <div className="w-3.5 h-3.5 border-2 border-text-muted border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Download size={14} />
                    )}
                    <span>{isExporting ? t('settings.exporting') : t('settings.exportBtn')}</span>
                  </button>
                </div>

                {/* Delete Account */}
                <div className="p-6 bg-rose-500/[0.04] flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-b-xl">
                  <div>
                    <h3 className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      {t('settings.deleteAccountTitle')}
                    </h3>
                    <p className="text-[11px] text-text-secondary mt-0.5">
                      {t('settings.deleteAccountDesc')}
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
                    className="h-9 px-3.5 rounded-lg border border-rose-500/40 bg-surface hover:bg-rose-600 hover:text-white hover:border-rose-600 text-xs font-medium text-rose-600 dark:text-rose-400 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 size={14} />
                    <span>{t('settings.deleteAccountBtn')}</span>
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
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !isDeletingAccount && setIsDeleteModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-surface border border-border-default rounded-xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                <AlertTriangle size={16} />
                <h3 className="text-sm font-semibold">Xác nhận xóa tài khoản</h3>
              </div>
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => setIsDeleteModalOpen(false)}
                className="text-text-muted hover:text-text-primary cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleDeleteAccount}>
              <div className="p-5 space-y-4">
                <p className="text-xs text-text-secondary leading-relaxed">
                  Tất cả dữ liệu của tài khoản{' '}
                  <strong className="font-semibold text-text-primary">{user.email}</strong>{' '}
                  (bao gồm toàn bộ môn học, tài liệu, bản tóm tắt, Quiz và lịch sử hỏi đáp) sẽ bị xóa vĩnh viễn và không thể khôi phục.
                </p>

                {deleteError && (
                  <div className="p-3 rounded-md bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400">
                    {deleteError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1.5">
                    Nhập lại email của bạn để xác nhận
                  </label>
                  <input
                    type="email"
                    value={deleteEmailConfirm}
                    onChange={(e) => setDeleteEmailConfirm(e.target.value)}
                    placeholder={user.email}
                    className="h-10 w-full px-3 text-sm text-text-primary bg-canvas border border-border-default rounded-md placeholder:text-text-muted focus:bg-surface focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1.5">
                    Nhập mật khẩu hiện tại
                  </label>
                  <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-10 w-full px-3 text-sm text-text-primary bg-canvas border border-border-default rounded-md placeholder:text-text-muted focus:bg-surface focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 bg-canvas border-t border-border-subtle flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeletingAccount}
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="btn btn-secondary h-9 px-3.5 text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isDeletingAccount || !deleteEmailConfirm || !deletePassword}
                  className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
