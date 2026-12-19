'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { X, Search, Share2, Trash2, Loader2, Eye, BookOpen } from 'lucide-react';
import { documentsApi, usersApi, resolveMediaUrl } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';
import type { DocumentShareItem, SharePermission, UserSearchItem } from '@/types';

interface ShareDocumentModalProps {
  isOpen: boolean;
  document: { id: string; title: string } | null;
  onClose: () => void;
}

export const ShareDocumentModal: React.FC<ShareDocumentModalProps> = ({
  isOpen,
  document,
  onClose,
}) => {
  const { showToast } = useToast();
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
      setPermission('learner');
      void fetchShares();
    }
  }, [isOpen, document, fetchShares]);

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
    avatar_url?: string | null;
    avatar_color?: string;
  }) => {
    const avatarSrc = resolveMediaUrl(u.avatar_url);
    if (avatarSrc) {
      return (
        <img
          src={avatarSrc}
          alt={u.name}
          className="w-8 h-8 rounded-full object-cover shrink-0 border border-border-subtle"
        />
      );
    }
    return (
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold shrink-0"
        style={{ backgroundColor: u.avatar_color || '#0D9488' }}
      >
        {(u.name || 'U').charAt(0).toUpperCase()}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-border-default bg-surface shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border-subtle flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Share2 size={16} className="text-primary shrink-0" />
              <h2 className="text-base font-semibold text-text-primary">
                {t('share.modalTitle')}
              </h2>
            </div>
            <p className="mt-1 text-xs text-text-secondary line-clamp-2">
              {t('share.modalSubtitle', { title: document.title })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Invite Form */}
        <form onSubmit={handleShare} className="p-5 border-b border-border-subtle space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            {/* Autocomplete Input */}
            <div className="relative flex-1" ref={dropdownRef}>
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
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
                className="w-full h-9 pl-8 pr-3 rounded-md border border-border-default bg-canvas text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary transition-colors"
                autoComplete="off"
              />

              {showDropdown && query.trim().replace(/^@+/, '').length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 rounded-lg border border-border-default bg-surface shadow-lg z-30 max-h-56 overflow-y-auto py-1">
                  {isSearching ? (
                    <div className="px-3 py-2.5 text-xs text-text-muted flex items-center gap-2">
                      <Loader2 size={13} className="animate-spin" />
                      <span>{t('share.searching')}</span>
                    </div>
                  ) : suggestions.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs text-text-muted">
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
                        className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-surface-hover transition-colors cursor-pointer"
                      >
                        {renderAvatar(u)}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-text-primary truncate">
                            {u.name}
                          </p>
                          <p className="text-[11px] font-mono text-text-muted truncate">
                            @{u.username}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Permission Select */}
            <select
              value={permission}
              onChange={(e) => setPermission(e.target.value as SharePermission)}
              aria-label={t('share.permissionLabel')}
              className="h-9 px-2.5 rounded-md border border-border-default bg-canvas text-xs font-medium text-text-primary focus:outline-none focus:border-primary cursor-pointer"
            >
              <option value="learner">{t('share.permLearner')}</option>
              <option value="viewer">{t('share.permViewer')}</option>
            </select>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || !query.trim().replace(/^@+/, '')}
              className="h-9 px-4 rounded-md bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              {isSubmitting ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Share2 size={13} />
              )}
              <span>{isSubmitting ? t('share.sharingBtn') : t('share.shareBtn')}</span>
            </button>
          </div>

          <p className="text-[11px] text-text-muted flex items-center gap-1.5">
            {permission === 'learner' ? (
              <BookOpen size={12} className="text-primary shrink-0" />
            ) : (
              <Eye size={12} className="text-text-muted shrink-0" />
            )}
            <span>
              {permission === 'learner'
                ? t('share.permLearnerDesc')
                : t('share.permViewerDesc')}
            </span>
          </p>
        </form>

        {/* People With Access List */}
        <div className="p-5 space-y-3">
          <p className="text-xs font-semibold text-text-secondary">
            {t('share.peopleWithAccess', { count: shares.length })}
          </p>

          {isLoadingShares ? (
            <div className="py-6 flex items-center justify-center text-xs text-text-muted gap-2">
              <Loader2 size={14} className="animate-spin" />
              <span>{t('common.loading')}</span>
            </div>
          ) : shares.length === 0 ? (
            <div className="py-6 text-center rounded-lg border border-dashed border-border-default text-xs text-text-muted">
              {t('share.emptyShares')}
            </div>
          ) : (
            <div className="divide-y divide-border-subtle max-h-60 overflow-y-auto -mx-1 px-1">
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
                          <p className="text-xs font-medium text-text-primary truncate">
                            {item.user.name}
                          </p>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 border ${
                              isPending
                                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                                : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                            }`}
                          >
                            {isPending
                              ? t('share.statusPending')
                              : t('share.statusAccepted')}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-text-muted truncate">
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
                        className="h-7 px-2 rounded-md border border-border-subtle bg-canvas text-[11px] font-medium text-text-secondary focus:outline-none focus:border-primary cursor-pointer disabled:opacity-50"
                      >
                        <option value="learner">{t('share.permLearner')}</option>
                        <option value="viewer">{t('share.permViewer')}</option>
                      </select>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRevoke(item)}
                        title={isPending ? t('share.cancelInvite') : t('share.removeAccess')}
                        className="h-7 w-7 rounded-md border border-border-subtle flex items-center justify-center text-text-muted hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800/60 hover:bg-red-50/50 dark:hover:bg-red-950/30 transition-colors cursor-pointer disabled:opacity-50"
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
