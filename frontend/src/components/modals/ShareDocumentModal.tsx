'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  Search,
  Share2,
  Trash2,
  Loader2,
  Eye,
  BookOpen,
  CheckCircle2,
} from 'lucide-react';
import { documentsApi, usersApi, resolveMediaUrl } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { getDefaultSharePermission } from '@/lib/clientPreferences';
import type { DocumentShareItem, SharePermission, UserSearchItem } from '@/types';

interface ShareDocumentModalProps {
  isOpen: boolean;
  document: { id: string; title: string } | null;
  onClose: () => void;
}

const PASTEL_AVATAR_STYLES = [
  'bg-sky-100 text-sky-700 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25',
  'bg-indigo-100 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25',
  'bg-amber-100 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25',
  'bg-violet-100 text-violet-700 border-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/25',
  'bg-rose-100 text-rose-700 border-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25',
  'bg-slate-100 text-slate-700 border-slate-200/70 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
] as const;

function getInitials(name: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'U';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getPastelAvatarClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return PASTEL_AVATAR_STYLES[hash % PASTEL_AVATAR_STYLES.length];
}

export const ShareDocumentModal: React.FC<ShareDocumentModalProps> = ({
  isOpen,
  document,
  onClose,
}) => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const { t } = useLanguage();

  const [query, setQuery] = useState('');
  const [permission, setPermission] = useState<SharePermission>('learner');
  const [suggestions, setSuggestions] = useState<UserSearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  const [shares, setShares] = useState<DocumentShareItem[]>([]);
  const [isLoadingShares, setIsLoadingShares] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mutatingShareId, setMutatingShareId] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchShares = useCallback(async () => {
    if (!document) return;
    setIsLoadingShares(true);
    try {
      const list = await documentsApi.listShares(document.id);
      setShares(list);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsLoadingShares(false);
    }
  }, [document, showToast, t]);

  useEffect(() => {
    if (isOpen && document) {
      setQuery('');
      setSuggestions([]);
      setShowDropdown(false);
      setPermission(
        user?.preferences?.default_share_permission ?? getDefaultSharePermission()
      );
      void fetchShares();
    }
  }, [isOpen, document, fetchShares, user?.preferences?.default_share_permission]);

  // Debounced user search autocomplete
  useEffect(() => {
    if (!isOpen) return;
    const cleaned = query.trim().replace(/^@+/, '').trim();
    if (!cleaned) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    let active = true;
    setIsSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await usersApi.search(cleaned);
        if (active) {
          const sharedIds = new Set(shares.map((s) => s.user.id));
          setSuggestions(res.filter((u) => !sharedIds.has(u.id)));
        }
      } catch {
        if (active) setSuggestions([]);
      } finally {
        if (active) setIsSearching(false);
      }
    }, 200);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, isOpen, shares]);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    if (showDropdown) {
      window.document.addEventListener('mousedown', onOutsideClick);
    }
    return () => window.document.removeEventListener('mousedown', onOutsideClick);
  }, [showDropdown]);

  if (!isOpen || !document) return null;

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = query.trim().replace(/^@+/, '').trim();
    if (!cleanUsername) return;

    try {
      setIsSubmitting(true);
      const created = await documentsApi.share(document.id, cleanUsername, permission);
      setShares((prev) => [created, ...prev]);
      setQuery('');
      setSuggestions([]);
      setShowDropdown(false);
      showToast(t('share.toastShared', { username: created.user.username }), 'success');
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdatePermission = async (
    shareItem: DocumentShareItem,
    nextPerm: SharePermission
  ) => {
    if (shareItem.permission === nextPerm) return;
    try {
      setMutatingShareId(shareItem.id);
      const updated = await documentsApi.updateShare(
        document.id,
        shareItem.id,
        nextPerm
      );
      setShares((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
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

  const handleRevoke = async (shareItem: DocumentShareItem) => {
    try {
      setMutatingShareId(shareItem.id);
      await documentsApi.deleteShare(document.id, shareItem.id);
      setShares((prev) => prev.filter((item) => item.id !== shareItem.id));
      showToast(t('share.toastRevoked'), 'success');
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setMutatingShareId(null);
    }
  };

  const renderAvatar = (u: {
    name: string;
    username?: string;
    avatar_url?: string | null;
  }) => {
    const avatarSrc = resolveMediaUrl(u.avatar_url);
    const avatarTone = getPastelAvatarClass(u.username || u.name);
    return (
      <div
        className={`w-8 h-8 rounded-full border flex items-center justify-center text-[11px] font-bold overflow-hidden shrink-0 ${avatarTone}`}
      >
        {avatarSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarSrc}
            alt={u.name}
            className="w-full h-full object-cover"
          />
        ) : (
          getInitials(u.name)
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-2xl overflow-visible"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-white/[0.06] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Share2 size={17} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100 leading-snug">
                {t('share.modalTitle')}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400 line-clamp-2">
                {t('share.modalSubtitle', { title: document.title })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:text-zinc-500 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Invite Form */}
        <form
          onSubmit={handleShare}
          className="p-6 border-b border-slate-100 dark:border-white/[0.06] space-y-4"
        >
          {/* @username Autocomplete Input */}
          <div className="relative" ref={dropdownRef}>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
              {t('share.searchLabel')}
            </label>
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 pointer-events-none"
              />
              <input
                type="text"
                value={query}
                onFocus={() => setShowDropdown(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowDropdown(true);
                }}
                placeholder={t('share.searchPlaceholder')}
                className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-slate-50/70 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-sky-400 dark:focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 transition"
                autoComplete="off"
              />
            </div>

            {showDropdown && query.trim().replace(/^@+/, '').length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 shadow-xl z-40 max-h-56 overflow-y-auto py-1">
                {isSearching ? (
                  <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-zinc-400 flex items-center gap-2">
                    <Loader2 size={13} className="animate-spin text-sky-500" />
                    <span>{t('share.searching')}</span>
                  </div>
                ) : suggestions.length === 0 ? (
                  <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-zinc-400">
                    {t('share.noUsersFound')}
                  </div>
                ) : (
                  suggestions.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setQuery(`@${u.username}`);
                        setShowDropdown(false);
                      }}
                      className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
                    >
                      {renderAvatar(u)}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                          {u.name}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate">
                          @{u.username}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Permission Cards */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
              {t('share.permissionLabel')}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  {
                    value: 'learner' as const,
                    label: t('share.permLearner'),
                    desc: t('share.permLearnerDesc'),
                    icon: BookOpen,
                  },
                  {
                    value: 'viewer' as const,
                    label: t('share.permViewer'),
                    desc: t('share.permViewerDesc'),
                    icon: Eye,
                  },
                ]
              ).map((opt) => {
                const Icon = opt.icon;
                const active = permission === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPermission(opt.value)}
                    className={`relative p-3.5 rounded-xl border text-left transition-all cursor-pointer space-y-1.5 ${
                      active
                        ? 'bg-sky-50/70 border-sky-500 ring-1 ring-sky-500/20 dark:bg-sky-500/10 dark:border-sky-400'
                        : 'bg-slate-50/60 dark:bg-zinc-800/40 border-slate-200/80 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    {active && (
                      <CheckCircle2
                        size={15}
                        className="absolute top-3 right-3 text-sky-600 dark:text-sky-400"
                      />
                    )}
                    <div className="flex items-center gap-2 pr-5 text-xs font-semibold text-slate-900 dark:text-zinc-100">
                      <Icon
                        size={14}
                        className={
                          active
                            ? 'text-sky-600 dark:text-sky-400'
                            : 'text-slate-400 dark:text-zinc-500'
                        }
                      />
                      <span>{opt.label}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Form Action Row */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl bg-white hover:bg-slate-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !query.trim().replace(/^@+/, '')}
              className="h-10 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-xs sm:text-sm font-medium shadow-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            >
              {isSubmitting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Share2 size={14} />
              )}
              <span>{isSubmitting ? t('share.sharingBtn') : t('share.shareBtn')}</span>
            </button>
          </div>
        </form>

        {/* People With Access List */}
        <div className="p-6 space-y-3">
          <p className="text-xs font-semibold text-slate-600 dark:text-zinc-400">
            {t('share.peopleWithAccess', { count: shares.length })}
          </p>

          {isLoadingShares ? (
            <div className="py-6 flex items-center justify-center text-xs text-slate-500 dark:text-zinc-400 gap-2">
              <Loader2 size={14} className="animate-spin text-sky-500" />
              <span>{t('common.loading')}</span>
            </div>
          ) : shares.length === 0 ? (
            <div className="py-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-800/30 text-xs text-slate-500 dark:text-zinc-400">
              {t('share.emptyShares')}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.06] max-h-56 overflow-y-auto -mx-1 px-1">
              {shares.map((item) => {
                const isBusy = mutatingShareId === item.id;
                const isPending = item.status === 'pending';
                return (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {renderAvatar(item.user)}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                            {item.user.name}
                          </p>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 border ${
                              isPending
                                ? 'bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25'
                                : 'bg-sky-50 text-sky-700 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25'
                            }`}
                          >
                            {isPending
                              ? t('share.statusPending')
                              : t('share.statusAccepted')}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate">
                          @{item.user.username}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        value={item.permission}
                        disabled={isBusy}
                        onChange={(e) =>
                          void handleUpdatePermission(
                            item,
                            e.target.value as SharePermission
                          )
                        }
                        className="h-8 px-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-800/60 text-xs font-medium text-slate-700 dark:text-zinc-200 focus:outline-none focus:border-sky-400 dark:focus:border-sky-500 cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        <option value="learner">{t('share.permLearner')}</option>
                        <option value="viewer">{t('share.permViewer')}</option>
                      </select>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRevoke(item)}
                        title={isPending ? t('share.cancelInvite') : t('share.removeAccess')}
                        className="h-8 w-8 rounded-xl border border-slate-200/80 dark:border-zinc-700 bg-white dark:bg-zinc-900 flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-500/40 hover:bg-rose-50/60 dark:hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
