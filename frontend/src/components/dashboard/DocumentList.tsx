import React from 'react';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  FileSearch,
  UploadCloud,
  Sparkles,
  HelpCircle,
  FolderOpen,
  BookOpen,
  Share2,
  Trash2,
} from 'lucide-react';
import type { Document, Subject, DocumentFileType } from '@/types';
import { DocumentCard } from './DocumentCard';
import { EmptyState } from '../common/EmptyState';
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

const fileBadgeClasses: Record<DocumentFileType, string> = {
  pdf: 'badge-pdf',
  docx: 'badge-doc',
  pptx: 'badge-ppt',
  txt: 'badge-code',
  md: 'badge-code',
  image: 'badge-img',
};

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
  const { t } = useLanguage();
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

  // 3. Grid Mode (max 4-5 cols on desktop so cards breathe comfortably)
  if (viewMode === 'grid') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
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
    <div className="dms-table-container">
      <table className="dms-file-table">
        <thead>
          <tr>
            <th className="w-12 text-center">Định dạng</th>
            <th>Tên tài liệu</th>
            <th>Môn học</th>
            <th>Dung lượng</th>
            <th className="text-right">Hành động</th>
          </tr>
        </thead>
        <tbody>
          {documents.map((doc) => {
            const subjectName = getSubjectName(doc.subjectId) || 'Chung';
            const badgeClass = fileBadgeClasses[doc.fileType] || 'badge-pdf';
            const isSelected = selectedDocumentId === doc.id;

            return (
              <tr
                key={doc.id}
                onClick={() => onSelectDocument?.(doc)}
                className={`group cursor-pointer ${isSelected ? 'bg-zinc-100/70 dark:bg-zinc-800/70' : ''}`}
              >
                {/* Format Badge */}
                <td className="text-center">
                  <span className={`file-badge ${badgeClass}`}>
                    {doc.fileType.toUpperCase()}
                  </span>
                </td>

                {/* Title */}
                <td>
                  <div className="font-semibold text-text-primary text-sm line-clamp-1">
                    {doc.title || doc.originalName}
                  </div>
                  <div className="text-[11px] text-text-muted">
                    {doc.metadata?.pageCount ? `${doc.metadata.pageCount} trang • ` : ''}
                    Cập nhật {new Date(doc.createdAt).toLocaleDateString('vi-VN')}
                  </div>
                </td>

                {/* Subject Name */}
                <td>
                  <span className="text-xs font-medium text-text-secondary">
                    {subjectName}
                  </span>
                </td>

                {/* File Size */}
                <td className="font-mono text-xs text-text-muted">
                  {formatBytes(doc.fileSize)}
                </td>

                {/* Actions */}
                <td className="text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1">
                    {onOpenWorkspace && (
                      <button
                        type="button"
                        onClick={() => onOpenWorkspace(doc)}
                        className="btn-icon p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        title="Mở không gian học tập"
                      >
                        <BookOpen size={14} />
                      </button>
                    )}
                    {doc.aiStatus === 'ready' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenSummary?.(doc)}
                          className="btn-icon p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          title={t('nav.summaries')}
                        >
                          <Sparkles size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartQuiz?.(doc)}
                          className="btn-icon p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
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
                        className="btn-icon p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        title={t('share.buttonLabel')}
                      >
                        <Share2 size={14} />
                      </button>
                    )}
                    {onDeleteDocument && (
                      <button
                        type="button"
                        onClick={() => onDeleteDocument(doc)}
                        className="btn-icon p-1.5 text-text-muted hover:text-status-danger hover:bg-status-danger-bg"
                        title="Xóa tài liệu"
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
  );
};
