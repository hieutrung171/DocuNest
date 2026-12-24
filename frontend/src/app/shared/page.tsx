'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  Search,
  Users,
  BookOpen,
  Eye,
  LogOut,
  Trash2,
  X,
  Copy,
  Check,
  Share2,
  Mail,
  Clock,
  CheckCircle2,
  ArrowRight,
  Pencil,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { FileTypeVisual } from '@/components/FileTypeVisual';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { QuickShareModal } from '@/components/modals/QuickShareModal';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { documentsApi, subjectsApi, resolveMediaUrl } from '@/lib/api';
import type {
  SharedByMeItem,
  SharedDocumentItem,
  SharePermission,
  Subject,
} from '@/types';

type SharedTab = 'with-me' | 'invitations' | 'by-me';

const PASTEL_AVATAR_STYLES = [
  'bg-sky-100 text-sky-700 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25',
  'bg-indigo-100 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25',
  'bg-emerald-100 text-emerald-700 border-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25',
  'bg-amber-100 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25',
  'bg-violet-100 text-violet-700 border-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/25',
  'bg-rose-100 text-rose-700 border-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25',
] as const;

function getInitials(name: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'U';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getPastelAvatarClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return PASTEL_AVATAR_STYLES[hash % PASTEL_AVATAR_STYLES.length];
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function notifySidebarSharesUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('docunest:shares-updated'));
  }
}

