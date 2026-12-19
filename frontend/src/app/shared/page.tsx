'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  Search,
  Users,
  FileText,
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
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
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
    return (
      <div className="flex items-center gap-2">
        {avatarSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarSrc}
            alt={person.name}
            className="w-6 h-6 rounded-full object-cover border border-border-subtle shrink-0"
          />
        ) : (
          <div
            className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-semibold shrink-0"
            style={{ backgroundColor: person.avatar_color || '#0D9488' }}
          >
            {(person.name || 'U').charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs font-medium text-text-primary truncate">
            {person.name}
          </p>
          <p className="text-[11px] font-mono text-text-muted truncate">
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
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
          isLearner
            ? 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700'
            : 'bg-zinc-50 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400 border-border-subtle'
        }`}
      >
        {isLearner ? <BookOpen size={11} /> : <Eye size={11} />}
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

        <div className="dms-content-wrapper">
          <main className="dms-main-view">
            <div className="max-w-6xl mx-auto w-full flex-1 flex flex-col gap-5">
              {/* Page Heading + @username Pill + Primary "+ Share document" Button */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-border-subtle">
                <div className="min-w-0">
                  <h1 className="text-xl font-semibold tracking-tight text-text-primary">
                    {t('share.pageTitle')}
                  </h1>
                  <p className="mt-0.5 text-xs sm:text-sm text-text-secondary truncate">
                    {t('share.pageSubtitle')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {user?.username && (
                    <div className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-border-default bg-surface text-xs">
                      <span className="font-mono font-medium text-text-primary">
                        @{user.username}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyUsername()}
                        title={t('share.copyUsernameBtn')}
                        className="p-1 rounded text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
                      >
                        {copiedUsername ? (
                          <Check size={13} className="text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy size={13} />
                        )}
                      </button>
                      <span className="h-3.5 w-px bg-border-subtle" />
                      <Link
                        href="/profile"
                        className="text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100 hover:underline font-medium whitespace-nowrap transition-colors"
                      >
                        {t('share.changeUsernameLink')}
                      </Link>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsQuickShareOpen(true)}
                    className="h-9 px-3.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Share2 size={14} />
                    <span>+ {t('share.shareDocBtn')}</span>
                  </button>
                </div>
              </div>

              {/* 3 Tabs: "Được chia sẻ với tôi" | "Lời mời" | "Tôi đã chia sẻ" */}
              <div className="flex items-center gap-1 border-b border-border-subtle -mt-1 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveTab('with-me')}
                  className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 -mb-px shrink-0 ${
                    activeTab === 'with-me'
                      ? 'border-zinc-900 text-zinc-900 dark:border-zinc-100 dark:text-zinc-100 font-semibold'
                      : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <span>{t('share.tabSharedWithMe')}</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-surface border border-border-subtle text-text-muted">
                    {acceptedWithMe.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('invitations')}
                  className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 -mb-px shrink-0 ${
                    activeTab === 'invitations'
                      ? 'border-zinc-900 text-zinc-900 dark:border-zinc-100 dark:text-zinc-100 font-semibold'
                      : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <span>{t('share.tabInvitations')}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono leading-none ${
                      pendingInvitations.length > 0
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 font-semibold'
                        : 'bg-surface border border-border-subtle text-text-muted'
                    }`}
                  >
                    {pendingInvitations.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('by-me')}
                  className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 -mb-px shrink-0 ${
                    activeTab === 'by-me'
                      ? 'border-zinc-900 text-zinc-900 dark:border-zinc-100 dark:text-zinc-100 font-semibold'
                      : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <span>{t('share.tabSharedByMe')}</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-surface border border-border-subtle text-text-muted">
                    {sharedByMe.length}
                  </span>
                </button>
              </div>

              {/* Subtle Pending Invitations Banner when viewing "Shared with me" */}
              {!isLoading &&
                activeTab === 'with-me' &&
                pendingInvitations.length > 0 && (
                  <div className="px-4 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-zinc-800 dark:text-zinc-200 font-medium">
                      <Mail size={14} className="text-zinc-500 dark:text-zinc-400 shrink-0" />
                      <span>
                        {t('share.pendingBannerText', {
                          count: pendingInvitations.length,
                        })}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('invitations')}
                      className="inline-flex items-center gap-1 font-semibold text-zinc-900 dark:text-zinc-100 hover:underline cursor-pointer self-start sm:self-auto shrink-0"
                    >
                      <span>{t('share.viewInvitationsBtn')}</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                )}

              {/* Single-Row Toolbar: The ONLY Search Bar + Segmented Permission Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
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
                    className="w-full h-9 pl-9 pr-8 rounded-md border border-border-default bg-surface text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={t('common.close')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Refined Segmented Control */}
                <div className="inline-flex items-center h-9 p-1 rounded-md border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-100 dark:bg-zinc-900 self-start sm:self-auto shrink-0">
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
                        className={`h-full px-3 rounded-[4px] text-xs transition-all cursor-pointer ${
                          active
                            ? 'bg-white text-zinc-900 font-semibold shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 font-medium'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Content Area */}
              {isLoading ? (
                <div className="rounded-xl border border-border-default bg-surface divide-y divide-border-subtle animate-pulse">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="p-4 flex items-center justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="h-4 w-56 rounded bg-border-subtle" />
                        <div className="h-3 w-32 rounded bg-border-subtle" />
                      </div>
                      <div className="h-6 w-20 rounded bg-border-subtle" />
                      <div className="h-8 w-24 rounded bg-border-subtle" />
                    </div>
                  ))}
                </div>
              ) : activeTab === 'invitations' ? (
                /* TAB 2: Pending Invitations (Accept / Decline) */
                filteredInvitations.length === 0 ? (
                  <div className="flex-1 min-h-[300px] rounded-xl border border-dashed border-border-default bg-surface/60 px-6 py-12 flex flex-col items-center justify-center text-center">
                    <div className="w-11 h-11 rounded-xl border border-border-subtle bg-canvas flex items-center justify-center mb-3.5 text-text-muted">
                      <Mail size={20} strokeWidth={1.6} />
                    </div>
                    <h2 className="text-sm font-semibold text-text-primary">
                      {t('share.emptyInvitationsTitle')}
                    </h2>
                    <p className="mt-1.5 text-xs text-text-secondary max-w-sm leading-relaxed">
                      {t('share.emptyInvitationsDesc', {
                        username: user?.username || 'username',
                      })}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-border-default bg-surface overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-border-subtle bg-canvas/60">
                            <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                              {t('share.colDocument')}
                            </th>
                            <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                              {t('share.colOwner')}
                            </th>
                            <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                              {t('share.colPermission')}
                            </th>
                            <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                              {t('share.colSentAt')}
                            </th>
                            <th className="py-2.5 px-4 text-xs font-medium text-text-muted text-right">
                              {t('share.colActions')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle text-sm">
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
                                className="hover:bg-surface-hover/50 transition-colors"
                              >
                                <td className="py-3.5 px-4 max-w-[320px]">
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <div className="mt-0.5 w-8 h-8 rounded-md border border-border-subtle bg-canvas flex items-center justify-center text-text-secondary shrink-0">
                                      <FileText size={15} />
                                    </div>
                                    <div className="min-w-0">
                                      <p
                                        className="font-medium text-text-primary truncate"
                                        title={doc.title}
                                      >
                                        {doc.title}
                                      </p>
                                      <p className="text-xs text-text-muted truncate mt-0.5">
                                        <span className="uppercase font-mono text-[10px]">
                                          {doc.fileType}
                                        </span>
                                        {' · '}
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

                                <td className="py-3.5 px-4 whitespace-nowrap text-xs text-text-secondary tabular-nums">
                                  {sentDate}
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleAcceptInvite(item)}
                                      className="h-8 px-3 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white disabled:opacity-50 text-white dark:text-zinc-950 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                    >
                                      <Check size={13} />
                                      <span>{t('share.acceptBtn')}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleDeclineInvite(item)}
                                      className="h-8 px-3 rounded-md border border-border-default text-xs font-medium text-text-secondary hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800/60 hover:bg-red-50/50 dark:hover:bg-red-950/30 inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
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
                  <div className="flex-1 min-h-[300px] rounded-xl border border-dashed border-border-default bg-surface/60 px-6 py-12 flex flex-col items-center justify-center text-center">
                    <div className="w-11 h-11 rounded-xl border border-border-subtle bg-canvas flex items-center justify-center mb-3.5 text-text-muted">
                      <Users size={20} strokeWidth={1.6} />
                    </div>
                    <h2 className="text-sm font-semibold text-text-primary">
                      {t('share.emptySharedTitle')}
                    </h2>
                    <p className="mt-1.5 text-xs text-text-secondary max-w-sm leading-relaxed">
                      {t('share.emptySharedHint', {
                        username: user?.username || 'username',
                      })}
                    </p>
                    {user?.username && (
                      <div className="mt-4 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyUsername()}
                          className="h-8 px-3 rounded-md border border-border-default bg-surface hover:bg-surface-hover text-xs font-medium text-text-primary inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {copiedUsername ? (
                            <Check size={13} className="text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy size={13} className="text-text-muted" />
                          )}
                          <span className="font-mono">@{user.username}</span>
                        </button>
                        <Link
                          href="/profile"
                          className="h-8 px-3 rounded-md text-xs font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center transition-colors"
                        >
                          {t('share.changeUsernameLink')}
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-border-default bg-surface overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-border-subtle bg-canvas/60">
                            <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                              {t('share.colDocument')}
                            </th>
                            <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                              {t('share.colOwner')}
                            </th>
                            <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                              {t('share.colPermission')}
                            </th>
                            <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                              {t('share.colSharedAt')}
                            </th>
                            <th className="py-2.5 px-4 text-xs font-medium text-text-muted text-right">
                              {t('share.colActions')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle text-sm">
                          {filteredAccepted.map((item) => {
                            const doc = item.document;
                            const sharedDate = new Date(item.shared_at).toLocaleDateString(
                              lang === 'vi' ? 'vi-VN' : 'en-US',
                              { day: '2-digit', month: '2-digit', year: 'numeric' }
                            );
                            const isLearner = item.permission === 'learner';

                            return (
                              <tr
                                key={item.share_id}
                                className="hover:bg-surface-hover/50 transition-colors"
                              >
                                <td className="py-3.5 px-4 max-w-[320px]">
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <div className="mt-0.5 w-8 h-8 rounded-md border border-border-subtle bg-canvas flex items-center justify-center text-text-secondary shrink-0">
                                      <FileText size={15} />
                                    </div>
                                    <div className="min-w-0">
                                      <Link
                                        href={`/documents/${doc.id}`}
                                        className="font-medium text-text-primary hover:text-zinc-950 dark:hover:text-white hover:underline transition-colors truncate block"
                                        title={doc.title}
                                      >
                                        {doc.title}
                                      </Link>
                                      <p className="text-xs text-text-muted truncate mt-0.5">
                                        <span className="uppercase font-mono text-[10px]">
                                          {doc.fileType}
                                        </span>
                                        {' · '}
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

                                <td className="py-3.5 px-4 whitespace-nowrap text-xs text-text-secondary tabular-nums">
                                  {sharedDate}
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <Link
                                      href={`/documents/${doc.id}`}
                                      className="h-8 px-3 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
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
                                      className="h-8 px-2.5 rounded-md border border-border-default text-xs font-medium text-text-secondary hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800/60 hover:bg-red-50/50 dark:hover:bg-red-950/30 inline-flex items-center gap-1 transition-colors cursor-pointer"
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
                /* TAB 3: Shared By Me — Empty */
                <div className="flex-1 min-h-[300px] rounded-xl border border-dashed border-border-default bg-surface/60 px-6 py-12 flex flex-col items-center justify-center text-center">
                  <div className="w-11 h-11 rounded-xl border border-border-subtle bg-canvas flex items-center justify-center mb-3.5 text-text-muted">
                    <Share2 size={19} strokeWidth={1.6} />
                  </div>
                  <h2 className="text-sm font-semibold text-text-primary">
                    {t('share.emptySharedByMeTitle')}
                  </h2>
                  <p className="mt-1.5 text-xs text-text-secondary max-w-sm leading-relaxed">
                    {t('share.emptySharedByMeDesc')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsQuickShareOpen(true)}
                    className="mt-4 h-8 px-3.5 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Share2 size={13} />
                    <span>+ {t('share.shareDocBtn')}</span>
                  </button>
                </div>
              ) : (
                /* TAB 3: Shared By Me — Table with Pending/Accepted Status */
                <div className="rounded-xl border border-border-default bg-surface overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-border-subtle bg-canvas/60">
                          <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                            {t('share.colDocument')}
                          </th>
                          <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                            {t('share.colRecipient')}
                          </th>
                          <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                            {t('share.colStatus')}
                          </th>
                          <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                            {t('share.colPermission')}
                          </th>
                          <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                            {t('share.colSharedAt')}
                          </th>
                          <th className="py-2.5 px-4 text-xs font-medium text-text-muted text-right">
                            {t('share.colActions')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle text-sm">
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
                              className="hover:bg-surface-hover/50 transition-colors"
                            >
                              <td className="py-3.5 px-4 max-w-[280px]">
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <div className="mt-0.5 w-8 h-8 rounded-md border border-border-subtle bg-canvas flex items-center justify-center text-text-secondary shrink-0">
                                    <FileText size={15} />
                                  </div>
                                  <div className="min-w-0">
                                    <Link
                                      href={`/documents/${doc.id}`}
                                      className="font-medium text-text-primary hover:text-zinc-950 dark:hover:text-white hover:underline transition-colors truncate block"
                                      title={doc.title}
                                    >
                                      {doc.title}
                                    </Link>
                                    <p className="text-xs text-text-muted truncate mt-0.5">
                                      <span className="uppercase font-mono text-[10px]">
                                        {doc.fileType}
                                      </span>
                                      {' · '}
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
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                    isPending
                                      ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                                      : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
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
                                  className="h-8 px-2.5 rounded-md border border-border-default bg-canvas text-xs font-medium text-text-primary focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 cursor-pointer disabled:opacity-50"
                                >
                                  <option value="learner">{t('share.permLearner')}</option>
                                  <option value="viewer">{t('share.permViewer')}</option>
                                </select>
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap text-xs text-text-secondary tabular-nums">
                                {sharedDate}
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <Link
                                    href={`/documents/${doc.id}`}
                                    className="h-8 px-2.5 rounded-md border border-border-default bg-canvas hover:bg-surface-hover text-xs font-medium text-text-primary inline-flex items-center gap-1.5 transition-colors"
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
                                    className="h-8 px-2.5 rounded-md border border-border-default text-xs font-medium text-text-secondary hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800/60 hover:bg-red-50/50 dark:hover:bg-red-950/30 inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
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
