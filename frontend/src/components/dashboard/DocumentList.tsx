import React from 'react';
import {
  FileSearch,
  UploadCloud,
  Sparkles,
  HelpCircle,
  FolderOpen,
  BookOpen,
  Share2,
  Trash2,
} from 'lucide-react';
import type { Document, Subject } from '@/types';
import { DocumentCard } from './DocumentCard';
import { EmptyState } from '../common/EmptyState';
import { FileTypeVisual } from '@/components/FileTypeVisual';
import { useLanguage } from '@/contexts/LanguageContext';

interface DocumentListProps {
  documents: Document[];
  subjects: Subject[];
  viewMode: 'grid' | 'list';
  selectedDocumentId?: string | null;
  onOpenUpload: () => void;
  onOpenCreateSubject: () => void;
  onSelectDocument?: (doc: Document) => void;
  onOpenWorkspace?: (doc: Document) => void;
  onStartQuiz?: (doc: Document) => void;
  onOpenSummary?: (doc: Document) => void;
  onShareDocument?: (doc: Document) => void;
  onDeleteDocument?: (doc: Document) => void;
  hasSubjects: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export const DocumentList: React.FC<DocumentListProps> = ({
  documents,
  subjects,
  viewMode,
  selectedDocumentId,
  onOpenUpload,
  onOpenCreateSubject,
  onSelectDocument,
  onOpenWorkspace,
  onStartQuiz,
  onOpenSummary,
  onShareDocument,
  onDeleteDocument,
  hasSubjects,
}) => {
  const { lang, t } = useLanguage();
  const getSubjectName = (subjectId: string) => {
    const sub = subjects.find((s) => s.id === subjectId);
    return sub ? sub.title : undefined;
  };

  // 1. Empty State if no subjects exist yet
  if (!hasSubjects) {
    return (
      <EmptyState
        icon={FolderOpen}
        title={t('subjects.createTitle')}
        description={t('documents.noSubjectWarning')}
        actionLabel={t('subjects.createButton')}
        onAction={onOpenCreateSubject}
      />
    );
  }

  // 2. Empty State if subjects exist but no documents match
  if (documents.length === 0) {
    return (
      <EmptyState
        icon={FileSearch}
        title={t('dashboard.emptyDocsTitle')}
        description={t('dashboard.emptyDocsDesc')}
        actionLabel={t('dashboard.emptyDocsAction')}
        onAction={onOpenUpload}
        actionIcon={UploadCloud}
      />
    );
  }

  // 3. Grid Mode (responsive 4-column expansion on wide screens)
  if (viewMode === 'grid') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {documents.map((doc) => (
          <DocumentCard
            key={doc.id}
            document={doc}
            subjectName={getSubjectName(doc.subjectId)}
            isSelected={selectedDocumentId === doc.id}
            onOpenDetails={onSelectDocument}
            onOpenWorkspace={onOpenWorkspace}
            onStartQuiz={onStartQuiz}
            onOpenSummary={onOpenSummary}
            onShareDocument={onShareDocument}
            onDeleteDocument={onDeleteDocument}
          />
        ))}
      </div>
    );
  }

  // 4. Table / List Mode
  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 dark:border-white/[0.06] bg-slate-50/70 dark:bg-zinc-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              <th className="py-3 px-5">{t('admin.colDocument')}</th>
              <th className="py-3 px-4">{t('admin.colSubject')}</th>
              <th className="py-3 px-4">
                {lang === 'en' ? 'Size' : 'Dung lượng'}
              </th>
              <th className="py-3 px-5 text-right">{t('admin.colActions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {documents.map((doc) => {
              const subjectName =
                getSubjectName(doc.subjectId) ||
                (lang === 'en' ? 'General' : 'Chung');
              const isSelected = selectedDocumentId === doc.id;

              return (
                <tr
                  key={doc.id}
                  onClick={() => onSelectDocument?.(doc)}
                  onDoubleClick={() => onOpenWorkspace?.(doc)}
                  className={`group cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-sky-50/70 dark:bg-sky-500/10'
                      : 'hover:bg-slate-50/80 dark:hover:bg-zinc-800/40'
                  }`}
                >
                  {/* Mini FileTypeVisual + Title */}
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <FileTypeVisual fileType={doc.fileType} size="sm" />
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-zinc-100 text-sm truncate">
                          {doc.title || doc.originalName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums mt-0.5">
                          {doc.metadata?.pageCount
                            ? `${doc.metadata.pageCount} ${t('common.pages')} · `
                            : ''}
                          {new Date(doc.createdAt).toLocaleDateString(
                            lang === 'en' ? 'en-US' : 'vi-VN'
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Subject Name */}
                  <td className="py-3.5 px-4">
                    <span className="text-xs font-medium text-slate-600 dark:text-zinc-300">
                      {subjectName}
                    </span>
                  </td>

                  {/* File Size */}
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">
                    {formatBytes(doc.fileSize)}
                  </td>

                  {/* Actions */}
                  <td
                    className="py-3.5 px-5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-1">
                      {onOpenWorkspace && (
                        <button
                          type="button"
                          onClick={() => onOpenWorkspace(doc)}
                          className="btn-icon p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                          title={t('documents.openOriginal')}
                        >
                          <BookOpen size={14} />
                        </button>
                      )}
                      {doc.aiStatus === 'ready' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenSummary?.(doc)}
                            className="btn-icon p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                            title={t('nav.summaries')}
                          >
                            <Sparkles size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartQuiz?.(doc)}
                            className="btn-icon p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                            title={t('documents.tabQuiz')}
                          >
                            <HelpCircle size={14} />
                          </button>
                        </>
                      )}
                      {onShareDocument && (
                        <button
                          type="button"
                          onClick={() => onShareDocument(doc)}
                          className="btn-icon p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                          title={t('share.buttonLabel')}
                        >
                          <Share2 size={14} />
                        </button>
                      )}
                      {onDeleteDocument && (
                        <button
                          type="button"
                          onClick={() => onDeleteDocument(doc)}
                          className="btn-icon p-1.5 rounded-lg text-slate-400 hover:text-status-danger hover:bg-status-danger-bg cursor-pointer"
                          title={t('common.delete')}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