export default function SharedWithMePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { lang, t } = useLanguage();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sharedWithMe, setSharedWithMe] = useState<SharedDocumentItem[]>([]);
  const [sharedByMe, setSharedByMe] = useState<SharedByMeItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<SharedTab>('with-me');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [permissionFilter, setPermissionFilter] = useState<'all' | SharePermission>('all');
  const [copiedUsername, setCopiedUsername] = useState(false);

  const [isQuickShareOpen, setIsQuickShareOpen] = useState(false);
  const [mutatingShareId, setMutatingShareId] = useState<string | null>(null);
  const [pendingLeave, setPendingLeave] = useState<SharedDocumentItem | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<SharedByMeItem | null>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [withMeList, byMeList, subjectsList] = await Promise.all([
        documentsApi.listSharedWithMe(),
        documentsApi.listSharedByMe(),
        subjectsApi.getAll().catch(() => []),
      ]);
      setSharedWithMe(withMeList);
      setSharedByMe(byMeList);
      setSubjects(subjectsList);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsLoading(false);
    }
  }, [showToast, t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Split recipient shares into accepted documents vs pending invitations
  const acceptedWithMe = useMemo(
    () => sharedWithMe.filter((item) => item.status === 'accepted'),
    [sharedWithMe]
  );

  const pendingInvitations = useMemo(
    () => sharedWithMe.filter((item) => item.status === 'pending'),
    [sharedWithMe]
  );

  const filteredAccepted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^@+/, '');
    return acceptedWithMe.filter((item) => {
      if (permissionFilter !== 'all' && item.permission !== permissionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.document.title.toLowerCase().includes(q) ||
        item.document.originalName.toLowerCase().includes(q) ||
        item.owner.username.toLowerCase().includes(q) ||
        item.owner.name.toLowerCase().includes(q) ||
        (item.subject_title || '').toLowerCase().includes(q)
      );
    });
  }, [acceptedWithMe, searchQuery, permissionFilter]);

  const filteredInvitations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^@+/, '');
    return pendingInvitations.filter((item) => {
      if (permissionFilter !== 'all' && item.permission !== permissionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.document.title.toLowerCase().includes(q) ||
        item.document.originalName.toLowerCase().includes(q) ||
        item.owner.username.toLowerCase().includes(q) ||
        item.owner.name.toLowerCase().includes(q) ||
        (item.subject_title || '').toLowerCase().includes(q)
      );
    });
  }, [pendingInvitations, searchQuery, permissionFilter]);

  const filteredByMe = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^@+/, '');
    return sharedByMe.filter((item) => {
      if (permissionFilter !== 'all' && item.permission !== permissionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.document.title.toLowerCase().includes(q) ||
        item.document.originalName.toLowerCase().includes(q) ||
        item.recipient.username.toLowerCase().includes(q) ||
        item.recipient.name.toLowerCase().includes(q) ||
        (item.subject_title || '').toLowerCase().includes(q)
      );
    });
  }, [sharedByMe, searchQuery, permissionFilter]);

  const handleCopyUsername = async () => {
    if (!user?.username) return;
    try {
      await navigator.clipboard.writeText(`@${user.username}`);
      setCopiedUsername(true);
      showToast(t('share.usernameCopiedToast', { username: user.username }), 'success');
      window.setTimeout(() => setCopiedUsername(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleAcceptInvite = async (item: SharedDocumentItem) => {
    try {
      setMutatingShareId(item.share_id);
      const accepted = await documentsApi.acceptShare(item.share_id);
      setSharedWithMe((prev) =>
        prev.map((row) => (row.share_id === item.share_id ? accepted : row))
      );
      showToast(t('share.toastAccepted'), 'success');
      notifySidebarSharesUpdated();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setMutatingShareId(null);
    }
  };

  const handleDeclineInvite = async (item: SharedDocumentItem) => {
    try {
      setMutatingShareId(item.share_id);
      await documentsApi.declineShare(item.share_id);
      setSharedWithMe((prev) =>
        prev.filter((row) => row.share_id !== item.share_id)
      );
      showToast(t('share.toastDeclined'), 'success');
      notifySidebarSharesUpdated();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setMutatingShareId(null);
    }
  };

  const handleConfirmLeave = async () => {
    if (!pendingLeave) return;
    try {
      setIsConfirmBusy(true);
      await documentsApi.deleteShare(
        pendingLeave.document.id,
        pendingLeave.share_id
      );
      setSharedWithMe((prev) =>
        prev.filter((item) => item.share_id !== pendingLeave.share_id)
      );
      showToast(t('share.toastLeft'), 'success');
      setPendingLeave(null);
      notifySidebarSharesUpdated();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsConfirmBusy(false);
    }
  };

  const handleUpdatePermission = async (
    item: SharedByMeItem,
    nextPerm: SharePermission
  ) => {
    if (item.permission === nextPerm) return;
    try {
      setMutatingShareId(item.share_id);
      const updated = await documentsApi.updateShare(
        item.document.id,
        item.share_id,
        nextPerm
      );
      setSharedByMe((prev) =>
        prev.map((row) =>
          row.share_id === item.share_id
            ? { ...row, permission: updated.permission }
            : row
        )
      );
      showToast(t('share.toastPermissionUpdated'), 'success');
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setMutatingShareId(null);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!pendingRevoke) return;
    try {
      setIsConfirmBusy(true);
      await documentsApi.deleteShare(
        pendingRevoke.document.id,
        pendingRevoke.share_id
      );
      setSharedByMe((prev) =>
        prev.filter((item) => item.share_id !== pendingRevoke.share_id)
      );
      showToast(t('share.toastRevoked'), 'success');
      setPendingRevoke(null);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsConfirmBusy(false);
    }
  };

  const renderUserCell = (person: {
    name: string;
    username: string;
    avatar_url?: string | null;
    avatar_color?: string;
  }) => {
    const avatarSrc = resolveMediaUrl(person.avatar_url);
    const avatarTone = getPastelAvatarClass(person.username || person.name);

    return (
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-8 h-8 rounded-full border flex items-center justify-center text-[11px] font-bold overflow-hidden shrink-0 ${avatarTone}`}
        >
          {avatarSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarSrc}
              alt={person.name}
              className="w-full h-full object-cover"
            />
          ) : (
            getInitials(person.name)
          )}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
            {person.name}
          </p>
          <p className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate">
            @{person.username}
          </p>
        </div>
      </div>
    );
  };

  const renderPermissionBadge = (permission: SharePermission) => {
    const isLearner = permission === 'learner';
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
          isLearner
            ? 'bg-sky-50 text-sky-700 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25'
            : 'bg-slate-100 text-slate-600 border-slate-200/70 dark:bg-zinc-800 dark:text-zinc-300 dark:border-white/[0.08]'
        }`}
      >
        {isLearner ? <BookOpen size={12} /> : <Eye size={12} />}
        <span>{isLearner ? t('share.permLearner') : t('share.permViewer')}</span>
      </span>
    );
  };

  return (
    <div className="dms-app-layout">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        subjects={subjects}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      <div className="dms-workspace">
        <Header
          pageTitle={t('nav.shared')}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        <div className="dms-content-wrapper bg-[#F4F7FB] dark:bg-zinc-950">
          <main className="dms-main-view bg-[#F4F7FB] dark:bg-zinc-950">
            <div className="w-full max-w-none flex-1 flex flex-col gap-5 pb-12">
              {/* 1. CLEAN TOP HEADER */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
                    {t('share.pageTitle')}
                  </h1>
                  <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
                    {t('share.pageSubtitle')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {user?.username && (
                    <div className="inline-flex items-center gap-1.5 h-10 pl-3.5 pr-2 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 shadow-sm text-xs sm:text-sm">
                      <span className="font-mono font-semibold text-slate-800 dark:text-zinc-100">
                        @{user.username}
                      </span>
                      <span className="h-4 w-px bg-slate-200/80 dark:bg-white/[0.08] mx-1" />
                      <button
                        type="button"
                        onClick={() => void handleCopyUsername()}
                        title={t('share.copyUsernameBtn')}
                        aria-label={t('share.copyUsernameBtn')}
                        className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                      >
                        {copiedUsername ? (
                          <Check size={14} className="text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy size={14} />
                        )}
                      </button>
                      <Link
                        href="/profile"
                        title={t('share.changeUsernameLink')}
                        aria-label={t('share.changeUsernameLink')}
                        className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        <Pencil size={14} />
                      </Link>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsQuickShareOpen(true)}
                    className="h-10 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-sm font-medium shadow-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Share2 size={15} />
                    <span>+ {t('share.shareDocBtn')}</span>
                  </button>
                </div>
              </div>

              {/* 2. UNIFIED TOOLBAR (Segmented Tabs + Search + Permission Filter, zero stray scrollbars) */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                {/* Segmented Pill Tabs */}
                <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06] shadow-sm self-start">
                  <button
                    type="button"
                    onClick={() => setActiveTab('with-me')}
                    className={`h-8 px-3 rounded-lg text-xs inline-flex items-center gap-2 transition-all cursor-pointer ${
                      activeTab === 'with-me'
                        ? 'bg-sky-50 text-sky-700 font-semibold dark:bg-sky-500/15 dark:text-sky-300'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 font-medium'
                    }`}
                  >
                    <span>{t('share.tabSharedWithMe')}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums leading-none ${
                        activeTab === 'with-me'
                          ? 'bg-white/90 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200'
                          : 'bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {acceptedWithMe.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('invitations')}
                    className={`h-8 px-3 rounded-lg text-xs inline-flex items-center gap-2 transition-all cursor-pointer ${
                      activeTab === 'invitations'
                        ? 'bg-sky-50 text-sky-700 font-semibold dark:bg-sky-500/15 dark:text-sky-300'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 font-medium'
                    }`}
                  >
                    {pendingInvitations.length > 0 && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>{t('share.tabInvitations')}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums leading-none ${
                        pendingInvitations.length > 0
                          ? 'bg-sky-500/15 text-sky-700 dark:bg-sky-500/25 dark:text-sky-200 font-semibold'
                          : activeTab === 'invitations'
                            ? 'bg-white/90 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200'
                            : 'bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {pendingInvitations.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('by-me')}
                    className={`h-8 px-3 rounded-lg text-xs inline-flex items-center gap-2 transition-all cursor-pointer ${
                      activeTab === 'by-me'
                        ? 'bg-sky-50 text-sky-700 font-semibold dark:bg-sky-500/15 dark:text-sky-300'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 font-medium'
                    }`}
                  >
                    <span>{t('share.tabSharedByMe')}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums leading-none ${
                        activeTab === 'by-me'
                          ? 'bg-white/90 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200'
                          : 'bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {sharedByMe.length}
                    </span>
                  </button>
                </div>

                {/* Search Input + Permission Segmented Pill on One Responsive Row */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 xl:justify-end">
                  <div className="relative flex-1 sm:max-w-xs lg:max-w-sm">
                    <Search
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        activeTab === 'by-me'
                          ? t('share.searchSharedByMePlaceholder')
                          : t('share.searchSharedPlaceholder')
                      }
                      className="w-full h-10 pl-9 pr-8 rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 shadow-sm text-xs sm:text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-sky-400 dark:focus:border-sky-500 transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label={t('common.close')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-zinc-500 dark:hover:text-zinc-200 cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {/* Permission Filter Segmented Pill */}
                  <div className="inline-flex items-center h-10 p-1 rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 shadow-sm self-start sm:self-auto shrink-0">
                    {(['all', 'learner', 'viewer'] as const).map((perm) => {
                      const active = permissionFilter === perm;
                      const label =
                        perm === 'all'
                          ? t('common.all')
                          : perm === 'learner'
                            ? t('share.permLearner')
                            : t('share.permViewer');
                      return (
                        <button
                          key={perm}
                          type="button"
                          onClick={() => setPermissionFilter(perm)}
                          className={`h-full px-3 rounded-lg text-xs transition-all cursor-pointer ${
                            active
                              ? 'bg-slate-100 text-slate-900 font-semibold dark:bg-zinc-800 dark:text-zinc-100'
                              : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 font-medium'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Subtle Pending Invitations Callout when viewing "Shared with me" */}
              {!isLoading &&
                activeTab === 'with-me' &&
                pendingInvitations.length > 0 && (
                  <div className="px-4 py-3 rounded-2xl border border-sky-200/70 dark:border-sky-500/25 bg-sky-50/70 dark:bg-sky-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 text-sky-900 dark:text-sky-200 font-medium">
                      <span className="w-6 h-6 rounded-lg bg-sky-100 dark:bg-sky-500/20 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                        <Mail size={13} />
                      </span>
                      <span>
                        {t('share.pendingBannerText', {
                          count: pendingInvitations.length,
                        })}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('invitations')}
                      className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300 hover:text-sky-900 dark:hover:text-sky-100 cursor-pointer self-start sm:self-auto shrink-0 transition-colors"
                    >
                      <span>{t('share.viewInvitationsBtn')}</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                )}

              {/* 3. CONTENT AREA (Cards, Lists & Clean Empty States) */}
              {isLoading ? (
                <div className="rounded-2xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 shadow-sm divide-y divide-slate-100 dark:divide-white/[0.06] animate-pulse">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="p-5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 flex-1">
                        <div className="w-9 h-10 rounded-lg bg-slate-100 dark:bg-zinc-800" />
                        <div className="space-y-2 flex-1">
                          <div className="h-4 w-56 rounded bg-slate-100 dark:bg-zinc-800" />
                          <div className="h-3 w-32 rounded bg-slate-100 dark:bg-zinc-800" />
                        </div>
                      </div>
                      <div className="h-6 w-20 rounded-full bg-slate-100 dark:bg-zinc-800" />
                      <div className="h-8 w-24 rounded-xl bg-slate-100 dark:bg-zinc-800" />
                    </div>
                  ))}
                </div>
              ) : activeTab === 'invitations' ? (
                /* TAB 2: Pending Invitations (Accept / Decline) */
                filteredInvitations.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 shadow-sm px-6 py-16 flex flex-col items-center justify-center text-center">
                    <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400 border border-sky-100 dark:border-sky-500/20 flex items-center justify-center mb-4">
                      <Mail size={22} strokeWidth={1.75} />
                    </div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                      {t('share.emptyInvitationsTitle')}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-500 dark:text-zinc-400 max-w-sm leading-relaxed">
                      {t('share.emptyInvitationsDesc', {
                        username: user?.username || 'username',
                      })}
                    </p>
                    {user?.username && (
                      <div className="mt-5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyUsername()}
                          className="h-9 px-3.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-zinc-800/70 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 inline-flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          {copiedUsername ? (
                            <Check size={14} className="text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy size={14} className="text-slate-400 dark:text-zinc-400" />
                          )}
                          <span className="font-mono font-semibold">@{user.username}</span>
                        </button>
                        <Link
                          href="/profile"
                          className="h-9 px-3.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-zinc-100 inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Pencil size={13} />
                          <span>{t('share.changeUsernameLink')}</span>
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-100 dark:border-white/[0.06] bg-slate-50/70 dark:bg-zinc-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                            <th className="py-3 px-6">{t('share.colDocument')}</th>
                            <th className="py-3 px-4">{t('share.colOwner')}</th>
                            <th className="py-3 px-4">{t('share.colPermission')}</th>
                            <th className="py-3 px-4">{t('share.colSentAt')}</th>
                            <th className="py-3 px-6 text-right">{t('share.colActions')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
                          {filteredInvitations.map((item) => {
                            const doc = item.document;
                            const sentDate = new Date(item.shared_at).toLocaleDateString(
                              lang === 'vi' ? 'vi-VN' : 'en-US',
                              { day: '2-digit', month: '2-digit', year: 'numeric' }
                            );
                            const isBusy = mutatingShareId === item.share_id;

                            return (
                              <tr
                                key={item.share_id}
                                className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                              >
                                <td className="py-3.5 px-6 max-w-[340px]">
                                  <div className="flex items-center gap-3.5 min-w-0">
                                    <FileTypeVisual fileType={doc.fileType} size="sm" />
                                    <div className="min-w-0">
                                      <p
                                        className="font-semibold text-slate-900 dark:text-zinc-100 truncate"
                                        title={doc.title}
                                      >
                                        {doc.title}
                                      </p>
                                      <p className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5 tabular-nums">
                                        {formatBytes(doc.fileSize)}
                                        {item.subject_title ? ` · ${item.subject_title}` : ''}
                                      </p>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  {renderUserCell(item.owner)}
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  {renderPermissionBadge(item.permission)}
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                                  {sentDate}
                                </td>

                                <td className="py-3.5 px-6 whitespace-nowrap text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleAcceptInvite(item)}
                                      className="h-8 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white disabled:opacity-50 text-white dark:text-zinc-950 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                    >
                                      <Check size={13} />
                                      <span>{t('share.acceptBtn')}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleDeclineInvite(item)}
                                      className="h-8 px-3 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-500/40 hover:bg-rose-50/60 dark:hover:bg-rose-500/10 inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                      <X size={13} />
                                      <span>{t('share.declineBtn')}</span>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              ) : activeTab === 'with-me' ? (
                /* TAB 1: Accepted Shared Documents */
                filteredAccepted.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 shadow-sm px-6 py-16 flex flex-col items-center justify-center text-center">
                    <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400 border border-sky-100 dark:border-sky-500/20 flex items-center justify-center mb-4">
                      <Users size={22} strokeWidth={1.75} />
                    </div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                      {t('share.emptySharedTitle')}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-500 dark:text-zinc-400 max-w-sm leading-relaxed">
                      {t('share.emptySharedHint', {
                        username: user?.username || 'username',
                      })}
                    </p>
                    {user?.username && (
                      <div className="mt-5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyUsername()}
                          className="h-9 px-3.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-zinc-800/70 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 inline-flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          {copiedUsername ? (
                            <Check size={14} className="text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy size={14} className="text-slate-400 dark:text-zinc-400" />
                          )}
                          <span className="font-mono font-semibold">@{user.username}</span>
                        </button>
                        <Link
                          href="/profile"
                          className="h-9 px-3.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-zinc-100 inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Pencil size={13} />
                          <span>{t('share.changeUsernameLink')}</span>
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-100 dark:border-white/[0.06] bg-slate-50/70 dark:bg-zinc-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                            <th className="py-3 px-6">{t('share.colDocument')}</th>
                            <th className="py-3 px-4">{t('share.colOwner')}</th>
                            <th className="py-3 px-4">{t('share.colPermission')}</th>
                            <th className="py-3 px-4">{t('share.colSharedAt')}</th>
                            <th className="py-3 px-6 text-right">{t('share.colActions')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
                          {filteredAccepted.map((item) => {
                            const doc = item.document;
                            const sharedDate = new Date(item.shared_at).toLocaleDateString(
                              lang === 'vi' ? 'vi-VN' : 'en-US',
                              { day: '2-digit', month: '2-digit', year: 'numeric' }
                            );
                            const isLearner = item.permission === 'learner';
                            const targetHref = isLearner
                              ? `/study?docId=${doc.id}&autoStart=true&source=shared`
                              : `/documents/${doc.id}`;

                            return (
                              <tr
                                key={item.share_id}
                                className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                              >
                                <td className="py-3.5 px-6 max-w-[340px]">
                                  <div className="flex items-center gap-3.5 min-w-0">
                                    <FileTypeVisual fileType={doc.fileType} size="sm" />
                                    <div className="min-w-0">
                                      <Link
                                        href={targetHref}
                                        className="font-semibold text-slate-900 dark:text-zinc-100 hover:text-sky-700 dark:hover:text-sky-300 transition-colors truncate block"
                                        title={doc.title}
                                      >
                                        {doc.title}
                                      </Link>
                                      <p className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5 tabular-nums">
                                        {formatBytes(doc.fileSize)}
                                        {item.subject_title ? ` · ${item.subject_title}` : ''}
                                      </p>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  {renderUserCell(item.owner)}
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  {renderPermissionBadge(item.permission)}
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                                  {sharedDate}
                                </td>

                                <td className="py-3.5 px-6 whitespace-nowrap text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <Link
                                      href={targetHref}
                                      className="h-8 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                                    >
                                      <BookOpen size={13} />
                                      <span>
                                        {isLearner
                                          ? t('share.studyBtn')
                                          : t('share.openBtn')}
                                      </span>
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() => setPendingLeave(item)}
                                      title={t('share.leaveBtn')}
                                      className="h-8 px-2.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-500/40 hover:bg-rose-50/60 dark:hover:bg-rose-500/10 inline-flex items-center gap-1 transition-colors cursor-pointer"
                                    >
                                      <LogOut size={13} />
                                      <span className="hidden sm:inline">
                                        {t('share.leaveBtn')}
                                      </span>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              ) : filteredByMe.length === 0 ? (
                /* TAB 3: Shared By Me — Clean Centered Empty Card */
                <div className="rounded-2xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 shadow-sm px-6 py-16 flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400 border border-sky-100 dark:border-sky-500/20 flex items-center justify-center mb-4">
                    <Share2 size={21} strokeWidth={1.75} />
                  </div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                    {t('share.emptySharedByMeTitle')}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-500 dark:text-zinc-400 max-w-sm leading-relaxed">
                    {t('share.emptySharedByMeDesc')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsQuickShareOpen(true)}
                    className="mt-5 h-9 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-medium shadow-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Share2 size={14} />
                    <span>+ {t('share.shareDocBtn')}</span>
                  </button>
                </div>
              ) : (
                /* TAB 3: Shared By Me — Crisp Table Card */
                <div className="rounded-2xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 dark:border-white/[0.06] bg-slate-50/70 dark:bg-zinc-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                          <th className="py-3 px-6">{t('share.colDocument')}</th>
                          <th className="py-3 px-4">{t('share.colRecipient')}</th>
                          <th className="py-3 px-4">{t('share.colStatus')}</th>
                          <th className="py-3 px-4">{t('share.colPermission')}</th>
                          <th className="py-3 px-4">{t('share.colSharedAt')}</th>
                          <th className="py-3 px-6 text-right">{t('share.colActions')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
                        {filteredByMe.map((item) => {
                          const doc = item.document;
                          const sharedDate = new Date(item.shared_at).toLocaleDateString(
                            lang === 'vi' ? 'vi-VN' : 'en-US',
                            { day: '2-digit', month: '2-digit', year: 'numeric' }
                          );
                          const isBusy = mutatingShareId === item.share_id;
                          const isPending = item.status === 'pending';

                          return (
                            <tr
                              key={item.share_id}
                              className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                            >
                              <td className="py-3.5 px-6 max-w-[300px]">
                                <div className="flex items-center gap-3.5 min-w-0">
                                  <FileTypeVisual fileType={doc.fileType} size="sm" />
                                  <div className="min-w-0">
                                    <Link
                                      href={`/documents/${doc.id}`}
                                      className="font-semibold text-slate-900 dark:text-zinc-100 hover:text-sky-700 dark:hover:text-sky-300 transition-colors truncate block"
                                      title={doc.title}
                                    >
                                      {doc.title}
                                    </Link>
                                    <p className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5 tabular-nums">
                                      {formatBytes(doc.fileSize)}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap">
                                {renderUserCell(item.recipient)}
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                                    isPending
                                      ? 'bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25'
                                      : 'bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25'
                                  }`}
                                >
                                  {isPending ? (
                                    <Clock size={11} />
                                  ) : (
                                    <CheckCircle2 size={11} />
                                  )}
                                  <span>
                                    {isPending
                                      ? t('share.statusPending')
                                      : t('share.statusAccepted')}
                                  </span>
                                </span>
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <select
                                  value={item.permission}
                                  disabled={isBusy}
                                  onChange={(e) =>
                                    void handleUpdatePermission(
                                      item,
                                      e.target.value as SharePermission
                                    )
                                  }
                                  className="h-8 px-2.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-zinc-800/70 text-xs font-medium text-slate-700 dark:text-zinc-200 focus:outline-none focus:border-sky-400 dark:focus:border-sky-500 cursor-pointer disabled:opacity-50 transition-colors"
                                >
                                  <option value="learner">{t('share.permLearner')}</option>
                                  <option value="viewer">{t('share.permViewer')}</option>
                                </select>
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                                {sharedDate}
                              </td>

                              <td className="py-3.5 px-6 whitespace-nowrap text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <Link
                                    href={`/documents/${doc.id}`}
                                    className="h-8 px-2.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors"
                                  >
                                    <BookOpen size={13} />
                                    <span>{t('share.openBtn')}</span>
                                  </Link>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setPendingRevoke(item)}
                                    title={
                                      isPending
                                        ? t('share.cancelInvite')
                                        : t('share.removeAccess')
                                    }
                                    className="h-8 px-2.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-500/40 hover:bg-rose-50/60 dark:hover:bg-rose-500/10 inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    <Trash2 size={13} />
                                    <span className="hidden sm:inline">
                                      {isPending
                                        ? t('share.cancelInvite')
                                        : t('share.removeAccess')}
                                    </span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Quick Share Modal */}
      <QuickShareModal
        isOpen={isQuickShareOpen}
        onClose={() => setIsQuickShareOpen(false)}
        subjects={subjects}
        onSharedSuccess={() => {
          setActiveTab('by-me');
          void loadData();
        }}
      />

      {/* Confirm Leave Shared Document */}
      <ConfirmModal
        isOpen={Boolean(pendingLeave)}
        title={t('share.confirmLeaveTitle')}
        description={
          pendingLeave
            ? t('share.confirmLeaveDesc', {
                title: pendingLeave.document.title,
                username: pendingLeave.owner.username,
              })
            : ''
        }
        confirmLabel={t('share.leaveBtn')}
        variant="danger"
        isLoading={isConfirmBusy}
        onConfirm={() => void handleConfirmLeave()}
        onCancel={() => !isConfirmBusy && setPendingLeave(null)}
      />

      {/* Confirm Revoke Access / Cancel Invite (Owner) */}
      <ConfirmModal
        isOpen={Boolean(pendingRevoke)}
        title={t('share.confirmRevokeTitle')}
        description={
          pendingRevoke
            ? t('share.confirmRevokeDesc', {
                title: pendingRevoke.document.title,
                username: pendingRevoke.recipient.username,
              })
            : ''
        }
        confirmLabel={
          pendingRevoke?.status === 'pending'
            ? t('share.cancelInvite')
            : t('share.removeAccess')
        }
        variant="danger"
        isLoading={isConfirmBusy}
        onConfirm={() => void handleConfirmRevoke()}
        onCancel={() => !isConfirmBusy && setPendingRevoke(null)}
      />
    </div>
  );
}
