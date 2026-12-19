'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Search,
  Share2,
  Loader2,
  Eye,
  BookOpen,
  FileText,
  ChevronDown,
  Check,
} from 'lucide-react';
import { documentsApi, usersApi, resolveMediaUrl } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Document, Subject, SharePermission, UserSearchItem } from '@/types';

interface QuickShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  onSharedSuccess: () => void;
}

export const QuickShareModal: React.FC<QuickShareModalProps> = ({
  isOpen,
  onClose,
  subjects,
  onSharedSuccess,
}) => {
  const { showToast } = useToast();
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
    setPermission('learner');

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
  }, [isOpen]);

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
        className="w-full max-w-lg rounded-xl border border-border-default bg-surface shadow-2xl overflow-visible"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border-subtle flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Share2 size={16} className="text-primary shrink-0" />
              <h2 className="text-base font-semibold text-text-primary">
                {t('share.quickShareTitle')}
              </h2>
            </div>
            <p className="mt-1 text-xs text-text-secondary">
              {t('share.quickShareSubtitle')}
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* 1. Searchable Document Picker */}
          <div ref={docPickerRef} className="relative">
            <label className="block text-xs font-medium text-text-secondary mb-1.5">
              {t('share.selectDocumentLabel')}
            </label>
            <button
              type="button"
              onClick={() => setShowDocPicker((prev) => !prev)}
              disabled={isLoadingDocs}
              className="w-full h-10 px-3 rounded-md border border-border-default bg-canvas text-sm text-left flex items-center justify-between gap-2 hover:border-primary/60 focus:outline-none focus:border-primary transition-colors cursor-pointer disabled:opacity-60"
            >
              {isLoadingDocs ? (
                <span className="flex items-center gap-2 text-xs text-text-muted">
                  <Loader2 size={13} className="animate-spin" />
                  <span>{t('common.loading')}</span>
                </span>
              ) : selectedDoc ? (
                <span className="flex items-center gap-2 min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-surface border border-border-subtle text-[10px] font-mono uppercase text-text-secondary shrink-0">
                    {selectedDoc.fileType}
                  </span>
                  <span className="text-text-primary font-medium truncate">
                    {selectedDoc.title}
                  </span>
                </span>
              ) : (
                <span className="text-text-muted text-sm truncate">
                  {ownDocuments.length === 0
                    ? t('share.noOwnDocuments')
                    : t('share.selectDocumentPlaceholder')}
                </span>
              )}
              <ChevronDown
                size={15}
                className={`text-text-muted shrink-0 transition-transform ${
                  showDocPicker ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showDocPicker && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-lg border border-border-default bg-surface shadow-xl z-40 overflow-hidden">
                {ownDocuments.length > 0 && (
                  <div className="p-2 border-b border-border-subtle">
                    <div className="relative">
                      <Search
                        size={13}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
                      />
                      <input
                        type="text"
                        value={docSearch}
                        onChange={(e) => setDocSearch(e.target.value)}
                        placeholder={t('share.searchDocumentPlaceholder')}
                        className="w-full h-8 pl-8 pr-3 rounded-md border border-border-subtle bg-canvas text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary"
                        autoFocus
                      />
                    </div>
                  </div>
                )}

                <div className="max-h-52 overflow-y-auto py-1">
                  {ownDocuments.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-text-muted">
                      {t('share.noOwnDocuments')}
                    </div>
                  ) : filteredDocs.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-text-muted">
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
                          className={`w-full px-3 py-2 flex items-center justify-between gap-2.5 text-left hover:bg-surface-hover transition-colors cursor-pointer ${
                            active ? 'bg-primary-subtle/50' : ''
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText size={14} className="text-text-muted shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-text-primary truncate">
                                {doc.title}
                              </p>
                              <p className="text-[11px] text-text-muted truncate">
                                <span className="uppercase font-mono text-[10px]">
                                  {doc.fileType}
                                </span>
                                {subjectMap[doc.subjectId]
                                  ? ` · ${subjectMap[doc.subjectId]}`
                                  : ''}
                              </p>
                            </div>
                          </div>
                          {active && (
                            <Check size={14} className="text-primary shrink-0" />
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
            <label className="block text-xs font-medium text-text-secondary mb-1.5">
              {t('share.searchLabel')}
            </label>
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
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
                className="w-full h-10 pl-9 pr-3 rounded-md border border-border-default bg-canvas text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary transition-colors"
              />
            </div>

            {showUserDropdown && userQuery.trim().replace(/^@+/, '').length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-lg border border-border-default bg-surface shadow-xl z-40 max-h-52 overflow-y-auto py-1">
                {isSearchingUsers ? (
                  <div className="px-3 py-2.5 text-xs text-text-muted flex items-center gap-2">
                    <Loader2 size={13} className="animate-spin" />
                    <span>{t('share.searching')}</span>
                  </div>
                ) : suggestions.length === 0 ? (
                  <div className="px-3 py-2.5 text-xs text-text-muted">
                    {t('share.noUsersFound')}
                  </div>
                ) : (
                  suggestions.map((u) => {
                    const avatarSrc = resolveMediaUrl(u.avatar_url);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setUserQuery(`@${u.username}`);
                          setShowUserDropdown(false);
                        }}
                        className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-surface-hover transition-colors cursor-pointer"
                      >
                        {avatarSrc ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={avatarSrc}
                            alt={u.name}
                            className="w-7 h-7 rounded-full object-cover border border-border-subtle shrink-0"
                          />
                        ) : (
                          <div
                            className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[11px] font-semibold shrink-0"
                            style={{ backgroundColor: u.avatar_color || '#0D9488' }}
                          >
                            {(u.name || 'U').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-text-primary truncate">
                            {u.name}
                          </p>
                          <p className="text-[11px] font-mono text-text-muted truncate">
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

          {/* 3. Permission Picker */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-text-secondary">
              {t('share.permissionLabel')}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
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
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer space-y-1 ${
                      active
                        ? 'border-primary bg-primary-subtle/50'
                        : 'border-border-default bg-canvas hover:bg-surface-hover'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
                      <Icon
                        size={13}
                        className={active ? 'text-primary' : 'text-text-muted'}
                      />
                      <span>{opt.label}</span>
                    </div>
                    <p className="text-[11px] text-text-muted leading-snug">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 rounded-md border border-border-default bg-canvas hover:bg-surface-hover text-xs font-medium text-text-secondary transition-colors cursor-pointer"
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
              className="h-9 px-4 rounded-md bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Share2 size={13} />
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
