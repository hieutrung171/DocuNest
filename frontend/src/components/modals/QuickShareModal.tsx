'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Search,
  Share2,
  Loader2,
  Eye,
  BookOpen,
  ChevronDown,
  Check,
  CheckCircle2,
} from 'lucide-react';
import { documentsApi, usersApi, resolveMediaUrl } from '@/lib/api';
import { FileTypeVisual } from '@/components/FileTypeVisual';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { getDefaultSharePermission } from '@/lib/clientPreferences';
import type { Document, Subject, SharePermission, UserSearchItem } from '@/types';

interface QuickShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  onSharedSuccess: () => void;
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

export const QuickShareModal: React.FC<QuickShareModalProps> = ({
  isOpen,
  onClose,
  subjects,
  onSharedSuccess,
}) => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const { t } = useLanguage();

  const [ownDocuments, setOwnDocuments] = useState<Document[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [docSearch, setDocSearch] = useState('');
  const [showDocPicker, setShowDocPicker] = useState(false);

  const [userQuery, setUserQuery] = useState('');
  const [suggestions, setSuggestions] = useState<UserSearchItem[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);

  const [permission, setPermission] = useState<SharePermission>('learner');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const docPickerRef = useRef<HTMLDivElement>(null);
  const userDropdownRef = useRef<HTMLDivElement>(null);

  const subjectMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of subjects) {
      map[s.id] = s.title;
    }
    return map;
  }, [subjects]);

  // Fetch user's own documents when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setSelectedDocId('');
    setDocSearch('');
    setShowDocPicker(false);
    setUserQuery('');
    setSuggestions([]);
    setShowUserDropdown(false);
    setPermission(
      user?.preferences?.default_share_permission ?? getDefaultSharePermission()
    );

    let active = true;
    setIsLoadingDocs(true);
    documentsApi
      .getAll()
      .then((docs) => {
        if (active) {
          setOwnDocuments(docs);
          if (docs.length === 1) {
            setSelectedDocId(docs[0].id);
          }
        }
      })
      .catch(() => {
        if (active) setOwnDocuments([]);
      })
      .finally(() => {
        if (active) setIsLoadingDocs(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, user?.preferences?.default_share_permission]);

  // Debounced user search
  useEffect(() => {
    if (!isOpen) return;
    const cleaned = userQuery.trim().replace(/^@+/, '').trim();
    if (!cleaned) {
      setSuggestions([]);
      setIsSearchingUsers(false);
      return;
    }

    let active = true;
    setIsSearchingUsers(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await usersApi.search(cleaned);
        if (active) setSuggestions(res);
      } catch {
        if (active) setSuggestions([]);
      } finally {
        if (active) setIsSearchingUsers(false);
      }
    }, 200);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [userQuery, isOpen]);

  // Outside click handlers
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (docPickerRef.current && !docPickerRef.current.contains(target)) {
        setShowDocPicker(false);
      }
      if (userDropdownRef.current && !userDropdownRef.current.contains(target)) {
        setShowUserDropdown(false);
      }
    };
    if (showDocPicker || showUserDropdown) {
      window.document.addEventListener('mousedown', handleOutside);
    }
    return () => window.document.removeEventListener('mousedown', handleOutside);
  }, [showDocPicker, showUserDropdown]);

  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return ownDocuments;
    return ownDocuments.filter(
      (doc) =>
        doc.title.toLowerCase().includes(q) ||
        doc.originalName.toLowerCase().includes(q) ||
        (subjectMap[doc.subjectId] || '').toLowerCase().includes(q)
    );
  }, [ownDocuments, docSearch, subjectMap]);

  const selectedDoc = useMemo(
    () => ownDocuments.find((d) => d.id === selectedDocId) || null,
    [ownDocuments, selectedDocId]
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = userQuery.trim().replace(/^@+/, '').trim();
    if (!selectedDocId || !cleanUsername) return;

    try {
      setIsSubmitting(true);
      const created = await documentsApi.share(selectedDocId, cleanUsername, permission);
      showToast(t('share.toastShared', { username: created.user.username }), 'success');
      onSharedSuccess();
      onClose();
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsSubmitting(false);
    }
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
                {t('share.quickShareTitle')}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                {t('share.quickShareSubtitle')}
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* 1. Searchable Document Picker */}
          <div ref={docPickerRef} className="relative">
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
              {t('share.selectDocumentLabel')}
            </label>
            <button
              type="button"
              onClick={() => setShowDocPicker((prev) => !prev)}
              disabled={isLoadingDocs}
              className={`w-full h-11 px-3.5 rounded-xl border text-sm text-left flex items-center justify-between gap-2 transition cursor-pointer disabled:opacity-60 ${
                showDocPicker
                  ? 'bg-white dark:bg-zinc-900 border-sky-400 dark:border-sky-500 ring-4 ring-sky-500/10'
                  : 'bg-slate-50/70 dark:bg-zinc-800/60 border-slate-200/80 dark:border-zinc-700 hover:border-slate-300 dark:hover:border-zinc-600'
              }`}
            >
              {isLoadingDocs ? (
                <span className="flex items-center gap-2 text-xs text-slate-400 dark:text-zinc-500">
                  <Loader2 size={14} className="animate-spin" />
                  <span>{t('common.loading')}</span>
                </span>
              ) : selectedDoc ? (
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="px-1.5 py-0.5 rounded-md bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-700 text-[10px] font-mono font-semibold uppercase text-slate-600 dark:text-zinc-300 shrink-0">
                    {selectedDoc.fileType}
                  </span>
                  <span className="text-slate-900 dark:text-zinc-100 font-medium truncate">
                    {selectedDoc.title}
                  </span>
                </span>
              ) : (
                <span className="text-slate-400 dark:text-zinc-500 text-sm truncate">
                  {ownDocuments.length === 0
                    ? t('share.noOwnDocuments')
                    : t('share.selectDocumentPlaceholder')}
                </span>
              )}
              <ChevronDown
                size={15}
                className={`text-slate-400 dark:text-zinc-500 shrink-0 transition-transform ${
                  showDocPicker ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showDocPicker && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 shadow-xl z-40 overflow-hidden">
                {ownDocuments.length > 0 && (
                  <div className="p-2 border-b border-slate-100 dark:border-white/[0.06]">
                    <div className="relative">
                      <Search
                        size={13}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 pointer-events-none"
                      />
                      <input
                        type="text"
                        value={docSearch}
                        onChange={(e) => setDocSearch(e.target.value)}
                        placeholder={t('share.searchDocumentPlaceholder')}
                        className="w-full h-9 pl-8 pr-3 rounded-lg bg-slate-50/70 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-sky-400 focus:ring-4 focus:ring-sky-500/10 transition"
                        autoFocus
                      />
                    </div>
                  </div>
                )}

                <div className="max-h-56 overflow-y-auto py-1">
                  {ownDocuments.length === 0 ? (
                    <div className="px-3 py-5 text-center text-xs text-slate-400 dark:text-zinc-500">
                      {t('share.noOwnDocuments')}
                    </div>
                  ) : filteredDocs.length === 0 ? (
                    <div className="px-3 py-5 text-center text-xs text-slate-400 dark:text-zinc-500">
                      {t('share.noMatchingDocs')}
                    </div>
                  ) : (
                    filteredDocs.map((doc) => {
                      const active = doc.id === selectedDocId;
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => {
                            setSelectedDocId(doc.id);
                            setShowDocPicker(false);
                          }}
                          className={`w-full px-3 py-2 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-sky-50/80 dark:bg-sky-500/10'
                              : 'hover:bg-slate-50 dark:hover:bg-zinc-800/60'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileTypeVisual fileType={doc.fileType} size="sm" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                                {doc.title}
                              </p>
                              {subjectMap[doc.subjectId] && (
                                <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                                  {subjectMap[doc.subjectId]}
                                </p>
                              )}
                            </div>
                          </div>
                          {active && (
                            <Check size={15} className="text-sky-600 dark:text-sky-400 shrink-0" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 2. Recipient @username Autocomplete */}
          <div ref={userDropdownRef} className="relative">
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
                value={userQuery}
                onFocus={() => setShowUserDropdown(true)}
                onChange={(e) => {
                  setUserQuery(e.target.value);
                  setShowUserDropdown(true);
                }}
                placeholder={t('share.searchPlaceholder')}
                autoComplete="off"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-slate-50/70 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-sky-400 dark:focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 transition"
              />
            </div>

            {showUserDropdown && userQuery.trim().replace(/^@+/, '').length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 shadow-xl z-40 max-h-52 overflow-y-auto py-1">
                {isSearchingUsers ? (
                  <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-zinc-400 flex items-center gap-2">
                    <Loader2 size={13} className="animate-spin text-sky-500" />
                    <span>{t('share.searching')}</span>
                  </div>
                ) : suggestions.length === 0 ? (
                  <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-zinc-400">
                    {t('share.noUsersFound')}
                  </div>
                ) : (
                  suggestions.map((u) => {
                    const avatarSrc = resolveMediaUrl(u.avatar_url);
                    const avatarTone = getPastelAvatarClass(u.username || u.name);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setUserQuery(`@${u.username}`);
                          setShowUserDropdown(false);
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
                      >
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
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                            {u.name}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate">
                            @{u.username}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* 3. Permission Cards */}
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

          {/* 4. Footer Actions */}
          <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl bg-white hover:bg-slate-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={
                isSubmitting ||
                !selectedDocId ||
                !userQuery.trim().replace(/^@+/, '')
              }
              className="h-10 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-xs sm:text-sm font-medium shadow-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Share2 size={14} />
              )}
              <span>
                {isSubmitting ? t('share.sharingBtn') : t('share.shareBtn')}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
