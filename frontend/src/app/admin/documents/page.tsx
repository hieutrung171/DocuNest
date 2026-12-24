'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Search, Trash2, FileText, X } from 'lucide-react';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { adminApi } from '@/lib/api';
import type { AdminDocumentItem } from '@/types';

const FILE_TYPES = ['all', 'pdf', 'docx', 'pptx', 'txt', 'md'] as const;
type FileTypeFilter = (typeof FILE_TYPES)[number];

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

function getFormatBadgeStyle(fileType: string): {
  badge: string;
  iconBox: string;
} {
  const norm = (fileType || '').toLowerCase().replace(/^\./, '').trim();
  switch (norm) {
    case 'pdf':
      return {
        badge:
          'bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25',
        iconBox:
          'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
      };
    case 'docx':
    case 'doc':
      return {
        badge:
          'bg-sky-50 text-sky-700 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25',
        iconBox: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
      };
    case 'pptx':
    case 'ppt':
      return {
        badge:
          'bg-orange-50 text-orange-700 border-orange-200/70 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/25',
        iconBox:
          'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300',
      };
    case 'md':
      return {
        badge:
          'bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25',
        iconBox:
          'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
      };
    default:
      return {
        badge:
          'bg-slate-100 text-slate-700 border-slate-200/70 dark:bg-zinc-800 dark:text-zinc-300 dark:border-white/[0.08]',
        iconBox:
          'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300',
      };
  }
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminDocumentsPage() {
  const { showToast } = useToast();
  const { lang, t } = useLanguage();

  const [documents, setDocuments] = useState<AdminDocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [fileType, setFileType] = useState<FileTypeFilter>('all');

  const [pendingDelete, setPendingDelete] = useState<AdminDocumentItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Sync optional `?type=pdf` query param when navigated from Admin Overview chart
  useEffect(() => {
    try {
      const param = new URLSearchParams(window.location.search)
        .get('type')
        ?.toLowerCase();
      if (param && (FILE_TYPES as readonly string[]).includes(param)) {
        setFileType(param as FileTypeFilter);
      }
    } catch {
      // Ignore URL parsing issues
    }
  }, []);

  const fetchDocuments = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await adminApi.listDocuments({
        search: search.trim() || undefined,
        fileType: fileType === 'all' ? undefined : fileType,
      });
      setDocuments(list);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsLoading(false);
    }
  }, [search, fileType, showToast, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchDocuments();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [fetchDocuments]);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      setIsDeleting(true);
      await adminApi.deleteDocument(pendingDelete.id);
      setDocuments((prev) => prev.filter((doc) => doc.id !== pendingDelete.id));
      showToast(t('admin.toastDocDeleted'), 'success');
      setPendingDelete(null);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="w-full max-w-none space-y-5 pb-12">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
          {t('admin.docsTitle')}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
          {t('admin.docsSubtitle')}
        </p>
      </div>

      {/* Filter Bar Card */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.docsSearchPlaceholder')}
            className="w-full h-9 pl-9 pr-8 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-zinc-800/70 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400 transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-zinc-500 dark:hover:text-zinc-200 cursor-pointer"
              aria-label={t('common.close')}
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {FILE_TYPES.map((ft) => {
            const active = fileType === ft;
            return (
              <button
                key={ft}
                type="button"
                onClick={() => setFileType(ft)}
                className={`h-9 px-3 rounded-xl text-xs transition-colors cursor-pointer border ${
                  active
                    ? 'bg-sky-50 text-sky-700 border-sky-200/80 font-semibold dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30'
                    : 'bg-slate-50/70 text-slate-600 border-slate-200/70 font-medium hover:bg-slate-100 hover:text-slate-900 dark:bg-zinc-800/60 dark:text-zinc-400 dark:border-white/[0.06] dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                }`}
              >
                {ft === 'all' ? t('common.all') : ft.toUpperCase()}
              </button>
            );
          })}
        </div>
      </div>

      {/* Documents Table Card */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-white/[0.06] bg-slate-50/70 dark:bg-zinc-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                <th className="py-3 px-6">{t('admin.colDocument')}</th>
                <th className="py-3 px-4">{t('admin.colOwner')}</th>
                <th className="py-3 px-4">{t('admin.colSubject')}</th>
                <th className="py-3 px-4">{t('admin.colFormat')}</th>
                <th className="py-3 px-4">{t('admin.colUploadedAt')}</th>
                <th className="py-3 px-6 text-right">{t('admin.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-xs">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-zinc-800" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 w-48 rounded bg-slate-100 dark:bg-zinc-800" />
                          <div className="h-3 w-24 rounded bg-slate-100 dark:bg-zinc-800" />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-32 rounded bg-slate-100 dark:bg-zinc-800" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-28 rounded bg-slate-100 dark:bg-zinc-800" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-5 w-14 rounded-md bg-slate-100 dark:bg-zinc-800" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-20 rounded bg-slate-100 dark:bg-zinc-800" />
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <div className="h-7 w-16 ml-auto rounded-lg bg-slate-100 dark:bg-zinc-800" />
                    </td>
                  </tr>
                ))
              ) : documents.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 px-6 text-center text-sm text-slate-500 dark:text-zinc-400"
                  >
                    {t('admin.emptyDocs')}
                  </td>
                </tr>
              ) : (
                documents.map((doc) => {
                  const dateText = new Date(doc.created_at).toLocaleDateString(
                    lang === 'vi' ? 'vi-VN' : 'en-US',
                    { day: '2-digit', month: '2-digit', year: 'numeric' }
                  );
                  const pageLabel =
                    doc.page_count && doc.page_count > 0
                      ? lang === 'vi'
                        ? `${doc.page_count} trang`
                        : `${doc.page_count} pages`
                      : null;
                  const fmtStyles = getFormatBadgeStyle(doc.file_type);
                  const ownerTone = getPastelAvatarClass(
                    doc.owner_email || doc.owner_id
                  );

                  return (
                    <tr
                      key={doc.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-6 max-w-[320px]">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${fmtStyles.iconBox}`}
                          >
                            <FileText size={15} />
                          </div>
                          <div className="min-w-0">
                            <p
                              className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate"
                              title={doc.title}
                            >
                              {doc.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-zinc-400 truncate tabular-nums">
                              {formatFileSize(doc.file_size)}
                              {pageLabel ? ` · ${pageLabel}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-[220px]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-7 h-7 rounded-full border flex items-center justify-center text-[10px] font-bold shrink-0 ${ownerTone}`}
                          >
                            {getInitials(doc.owner_name)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800 dark:text-zinc-100 truncate">
                              {doc.owner_name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                              {doc.owner_email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-[180px]">
                        <span className="text-xs font-medium text-slate-600 dark:text-zinc-300 truncate block">
                          {doc.subject_title}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${fmtStyles.badge}`}
                        >
                          {doc.file_type}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                        {dateText}
                      </td>

                      <td className="py-3.5 px-6 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => setPendingDelete(doc)}
                          className="inline-flex items-center gap-1.5 h-7 rounded-lg border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 px-2.5 text-[11px] font-medium text-slate-600 dark:text-zinc-300 hover:text-rose-600 dark:hover:text-rose-300 hover:border-rose-300 dark:hover:border-rose-500/40 hover:bg-rose-50/60 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title={t('common.delete')}
                        >
                          <Trash2 size={12} />
                          <span>{t('common.delete')}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirm Delete Modal */}
      <ConfirmModal
        isOpen={Boolean(pendingDelete)}
        onCancel={() => {
          if (!isDeleting) setPendingDelete(null);
        }}
        onConfirm={() => void handleConfirmDelete()}
        title={t('admin.confirmDeleteDocTitle')}
        description={
          pendingDelete
            ? t('admin.confirmDeleteDocDesc', {
                title: pendingDelete.title,
                email: pendingDelete.owner_email,
              })
            : ''
        }
        confirmLabel={t('common.delete')}
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
