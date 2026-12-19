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
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-text-primary">
          {t('admin.docsTitle')}
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          {t('admin.docsSubtitle')}
        </p>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1 max-w-md">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.docsSearchPlaceholder')}
            className="w-full h-9 pl-9 pr-8 rounded-md border border-border-subtle bg-surface-card text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
              aria-label={t('common.close')}
            >
              <X size={14} />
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
                className={`h-9 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer border ${
                  active
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                    : 'bg-surface-card text-text-secondary border-border-subtle hover:text-text-primary hover:bg-surface-hover'
                }`}
              >
                {ft === 'all' ? t('common.all') : ft.toUpperCase()}
              </button>
            );
          })}
        </div>
      </div>

      {/* Documents Table */}
      <div className="rounded-lg border border-border-subtle bg-surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-muted/40">
                <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                  {t('admin.colDocument')}
                </th>
                <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                  {t('admin.colOwner')}
                </th>
                <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                  {t('admin.colSubject')}
                </th>
                <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                  {t('admin.colFormat')}
                </th>
                <th className="py-2.5 px-4 text-xs font-medium text-text-muted">
                  {t('admin.colUploadedAt')}
                </th>
                <th className="py-2.5 px-4 text-xs font-medium text-text-muted text-right">
                  {t('admin.colActions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-sm">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-48 rounded bg-surface-muted" />
                      <div className="mt-1.5 h-3 w-24 rounded bg-surface-muted" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-32 rounded bg-surface-muted" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-28 rounded bg-surface-muted" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-5 w-12 rounded bg-surface-muted" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-20 rounded bg-surface-muted" />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="h-7 w-7 ml-auto rounded bg-surface-muted" />
                    </td>
                  </tr>
                ))
              ) : documents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm text-text-muted">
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

                  return (
                    <tr
                      key={doc.id}
                      className="hover:bg-surface-hover/50 transition-colors"
                    >
                      <td className="py-3 px-4 max-w-[300px]">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface-muted text-text-secondary">
                            <FileText size={14} />
                          </div>
                          <div className="min-w-0">
                            <p
                              className="font-medium text-text-primary truncate"
                              title={doc.title}
                            >
                              {doc.title}
                            </p>
                            <p className="text-xs text-text-muted truncate">
                              {formatFileSize(doc.file_size)}
                              {pageLabel ? ` · ${pageLabel}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 max-w-[200px]">
                        <p className="text-sm text-text-primary truncate">
                          {doc.owner_name}
                        </p>
                        <p className="text-xs text-text-muted truncate">
                          {doc.owner_email}
                        </p>
                      </td>

                      <td className="py-3 px-4 max-w-[180px]">
                        <span className="text-sm text-text-secondary truncate block">
                          {doc.subject_title}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 rounded border border-border-subtle bg-surface-muted/60 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-text-secondary">
                          {doc.file_type}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-xs text-text-secondary tabular-nums">
                        {dateText}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => setPendingDelete(doc)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle px-2.5 py-1.5 text-xs font-medium text-text-secondary hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800/60 hover:bg-red-50/50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                          title={t('common.delete')}
                        >
                          <Trash2 size={13} />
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
