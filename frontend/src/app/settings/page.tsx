'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  SlidersHorizontal,
  Share2,
  Shield,
  Sun,
  Moon,
  Monitor,
  Copy,
  Check,
  Download,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  X,
  KeyRound,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useAuth } from '@/context/AuthContext';
import { useTheme, type ThemePreference } from '@/context/ThemeContext';
import { useLanguage, type Language } from '@/contexts/LanguageContext';
import {
  getCursorEffectEnabled,
  setCursorEffectEnabled,
  getDefaultSharePermission,
  setDefaultSharePermission,
} from '@/lib/clientPreferences';
import {
  subjectsApi,
  usersApi,
  documentsApi,
  notesApi,
  aiApi,
} from '@/lib/api';
import type { Subject, Document, UserPreferences } from '@/types';

type SettingsTab = 'general' | 'sharing' | 'account';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

function formatStorageBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const kb = 1024;
  const mb = kb * 1024;
  const gb = mb * 1024;
  if (bytes >= gb) return `${(bytes / gb).toFixed(2)} GB`;
  if (bytes >= mb) return `${(bytes / mb).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / kb))} KB`;
}

const SECONDARY_BTN_CLASS =
  'px-4 py-2 rounded-lg bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:bg-zinc-900 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0';

const PRIMARY_BTN_CLASS =
  'px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0';

const DANGER_OUTLINE_BTN_CLASS =
  'px-4 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 shrink-0';

