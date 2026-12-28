'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  FileText,
  ClipboardCheck,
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
import { SUBJECT_PALETTE } from '@/lib/subjectColors';
import type { Subject, UserStats } from '@/types';

const AVATAR_COLORS = [
  ...SUBJECT_PALETTE,
  '#52525b', // zinc
] as const;

const LEGACY_TEAL_HEX = new Set(['#0d9488', '#14b8a6', '#0f766e', '#00897b']);

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5MB
const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

function normalizeInitialAvatarColor(raw?: string | null): string {
  const cleaned = (raw || '').trim().toLowerCase();
  if (!cleaned || LEGACY_TEAL_HEX.has(cleaned)) {
    return SUBJECT_PALETTE[0];
  }
  return raw!.trim();
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading, updateUserState } = useAuth();
  const { lang, t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  // Form states
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [copiedUsername, setCopiedUsername] = useState(false);
  const [avatarColor, setAvatarColor] = useState<string>(SUBJECT_PALETTE[0]);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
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
      setAvatarColor(normalizeInitialAvatarColor(user.avatar_color));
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

  useEffect(() => {
    setAvatarLoadError(false);
  }, [user?.avatar_url]);

  const resizeAvatarImage = async (file: File): Promise<File> => {
    if (file.type === 'image/gif') return file;
    return new Promise((resolve) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        try {
          const targetSize = 256;
          const canvas = document.createElement('canvas');
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(file);
            return;
          }
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2;
          const sy = (img.height - side) / 2;
          ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                resolve(file);
                return;
              }
              resolve(new File([blob], 'avatar.jpg', { type: 'image/jpeg' }));
            },
            'image/jpeg',
            0.85
          );
        } catch {
          resolve(file);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };
      img.src = objectUrl;
    });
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
      const optimizedFile = await resizeAvatarImage(file);
      const updatedUser = await usersApi.uploadAvatar(optimizedFile);
      updateUserState(updatedUser);
      setAvatarLoadError(false);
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
  const initialAvatarColor = normalizeInitialAvatarColor(user?.avatar_color);
  const hasChanges = Boolean(
    user &&
      (name.trim() !== user.name ||
        normalizedInputUsername !== user.username ||
        avatarColor.toLowerCase() !== initialAvatarColor.toLowerCase())
  );

  if (isAuthLoading || !user) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] dark:bg-zinc-950 flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const resolvedAvatar = resolveMediaUrl(user.avatar_url);
  const displayName = name.trim() || user.name;
  const displayUsername = normalizedInputUsername || user.username;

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
              className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-medium shadow-lg bg-white dark:bg-zinc-900 ${
                toast.type === 'success'
                  ? 'border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300'
                  : 'border-rose-200 dark:border-rose-800/70 text-rose-600 dark:text-rose-400'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 size={15} className="shrink-0 text-emerald-500" />
              ) : (
                <AlertCircle size={15} className="shrink-0 text-rose-500" />
              )}
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="ml-2 text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300 cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        )}

        <div className="dms-content-wrapper bg-[#F4F7FB] dark:bg-zinc-950">
          <main className="dms-main-view bg-[#F4F7FB] dark:bg-zinc-950">
            <div className="w-full max-w-none space-y-6 pb-12 shrink-0">
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
                    {t('profile.pageTitle')}
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
                    {t('profile.pageSubtitle')}
                  </p>
                </div>
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-700 text-sm font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors shrink-0 shadow-sm"
                >
                  <Settings size={15} className="text-slate-500 dark:text-zinc-400" />
                  <span>{t('profile.settingsBtn')}</span>
                </Link>
              </div>

              {/* 3 KPI Stat Cards */}
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm p-5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                      {t('profile.statSubjects')}
                    </p>
                    <div className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50 tabular-nums">
                      {isLoadingStats ? '—' : stats?.total_subjects ?? 0}
                    </div>
                    <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">
                      {t('profile.statSubjectsDesc')}
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <BookOpen size={18} />
                  </div>
                </div>

                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm p-5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                      {t('profile.statDocuments')}
                    </p>
                    <div className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50 tabular-nums">
                      {isLoadingStats ? '—' : stats?.total_documents ?? 0}
                    </div>
                    <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">
                      {t('profile.statDocumentsDesc')}
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <FileText size={18} />
                  </div>
                </div>

                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm p-5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                      {t('profile.statMockExams')}
                    </p>
                    <div className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50 tabular-nums">
                      {isLoadingStats ? '—' : stats?.total_mock_exams ?? 0}
                    </div>
                    <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">
                      {t('profile.statMockExamsDesc')}
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <ClipboardCheck size={18} />
                  </div>
                </div>
              </section>

              {/* 2-Column Profile Body */}
              <form
                onSubmit={handleSaveProfile}
                className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
              >
                {/* Left Card (4 cols): Avatar & Identity */}
                <div className="lg:col-span-4 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm p-6 space-y-6">
                  <div className="flex flex-col items-center text-center">
                    <div
                      className="w-20 h-20 rounded-2xl ring-4 ring-slate-100 dark:ring-zinc-800 text-white flex items-center justify-center text-2xl font-bold shrink-0 overflow-hidden shadow-sm"
                      style={{ backgroundColor: avatarColor }}
                    >
                      {resolvedAvatar && !avatarLoadError ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolvedAvatar}
                          alt={displayName}
                          onError={() => setAvatarLoadError(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        displayName.charAt(0).toUpperCase()
                      )}
                    </div>

                    <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-zinc-50 truncate max-w-full">
                      {displayName}
                    </h2>
                    <p className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-0.5 truncate max-w-full">
                      @{displayUsername}
                    </p>

                    <p className="mt-2.5 text-xs text-slate-400 dark:text-zinc-500 leading-relaxed max-w-[260px]">
                      {t('profile.avatarDesc')}
                    </p>

                    <div className="mt-4 flex items-center justify-center gap-2 flex-wrap w-full">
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
                        className="h-9 px-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isUploadingAvatar ? (
                          <div className="w-3.5 h-3.5 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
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
                          className="h-9 px-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:border-rose-200 dark:hover:border-rose-800/70 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-medium text-slate-600 dark:text-zinc-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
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

                  {/* Avatar Fallback Color Swatches */}
                  <div className="pt-5 border-t border-slate-100 dark:border-zinc-800/80">
                    <label className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-3 text-center">
                      {t('profile.avatarColorLabel')}
                    </label>
                    <div className="flex items-center justify-center gap-2.5 flex-wrap">
                      {AVATAR_COLORS.map((color) => {
                        const isSelected = avatarColor.toLowerCase() === color.toLowerCase();
                        return (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setAvatarColor(color)}
                            title={color}
                            aria-label={color}
                            className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                              isSelected
                                ? 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-zinc-900 ring-slate-900 dark:ring-zinc-100 scale-105'
                                : 'hover:scale-105'
                            }`}
                            style={{ backgroundColor: color }}
                          >
                            {isSelected && <Check size={13} className="text-white" strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Card (8 cols): Account Details Form */}
                <div className="lg:col-span-8 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm p-6">
                  <div className="pb-5 mb-5 border-b border-slate-100 dark:border-zinc-800/80">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-50">
                      {t('profile.accountDetailsTitle')}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                      {t('profile.accountDetailsDesc')}
                    </p>
                  </div>

                  <div className="space-y-5">
                    {/* Display Name */}
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1.5">
                        {t('profile.fullNameLabel')}
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t('profile.fullNamePlaceholder')}
                        maxLength={120}
                        className="h-10 w-full px-3.5 text-sm text-slate-900 dark:text-zinc-100 rounded-xl bg-slate-50/70 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-sky-400 focus:ring-4 focus:ring-sky-500/10 transition"
                      />
                    </div>

                    {/* Shareable Username with fixed @ prefix & Copy button */}
                    <div>
                      <label
                        htmlFor="profile-username-input"
                        className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1.5"
                      >
                        {t('profile.usernameLabel')}
                      </label>
                      <div className="flex items-center gap-2">
                        <div
                          className={`flex-1 flex items-center h-10 rounded-xl bg-slate-50/70 dark:bg-zinc-800/60 border overflow-hidden transition focus-within:bg-white dark:focus-within:bg-zinc-900 focus-within:ring-4 ${
                            usernameError
                              ? 'border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-500/10'
                              : 'border-slate-200/80 dark:border-zinc-700 focus-within:border-sky-400 focus-within:ring-sky-500/10'
                          }`}
                        >
                          <span className="h-full px-3.5 flex items-center justify-center text-sm font-mono text-slate-400 dark:text-zinc-500 border-r border-slate-200/70 dark:border-zinc-700/80 select-none">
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
                            className="flex-1 h-full px-3 text-sm font-mono text-slate-900 dark:text-zinc-100 bg-transparent placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleCopyUsername()}
                          title={t('share.copyUsernameBtn')}
                          className="h-10 px-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                        >
                          {copiedUsername ? (
                            <>
                              <Check size={14} className="text-emerald-500" />
                              <span>{t('profile.copiedUsernameBtn')}</span>
                            </>
                          ) : (
                            <>
                              <Copy size={14} className="text-slate-400 dark:text-zinc-500" />
                              <span>{t('profile.copyUsernameBtn')}</span>
                            </>
                          )}
                        </button>
                      </div>

                      {usernameError ? (
                        <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1">
                          <AlertCircle size={12} className="shrink-0" />
                          <span>{usernameError}</span>
                        </p>
                      ) : (
                        <p className="mt-1.5 text-xs text-slate-400 dark:text-zinc-500">
                          {t('profile.usernameRule')}
                        </p>
                      )}
                    </div>

                    {/* Email (Read-only) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300">
                          {t('profile.emailLabel')}
                        </label>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                          <CheckCircle2 size={12} className="text-emerald-500" />
                          {t('profile.emailVerified')}
                        </span>
                      </div>
                      <input
                        type="email"
                        value={user.email}
                        readOnly
                        disabled
                        className="h-10 w-full px-3.5 text-sm text-slate-500 dark:text-zinc-400 rounded-xl bg-slate-100/70 dark:bg-zinc-800/40 border border-slate-200/60 dark:border-zinc-800 cursor-not-allowed"
                      />
                    </div>

                    <div className="pt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                      <Calendar size={14} className="text-slate-400 dark:text-zinc-500" />
                      <span>
                        {t('profile.joinedSince')}{' '}
                        <strong className="font-medium text-slate-700 dark:text-zinc-200">
                          {formatJoinDate(user.created_at)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="pt-4 mt-6 border-t border-slate-100 dark:border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-slate-400 dark:text-zinc-500">
                      {t('profile.footerHint')}
                    </p>
                    <button
                      type="submit"
                      disabled={isSaving || !hasChanges}
                      className="h-10 px-5 rounded-xl bg-gradient-to-b from-sky-400 to-sky-500 hover:to-sky-600 text-white text-sm font-semibold shadow-sm shadow-sky-500/20 transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                    >
                      {isSaving && (
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      )}
                      <span>{isSaving ? t('profile.savingBtn') : t('profile.saveBtn')}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
