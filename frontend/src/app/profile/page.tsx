'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  FileText,
  HelpCircle,
  CheckCircle2,
  Calendar,
  Settings,
  Check,
  AlertCircle,
  X,
  Upload,
  Trash2,
  Copy,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { resolveMediaUrl, subjectsApi, usersApi } from '@/lib/api';
import type { Subject, UserStats } from '@/types';

const AVATAR_COLORS = [
  '#0D9488', // Teal
  '#2563EB', // Blue
  '#4F46E5', // Indigo
  '#7C3AED', // Violet
  '#059669', // Emerald
  '#D97706', // Amber
  '#E11D48', // Rose
  '#334155', // Slate
];

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5MB
const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading, updateUserState } = useAuth();
  const { lang, t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  // Form states
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [copiedUsername, setCopiedUsername] = useState(false);
  const [avatarColor, setAvatarColor] = useState('#0D9488');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Redirect unauthenticated users
  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace('/login');
    }
  }, [isAuthLoading, user, router]);

  // Populate form from real user data
  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setUsername(user.username || '');
      setUsernameError(null);
      setAvatarColor(user.avatar_color || '#0D9488');
    }
  }, [user]);

  // Fetch real subjects & stats from backend
  useEffect(() => {
    if (!user) return;
    let isMounted = true;

    subjectsApi
      .getAll()
      .then((data) => {
        if (isMounted) setSubjects(data);
      })
      .catch(() => {});

    usersApi
      .getStats()
      .then((data) => {
        if (isMounted) setStats(data);
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setIsLoadingStats(false);
      });

    return () => {
      isMounted = false;
    };
  }, [user]);

  // Auto dismiss toast
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleCopyUsername = async () => {
    const target = (username.trim().toLowerCase() || user?.username || '').replace(/^@+/, '');
    if (!target) return;
    try {
      await navigator.clipboard.writeText(`@${target}`);
      setCopiedUsername(true);
      setToast({
        type: 'success',
        message: t('share.usernameCopiedToast', { username: target }),
      });
      window.setTimeout(() => setCopiedUsername(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setToast({ type: 'error', message: t('profile.errAvatarType') });
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setToast({ type: 'error', message: t('profile.errAvatarSize') });
      return;
    }

    try {
      setIsUploadingAvatar(true);
      const updatedUser = await usersApi.uploadAvatar(file);
      updateUserState(updatedUser);
      setToast({ type: 'success', message: t('profile.avatarUpdated') });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('common.errorGeneric');
      setToast({ type: 'error', message: msg });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    try {
      setIsRemovingAvatar(true);
      const updatedUser = await usersApi.updateMe({ avatar_url: null });
      updateUserState(updatedUser);
      setToast({ type: 'success', message: t('profile.avatarRemoved') });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('common.errorGeneric');
      setToast({ type: 'error', message: msg });
    } finally {
      setIsRemovingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setUsernameError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setToast({ type: 'error', message: t('profile.errEmptyName') });
      return;
    }

    const normalizedUsername = username.trim().replace(/^@+/, '').toLowerCase();
    const isUsernameChanged = normalizedUsername !== user.username;

    if (isUsernameChanged && !USERNAME_REGEX.test(normalizedUsername)) {
      setUsernameError(t('profile.usernameInvalid'));
      return;
    }

    try {
      setIsSaving(true);
      const payload: {
        name: string;
        avatar_color: string;
        username?: string;
      } = {
        name: trimmedName,
        avatar_color: avatarColor,
      };
      if (isUsernameChanged) {
        payload.username = normalizedUsername;
      }

      const updatedUser = await usersApi.updateMe(payload);
      updateUserState(updatedUser);
      setUsername(updatedUser.username);
      setToast({ type: 'success', message: t('profile.saveSuccess') });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('common.errorGeneric');
      if (msg.toLowerCase().includes('username')) {
        setUsernameError(msg);
      }
      setToast({ type: 'error', message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const formatJoinDate = (isoString?: string) => {
    if (!isoString) return '—';
    try {
      return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'vi-VN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }).format(new Date(isoString));
    } catch {
      return isoString;
    }
  };

  const normalizedInputUsername = username.trim().replace(/^@+/, '').toLowerCase();
  const hasChanges = Boolean(
    user &&
      (name.trim() !== user.name ||
        normalizedInputUsername !== user.username ||
        avatarColor !== (user.avatar_color || '#0D9488'))
  );

  if (isAuthLoading || !user) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const resolvedAvatar = resolveMediaUrl(user.avatar_url);

  return (
    <div className="dms-app-layout">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        subjects={subjects}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      <div className="dms-workspace">
        <Header
          pageTitle={t('nav.profile')}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        {/* Floating Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div
              className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border text-xs font-medium shadow-md bg-surface ${
                toast.type === 'success'
                  ? 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'border-red-300 dark:border-red-800 text-red-600 dark:text-red-400'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 size={15} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle size={15} className="shrink-0 text-red-500" />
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
            <div className="max-w-3xl mx-auto w-full py-2 space-y-6 pb-12 shrink-0">
              {/* Page Heading */}
              <div className="flex items-start justify-between gap-4 border-b border-border-subtle pb-5">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-text-primary">
                    {t('profile.pageTitle')}
                  </h1>
                  <p className="text-xs text-text-secondary mt-1">
                    {t('profile.pageSubtitle')}
                  </p>
                </div>
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-default bg-surface text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors shrink-0"
                >
                  <Settings size={14} />
                  <span>{t('profile.settingsBtn')}</span>
                </Link>
              </div>

              {/* Real Learning Statistics */}
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="bg-surface border border-border-default rounded-lg p-4">
                  <div className="flex items-center justify-between text-text-secondary mb-2">
                    <span className="text-xs font-medium">{t('profile.statSubjects')}</span>
                    <BookOpen size={15} className="text-primary" />
                  </div>
                  <div className="text-2xl font-semibold tracking-tight text-text-primary">
                    {isLoadingStats ? '—' : stats?.total_subjects ?? 0}
                  </div>
                  <p className="text-[11px] text-text-muted mt-1">{t('profile.statSubjectsDesc')}</p>
                </div>

                <div className="bg-surface border border-border-default rounded-lg p-4">
                  <div className="flex items-center justify-between text-text-secondary mb-2">
                    <span className="text-xs font-medium">{t('profile.statDocuments')}</span>
                    <FileText size={15} className="text-primary" />
                  </div>
                  <div className="text-2xl font-semibold tracking-tight text-text-primary">
                    {isLoadingStats ? '—' : stats?.total_documents ?? 0}
                  </div>
                  <p className="text-[11px] text-text-muted mt-1">{t('profile.statDocumentsDesc')}</p>
                </div>

                <div className="bg-surface border border-border-default rounded-lg p-4">
                  <div className="flex items-center justify-between text-text-secondary mb-2">
                    <span className="text-xs font-medium">{t('profile.statQuizFlashcard')}</span>
                    <HelpCircle size={15} className="text-primary" />
                  </div>
                  <div className="text-2xl font-semibold tracking-tight text-text-primary">
                    {isLoadingStats
                      ? '—'
                      : (stats?.total_quizzes ?? 0) + (stats?.total_flashcards ?? 0)}
                  </div>
                  <p className="text-[11px] text-text-muted mt-1">{t('profile.statQuizFlashcardDesc')}</p>
                </div>
              </section>

              {/* Profile Form Card */}
              <form
                onSubmit={handleSaveProfile}
                className="bg-surface border border-border-default rounded-lg divide-y divide-border-subtle"
              >
                {/* Avatar Section */}
                <div className="p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                    <div
                      className="w-16 h-16 rounded-full text-white flex items-center justify-center text-2xl font-semibold shrink-0 overflow-hidden border border-black/5"
                      style={{ backgroundColor: avatarColor }}
                    >
                      {resolvedAvatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolvedAvatar}
                          alt={name || user.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (name.trim() || user.name).charAt(0).toUpperCase()
                      )}
                    </div>

                    <div className="space-y-2.5 flex-1">
                      <div>
                        <h2 className="text-sm font-semibold text-text-primary">
                          {t('profile.avatarTitle')}
                        </h2>
                        <p className="text-xs text-text-secondary">
                          {t('profile.avatarDesc')}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={handleAvatarFileChange}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={isUploadingAvatar || isRemovingAvatar}
                          onClick={() => fileInputRef.current?.click()}
                          className="h-8 px-3 rounded-md border border-border-default bg-canvas hover:bg-surface-hover text-xs font-medium text-text-primary inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isUploadingAvatar ? (
                            <div className="w-3.5 h-3.5 border-2 border-text-muted border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Upload size={13} />
                          )}
                          <span>
                            {isUploadingAvatar
                              ? t('profile.uploadingImageBtn')
                              : t('profile.chooseImageBtn')}
                          </span>
                        </button>

                        {resolvedAvatar && (
                          <button
                            type="button"
                            disabled={isUploadingAvatar || isRemovingAvatar}
                            onClick={handleRemoveAvatar}
                            className="h-8 px-3 rounded-md border border-border-default bg-canvas hover:bg-red-50 dark:hover:bg-red-950/30 hover:border-red-300 dark:hover:border-red-800 hover:text-red-600 dark:hover:text-red-400 text-xs font-medium text-text-secondary inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 size={13} />
                            <span>
                              {isRemovingAvatar
                                ? t('profile.removingImageBtn')
                                : t('profile.removeImageBtn')}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Avatar Background Color Picker */}
                  <div className="pt-1">
                    <label className="block text-xs font-medium text-text-secondary mb-2">
                      {t('profile.avatarColorLabel')}
                    </label>
                    <div className="flex items-center gap-2 flex-wrap">
                      {AVATAR_COLORS.map((color) => {
                        const isSelected = avatarColor.toLowerCase() === color.toLowerCase();
                        return (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setAvatarColor(color)}
                            title={color}
                            className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                              isSelected
                                ? 'ring-2 ring-offset-2 ring-offset-surface ring-text-primary scale-105'
                                : 'hover:scale-105'
                            }`}
                            style={{ backgroundColor: color }}
                          >
                            {isSelected && <Check size={12} className="text-white" strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Basic Information Section */}
                <div className="p-6 space-y-4">
                  {/* Display Name */}
                  <div>
                    <label className="block text-xs font-medium text-text-secondary mb-1.5">
                      {t('profile.fullNameLabel')}
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t('profile.fullNamePlaceholder')}
                      maxLength={120}
                      className="h-10 w-full px-3 text-sm text-text-primary bg-canvas border border-border-default rounded-md placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                    />
                  </div>

                  {/* Shareable Username with fixed @ prefix & Copy button */}
                  <div>
                    <label
                      htmlFor="profile-username-input"
                      className="block text-xs font-medium text-text-secondary mb-1.5"
                    >
                      {t('profile.usernameLabel')}
                    </label>
                    <div className="flex items-center gap-2">
                      <div
                        className={`flex-1 flex items-center h-10 rounded-md border bg-canvas overflow-hidden transition-colors focus-within:ring-1 ${
                          usernameError
                            ? 'border-red-400 focus-within:border-red-500 focus-within:ring-red-500'
                            : 'border-border-default focus-within:border-primary focus-within:ring-primary'
                        }`}
                      >
                        <span className="h-full px-3 flex items-center justify-center text-sm font-mono text-text-muted bg-surface border-r border-border-subtle select-none">
                          @
                        </span>
                        <input
                          id="profile-username-input"
                          type="text"
                          value={username}
                          onChange={(e) => {
                            const val = e.target.value.replace(/^@+/, '').toLowerCase();
                            setUsername(val);
                            if (usernameError) setUsernameError(null);
                          }}
                          placeholder={t('profile.usernamePlaceholder')}
                          maxLength={24}
                          autoComplete="off"
                          spellCheck={false}
                          className="flex-1 h-full px-3 text-sm font-mono text-text-primary bg-transparent placeholder:text-text-muted focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleCopyUsername()}
                        title={t('share.copyUsernameBtn')}
                        className="h-10 px-3 rounded-md border border-border-default bg-canvas hover:bg-surface-hover text-xs font-medium text-text-primary inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        {copiedUsername ? (
                          <>
                            <Check size={14} className="text-emerald-600 dark:text-emerald-400" />
                            <span>{t('profile.copiedUsernameBtn')}</span>
                          </>
                        ) : (
                          <>
                            <Copy size={14} className="text-text-muted" />
                            <span>{t('profile.copyUsernameBtn')}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {usernameError ? (
                      <p className="mt-1.5 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                        <AlertCircle size={12} className="shrink-0" />
                        <span>{usernameError}</span>
                      </p>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-text-muted">
                        {t('profile.usernameRule')}
                      </p>
                    )}
                  </div>

                  {/* Email (Read-only) */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-medium text-text-secondary">
                        {t('profile.emailLabel')}
                      </label>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                        <CheckCircle2 size={11} />
                        {t('profile.emailVerified')}
                      </span>
                    </div>
                    <input
                      type="email"
                      value={user.email}
                      readOnly
                      disabled
                      className="h-10 w-full px-3 text-sm text-text-muted bg-canvas/60 border border-border-subtle rounded-md cursor-not-allowed"
                    />
                  </div>

                  <div className="pt-1 flex items-center gap-2 text-xs text-text-muted">
                    <Calendar size={14} />
                    <span>
                      {t('profile.joinedSince')}{' '}
                      <strong className="font-medium text-text-secondary">
                        {formatJoinDate(user.created_at)}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="px-6 py-4 bg-canvas/40 flex items-center justify-between gap-3 rounded-b-lg">
                  <p className="text-[11px] text-text-muted">
                    {t('profile.footerHint')}
                  </p>
                  <button
                    type="submit"
                    disabled={isSaving || !hasChanges}
                    className="h-9 px-4 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isSaving && (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    )}
                    <span>{isSaving ? t('profile.savingBtn') : t('profile.saveBtn')}</span>
                  </button>
                </div>
              </form>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