export default function SettingsPage() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading, updateUserState, logout } = useAuth();
  const { themePreference, setThemePreference } = useTheme();
  const { lang, setLang, t } = useLanguage();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [toast, setToast] = useState<ToastState | null>(null);

  // Tab 1: General & Appearance
  const [cursorEnabled, setCursorEnabledState] = useState<boolean>(true);

  // Tab 2: Sharing & Privacy
  const [copiedUsername, setCopiedUsername] = useState(false);
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState('');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [isSavingUsername, setIsSavingUsername] = useState(false);

  const [defaultSharePerm, setDefaultSharePermState] = useState<'viewer' | 'learner'>('learner');
  const [allowUsernameSearch, setAllowUsernameSearch] = useState<boolean>(true);
  const [isSavingPrivacy, setIsSavingPrivacy] = useState(false);

  // Tab 3: Account & Data
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [isExportingNotes, setIsExportingNotes] = useState(false);

  // Change Password Modal
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Clear Q&A History Modal
  const [isClearChatModalOpen, setIsClearChatModalOpen] = useState(false);
  const [isClearingChat, setIsClearingChat] = useState(false);

  // Delete Account Modal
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

  // Load client preferences
  useEffect(() => {
    setCursorEnabledState(getCursorEffectEnabled());
    setDefaultSharePermState(getDefaultSharePermission());
  }, []);

  // Sync user preferences when user loads
  useEffect(() => {
    if (!user) return;
    const serverPerm = user.preferences?.default_share_permission;
    if (serverPerm === 'viewer' || serverPerm === 'learner') {
      setDefaultSharePermState(serverPerm);
      setDefaultSharePermission(serverPerm);
    }
    if (typeof user.preferences?.allow_username_search === 'boolean') {
      setAllowUsernameSearch(user.preferences.allow_username_search);
    } else {
      setAllowUsernameSearch(true);
    }
  }, [user]);

  // Load sidebar subjects & documents for storage summary
  useEffect(() => {
    if (!user) return;
    subjectsApi.getAll().then(setSubjects).catch(() => {});

    setIsLoadingDocs(true);
    documentsApi
      .getAll()
      .then(setDocuments)
      .catch(() => setDocuments([]))
      .finally(() => setIsLoadingDocs(false));
  }, [user]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const totalStorageBytes = useMemo(
    () => documents.reduce((acc, doc) => acc + (Number(doc.fileSize) || 0), 0),
    [documents]
  );

  const buildMergedPreferences = (
    overrides: Partial<UserPreferences>
  ): UserPreferences => ({
    ai_language: user?.preferences?.ai_language || 'vi',
    summary_detail: user?.preferences?.summary_detail || 'standard',
    default_quiz_count: user?.preferences?.default_quiz_count || 10,
    default_share_permission: defaultSharePerm,
    allow_username_search: allowUsernameSearch,
    ...overrides,
  });

  // 1. Toggle Cursor Effect
  const handleToggleCursorEffect = () => {
    const next = !cursorEnabled;
    setCursorEnabledState(next);
    setCursorEffectEnabled(next);
  };

  // 2. Copy & Update Username
  const handleCopyUsername = async () => {
    if (!user?.username) return;
    try {
      await navigator.clipboard.writeText(`@${user.username}`);
      setCopiedUsername(true);
      window.setTimeout(() => setCopiedUsername(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleOpenUsernameEditor = () => {
    if (!user) return;
    setUsernameDraft(user.username || '');
    setUsernameError(null);
    setIsEditingUsername(true);
  };

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleaned = usernameDraft.trim().replace(/^@+/, '').toLowerCase();
    if (!USERNAME_REGEX.test(cleaned)) {
      setUsernameError(t('settings.usernameInvalid'));
      return;
    }
    if (cleaned === user.username) {
      setIsEditingUsername(false);
      return;
    }

    try {
      setIsSavingUsername(true);
      setUsernameError(null);
      const updated = await usersApi.updateMe({ username: cleaned });
      updateUserState(updated);
      setIsEditingUsername(false);
      setToast({ type: 'success', message: t('settings.usernameSaved') });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('common.errorGeneric');
      setUsernameError(msg);
    } finally {
      setIsSavingUsername(false);
    }
  };

  // 3. Default Share Permission & Allow Username Search
  const handleChangeDefaultSharePerm = async (perm: 'viewer' | 'learner') => {
    if (perm === defaultSharePerm || isSavingPrivacy) return;
    const prev = defaultSharePerm;
    setDefaultSharePermState(perm);
    setDefaultSharePermission(perm);

    try {
      setIsSavingPrivacy(true);
      const updated = await usersApi.updateMe({
        preferences: buildMergedPreferences({ default_share_permission: perm }),
      });
      updateUserState(updated);
      setToast({ type: 'success', message: t('settings.privacySaved') });
    } catch (err: unknown) {
      setDefaultSharePermState(prev);
      setDefaultSharePermission(prev);
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : t('common.errorGeneric'),
      });
    } finally {
      setIsSavingPrivacy(false);
    }
  };

  const handleToggleAllowSearch = async () => {
    if (isSavingPrivacy) return;
    const next = !allowUsernameSearch;
    setAllowUsernameSearch(next);

    try {
      setIsSavingPrivacy(true);
      const updated = await usersApi.updateMe({
        preferences: buildMergedPreferences({ allow_username_search: next }),
      });
      updateUserState(updated);
      setToast({ type: 'success', message: t('settings.privacySaved') });
    } catch (err: unknown) {
      setAllowUsernameSearch(!next);
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : t('common.errorGeneric'),
      });
    } finally {
      setIsSavingPrivacy(false);
    }
  };

  // 4. Change Password Modal Handler
  const openPasswordModal = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrentPw(false);
    setShowNewPw(false);
    setPasswordError(null);
    setIsPasswordModalOpen(true);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError(t('settings.errPasswordEmpty'));
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError(t('settings.errPasswordShort'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t('settings.errPasswordMismatch'));
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError(t('settings.errPasswordSame'));
      return;
    }

    try {
      setIsChangingPassword(true);
      await usersApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setIsPasswordModalOpen(false);
      setToast({ type: 'success', message: t('settings.changePasswordSuccess') });
    } catch (err: unknown) {
      setPasswordError(
        err instanceof Error ? err.message : t('common.errorGeneric')
      );
    } finally {
      setIsChangingPassword(false);
    }
  };

  // 5. Export All Notes as Markdown (.md)
  const handleExportNotesMarkdown = async () => {
    try {
      setIsExportingNotes(true);
      const allNotes = await notesApi.list();
      if (!allNotes || allNotes.length === 0) {
        setToast({ type: 'error', message: t('settings.exportNotesEmpty') });
        return;
      }

      const exportDate = new Date().toISOString().slice(0, 10);
      const header = `# DocuNest — ${lang === 'en' ? 'Study Notes Export' : 'Tổng hợp ghi chú học tập'}\n\n- **User:** ${user?.name} (@${user?.username})\n- **Exported:** ${exportDate}\n- **Total notes:** ${allNotes.length}\n\n---\n\n`;

      const sections = allNotes.map((note, idx) => {
        const metaParts: string[] = [];
        if (note.subjectTitle) metaParts.push(note.subjectTitle);
        if (note.documentTitle) metaParts.push(note.documentTitle);
        if (note.updatedAt) {
          metaParts.push(
            new Date(note.updatedAt).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')
          );
        }
        const metaLine = metaParts.length > 0 ? `> ${metaParts.join(' · ')}\n\n` : '';
        const title =
          note.title?.trim() || `${lang === 'en' ? 'Note' : 'Ghi chú'} #${idx + 1}`;
        return `## ${idx + 1}. ${title}\n\n${metaLine}${note.content?.trim() || ''}\n`;
      });

      const markdown = header + sections.join('\n---\n\n');
      const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `docunest-notes-${exportDate}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setToast({
        type: 'success',
        message: t('settings.exportNotesSuccess', { count: allNotes.length }),
      });
    } catch (err: unknown) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : t('common.errorGeneric'),
      });
    } finally {
      setIsExportingNotes(false);
    }
  };

  // 6. Clear All Q&A History
  const handleClearAllChat = async () => {
    try {
      setIsClearingChat(true);
      await aiApi.clearChatMessages();
      setIsClearChatModalOpen(false);
      setToast({ type: 'success', message: t('settings.clearChatSuccess') });
    } catch (err: unknown) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : t('common.errorGeneric'),
      });
    } finally {
      setIsClearingChat(false);
    }
  };

  // 7. Delete Account
  const openDeleteAccountModal = () => {
    setDeleteEmailConfirm('');
    setDeletePassword('');
    setDeleteError(null);
    setIsDeleteModalOpen(true);
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);

    if (!user) return;
    if (deleteEmailConfirm.trim().toLowerCase() !== user.email.toLowerCase()) {
      setDeleteError(t('settings.errDeleteEmailMismatch'));
      return;
    }
    if (!deletePassword) {
      setDeleteError(t('settings.errDeletePasswordEmpty'));
      return;
    }

    try {
      setIsDeletingAccount(true);
      await usersApi.deleteAccount(deletePassword);
      setIsDeleteModalOpen(false);
      logout();
    } catch (err: unknown) {
      setDeleteError(
        err instanceof Error ? err.message : t('common.errorGeneric')
      );
    } finally {
      setIsDeletingAccount(false);
    }
  };

  if (isAuthLoading || !user) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] dark:bg-zinc-950 flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-zinc-900 dark:border-zinc-100 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const navItems: Array<{
    id: SettingsTab;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }> = [
    { id: 'general', label: t('settings.navGeneral'), icon: SlidersHorizontal },
    { id: 'sharing', label: t('settings.navSharing'), icon: Share2 },
    { id: 'account', label: t('settings.navAccount'), icon: Shield },
  ];

  const themeOptions: Array<{
    value: ThemePreference;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }> = [
    { value: 'light', label: t('settings.themeLight'), icon: Sun },
    { value: 'dark', label: t('settings.themeDark'), icon: Moon },
    { value: 'system', label: t('settings.themeSystem'), icon: Monitor },
  ];

  const langOptions: Array<{ value: Language; label: string }> = [
    { value: 'vi', label: t('settings.langViNative') },
    { value: 'en', label: t('settings.langEnNative') },
  ];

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
              className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium shadow-md bg-white dark:bg-zinc-900 ${
                toast.type === 'success'
                  ? 'border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100'
                  : 'border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 size={16} className="shrink-0 text-zinc-700 dark:text-zinc-300" />
              ) : (
                <AlertCircle size={16} className="shrink-0 text-red-500" />
              )}
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="ml-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        <div className="dms-content-wrapper bg-[#F4F7FB] dark:bg-zinc-950">
          <main className="flex-1 min-w-0 w-full overflow-y-auto bg-[#F4F7FB] dark:bg-zinc-950">
            <div className="w-full max-w-none px-6 lg:px-8 py-6 space-y-8">
              {/* Top Page Heading */}
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                  {t('settings.pageTitle')}
                </h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                  {t('settings.pageSubtitle')}
                </p>
              </div>

              {/* 2-Column Full-Width Settings Layout */}
              <div className="flex flex-col md:flex-row items-start gap-8 w-full">
                {/* Left Column: 3-item Category Menu */}
                <aside className="w-full md:w-64 shrink-0">
                  <nav className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible pb-1 md:pb-0">
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveTab(item.id)}
                          className={`px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-3 text-left whitespace-nowrap transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-zinc-200/75 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                              : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/40 dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-zinc-800/50'
                          }`}
                        >
                          <Icon
                            size={18}
                            className={
                              isActive
                                ? 'text-zinc-900 dark:text-zinc-100 shrink-0'
                                : 'text-zinc-400 dark:text-zinc-500 shrink-0'
                            }
                          />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </nav>
                </aside>

                {/* Right Column: Full-Width Elevated Crisp Card Container */}
                <div className="flex-1 min-w-0 w-full bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06] rounded-2xl p-6 md:p-8 shadow-sm">
                  {/* =========================================================
                      TAB 1: CHUNG & GIAO DIỆN
                     ========================================================= */}
                  {activeTab === 'general' && (
                    <div>
                      <div className="pb-5 border-b border-zinc-200/70 dark:border-white/[0.06]">
                        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                          {t('settings.navGeneral')}
                        </h2>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                          {t('settings.generalDesc')}
                        </p>
                      </div>

                      <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                        {/* 1. Display Theme */}
                        <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                          <div className="min-w-0">
                            <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                              {t('settings.themeLabel')}
                            </p>
                            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                              {t('settings.themeDesc')}
                            </p>
                          </div>

                          <div className="inline-flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 shrink-0 self-start sm:self-auto">
                            {themeOptions.map((opt) => {
                              const Icon = opt.icon;
                              const active = themePreference === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => setThemePreference(opt.value)}
                                  className={`px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-all cursor-pointer ${
                                    active
                                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
                                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                                  }`}
                                >
                                  <Icon size={15} />
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 2. Interface Language */}
                        <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                          <div className="min-w-0">
                            <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                              {t('settings.interfaceLangLabel')}
                            </p>
                            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                              {t('settings.interfaceLangDesc')}
                            </p>
                          </div>

                          <div className="inline-flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 shrink-0 self-start sm:self-auto">
                            {langOptions.map((opt) => {
                              const active = lang === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => setLang(opt.value)}
                                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                                    active
                                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
                                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 3. Cursor Effect Switch */}
                        <div className="py-6 flex items-center justify-between gap-6">
                          <div className="min-w-0">
                            <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                              {t('settings.cursorEffectLabel')}
                            </p>
                            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                              {t('settings.cursorEffectDesc')}
                            </p>
                          </div>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={cursorEnabled}
                            onClick={handleToggleCursorEffect}
                            className={`relative inline-flex h-6 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 cursor-pointer ${
                              cursorEnabled
                                ? 'bg-zinc-900 dark:bg-zinc-100'
                                : 'bg-zinc-200 dark:bg-zinc-700'
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white dark:bg-zinc-950 shadow-sm transform transition-transform duration-200 ${
                                cursorEnabled ? 'translate-x-6' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* =========================================================
                      TAB 2: CHIA SẺ & QUYỀN RIÊNG TƯ
                     ========================================================= */}
                  {activeTab === 'sharing' && (
                    <div>
                      <div className="pb-5 border-b border-zinc-200/70 dark:border-white/[0.06]">
                        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                          {t('settings.navSharing')}
                        </h2>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                          {t('settings.sharingDesc')}
                        </p>
                      </div>

                      <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                        {/* 1. Username Row */}
                        <div className="py-6 space-y-3.5">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2.5 flex-wrap">
                                <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                                  {t('settings.usernameLabel')}
                                </p>
                                <span className="px-2.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-white/[0.08] font-mono text-sm text-zinc-800 dark:text-zinc-200">
                                  @{user.username}
                                </span>
                              </div>
                              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                                {t('settings.usernameDesc')}
                              </p>
                            </div>

                            {!isEditingUsername && (
                              <div className="flex items-center gap-2.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={handleCopyUsername}
                                  className={SECONDARY_BTN_CLASS}
                                >
                                  {copiedUsername ? (
                                    <Check size={15} />
                                  ) : (
                                    <Copy size={15} />
                                  )}
                                  <span>
                                    {copiedUsername
                                      ? t('settings.copiedUsername')
                                      : t('settings.copyUsername')}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleOpenUsernameEditor}
                                  className={SECONDARY_BTN_CLASS}
                                >
                                  {t('settings.changeUsernameBtn')}
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Inline Username Editor */}
                          {isEditingUsername && (
                            <form
                              onSubmit={handleSaveUsername}
                              className="pt-1 space-y-2"
                            >
                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                <div className="h-10 flex-1 max-w-xs flex items-center rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 overflow-hidden focus-within:border-zinc-900 dark:focus-within:border-zinc-300 transition-colors">
                                  <span className="pl-3.5 pr-1 text-sm font-mono text-zinc-400 select-none">
                                    @
                                  </span>
                                  <input
                                    type="text"
                                    value={usernameDraft}
                                    maxLength={24}
                                    spellCheck={false}
                                    autoFocus
                                    onChange={(e) =>
                                      setUsernameDraft(
                                        e.target.value.replace(/^@+/, '').toLowerCase()
                                      )
                                    }
                                    className="flex-1 min-w-0 h-full pr-3.5 text-sm font-mono text-zinc-900 dark:text-zinc-100 bg-transparent focus:outline-none"
                                  />
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="submit"
                                    disabled={isSavingUsername}
                                    className={PRIMARY_BTN_CLASS}
                                  >
                                    {isSavingUsername ? t('common.saving') : t('common.save')}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isSavingUsername}
                                    onClick={() => {
                                      setIsEditingUsername(false);
                                      setUsernameError(null);
                                    }}
                                    className={SECONDARY_BTN_CLASS}
                                  >
                                    {t('common.cancel')}
                                  </button>
                                </div>
                              </div>
                              {usernameError ? (
                                <p className="text-xs text-red-600 dark:text-red-400">
                                  {usernameError}
                                </p>
                              ) : (
                                <p className="text-xs text-zinc-400 dark:text-zinc-500">
                                  {t('settings.usernameRule')}
                                </p>
                              )}
                            </form>
                          )}
                        </div>

                        {/* 2. Default Share Permission */}
                        <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                          <div className="min-w-0">
                            <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                              {t('settings.defaultPermLabel')}
                            </p>
                            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                              {t('settings.defaultPermDesc')}
                            </p>
                          </div>

                          <div className="inline-flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 shrink-0 self-start sm:self-auto">
                            {(
                              [
                                { value: 'learner', label: t('settings.permLearner') },
                                { value: 'viewer', label: t('settings.permViewer') },
                              ] as const
                            ).map((opt) => {
                              const active = defaultSharePerm === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={isSavingPrivacy}
                                  onClick={() => handleChangeDefaultSharePerm(opt.value)}
                                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer disabled:opacity-50 ${
                                    active
                                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
                                      : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 3. Allow Discovery via Username */}
                        <div className="py-6 flex items-center justify-between gap-6">
                          <div className="min-w-0">
                            <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                              {t('settings.allowSearchLabel')}
                            </p>
                            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                              {t('settings.allowSearchDesc')}
                            </p>
                          </div>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={allowUsernameSearch}
                            disabled={isSavingPrivacy}
                            onClick={handleToggleAllowSearch}
                            className={`relative inline-flex h-6 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 cursor-pointer disabled:opacity-50 ${
                              allowUsernameSearch
                                ? 'bg-zinc-900 dark:bg-zinc-100'
                                : 'bg-zinc-200 dark:bg-zinc-700'
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white dark:bg-zinc-950 shadow-sm transform transition-transform duration-200 ${
                                allowUsernameSearch ? 'translate-x-6' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* =========================================================
                      TAB 3: TÀI KHOẢN & DỮ LIỆU
                     ========================================================= */}
                  {activeTab === 'account' && (
                    <div className="space-y-8">
                      <div>
                        <div className="pb-5 border-b border-zinc-200/70 dark:border-white/[0.06]">
                          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                            {t('settings.navAccount')}
                          </h2>
                          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                            {t('settings.accountDesc')}
                          </p>
                        </div>

                        <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                          {/* 1. Compact Password Row */}
                          <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                            <div className="min-w-0">
                              <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                                {t('settings.passwordRowTitle')}
                              </p>
                              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                                {t('settings.passwordRowDesc')}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={openPasswordModal}
                              className={SECONDARY_BTN_CLASS}
                            >
                              <KeyRound size={15} />
                              <span>{t('settings.changePasswordBtn')}</span>
                            </button>
                          </div>

                          {/* 2. Storage & Export All Notes (.md) */}
                          <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                            <div className="min-w-0">
                              <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                                {t('settings.storageRowTitle')}
                              </p>
                              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums">
                                {isLoadingDocs
                                  ? t('settings.storageLoading')
                                  : t('settings.storageSummary', {
                                      count: documents.length,
                                      size: formatStorageBytes(totalStorageBytes),
                                    })}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={isExportingNotes}
                              onClick={handleExportNotesMarkdown}
                              className={SECONDARY_BTN_CLASS}
                            >
                              <Download size={15} />
                              <span>
                                {isExportingNotes
                                  ? t('settings.exportingNotes')
                                  : t('settings.exportNotesBtn')}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* 3. Danger Zone */}
                      <div className="space-y-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
                          {t('settings.dangerZoneHeading')}
                        </h3>
                        <div className="rounded-xl border border-red-200 dark:border-red-900/50 divide-y divide-red-200/70 dark:divide-red-900/40 bg-red-50/20 dark:bg-red-950/10">
                          {/* Clear All Q&A History */}
                          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                            <div className="min-w-0">
                              <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                                {t('settings.clearChatTitle')}
                              </p>
                              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                                {t('settings.clearChatDesc')}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIsClearChatModalOpen(true)}
                              className={DANGER_OUTLINE_BTN_CLASS}
                            >
                              <Trash2 size={15} />
                              <span>{t('settings.clearChatBtn')}</span>
                            </button>
                          </div>

                          {/* Delete Account */}
                          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                            <div className="min-w-0">
                              <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                                {t('settings.deleteAccountTitle')}
                              </p>
                              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                                {t('settings.deleteAccountDesc')}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={openDeleteAccountModal}
                              className={DANGER_OUTLINE_BTN_CLASS}
                            >
                              <Trash2 size={15} />
                              <span>{t('settings.deleteAccountBtn')}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>

      {/* =====================================================================
          MODAL 1: ĐỔI MẬT KHẨU
         ===================================================================== */}
      {isPasswordModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => {
            if (!isChangingPassword) setIsPasswordModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {t('settings.changePasswordModalTitle')}
              </h3>
              <button
                type="button"
                disabled={isChangingPassword}
                onClick={() => setIsPasswordModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleChangePassword}>
              <div className="p-6 space-y-4">
                {passwordError && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{passwordError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t('settings.currentPassword')}
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPw ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder={t('settings.currentPasswordPlaceholder')}
                      autoFocus
                      className="h-10 w-full pl-3.5 pr-10 text-sm text-zinc-900 dark:text-zinc-100 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg placeholder:text-zinc-400 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-zinc-900 dark:focus:border-zinc-300 transition-colors"
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowCurrentPw(!showCurrentPw)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {showCurrentPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t('settings.newPassword')}
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder={t('auth.passwordPlaceholder')}
                      className="h-10 w-full pl-3.5 pr-10 text-sm text-zinc-900 dark:text-zinc-100 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg placeholder:text-zinc-400 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-zinc-900 dark:focus:border-zinc-300 transition-colors"
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowNewPw(!showNewPw)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t('settings.confirmNewPassword')}
                  </label>
                  <input
                    type={showNewPw ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t('auth.confirmPasswordPlaceholder')}
                    className="h-10 w-full px-3.5 text-sm text-zinc-900 dark:text-zinc-100 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg placeholder:text-zinc-400 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-zinc-900 dark:focus:border-zinc-300 transition-colors"
                  />
                </div>
              </div>

              <div className="px-6 py-4 bg-zinc-50/70 dark:bg-zinc-950/60 border-t border-zinc-200/80 dark:border-zinc-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isChangingPassword}
                  onClick={() => setIsPasswordModalOpen(false)}
                  className={SECONDARY_BTN_CLASS}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={
                    isChangingPassword ||
                    !currentPassword ||
                    !newPassword ||
                    !confirmPassword
                  }
                  className={PRIMARY_BTN_CLASS}
                >
                  {isChangingPassword
                    ? t('settings.changingPassword')
                    : t('settings.confirmChangePasswordBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: XÁC NHẬN XÓA LỊCH SỬ HỎI ĐÁP
         ===================================================================== */}
      {isClearChatModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => {
            if (!isClearingChat) setIsClearChatModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {t('settings.clearChatModalTitle')}
              </h3>
              <button
                type="button"
                disabled={isClearingChat}
                onClick={() => setIsClearChatModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6">
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {t('settings.clearChatModalDesc')}
              </p>
            </div>

            <div className="px-6 py-4 bg-zinc-50/70 dark:bg-zinc-950/60 border-t border-zinc-200/80 dark:border-zinc-800 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isClearingChat}
                onClick={() => setIsClearChatModalOpen(false)}
                className={SECONDARY_BTN_CLASS}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                disabled={isClearingChat}
                onClick={handleClearAllChat}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isClearingChat
                  ? t('settings.clearingChat')
                  : t('settings.clearChatConfirmBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: XÁC NHẬN XÓA TÀI KHOẢN
         ===================================================================== */}
      {isDeleteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => {
            if (!isDeletingAccount) setIsDeleteModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-red-600 dark:text-red-400">
                {t('settings.deleteConfirmTitle')}
              </h3>
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => setIsDeleteModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleDeleteAccount}>
              <div className="p-6 space-y-4">
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {t('settings.deleteConfirmDesc', { email: user.email })}
                </p>

                {deleteError && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{deleteError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t('settings.deleteEmailLabel')}
                  </label>
                  <input
                    type="email"
                    value={deleteEmailConfirm}
                    onChange={(e) => setDeleteEmailConfirm(e.target.value)}
                    placeholder={user.email}
                    autoFocus
                    className="h-10 w-full px-3.5 text-sm text-zinc-900 dark:text-zinc-100 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg placeholder:text-zinc-400 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-zinc-900 dark:focus:border-zinc-300 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t('settings.deletePasswordLabel')}
                  </label>
                  <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-10 w-full px-3.5 text-sm text-zinc-900 dark:text-zinc-100 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg placeholder:text-zinc-400 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-zinc-900 dark:focus:border-zinc-300 transition-colors"
                  />
                </div>
              </div>

              <div className="px-6 py-4 bg-zinc-50/70 dark:bg-zinc-950/60 border-t border-zinc-200/80 dark:border-zinc-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isDeletingAccount}
                  onClick={() => setIsDeleteModalOpen(false)}
                  className={SECONDARY_BTN_CLASS}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={
                    isDeletingAccount || !deleteEmailConfirm || !deletePassword
                  }
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {isDeletingAccount
                    ? t('settings.deletingAccount')
                    : t('settings.deletePermanentBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
