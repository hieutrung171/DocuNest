import React from 'react';
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  HelpCircle,
  BookOpen,
  Share2,
  Trash2,
} from 'lucide-react';
import type { Document, DocumentFileType, DocumentAIStatus } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';

interface DocumentCardProps {
  document: Document;
  subjectName?: string;
  isSelected?: boolean;
  onOpenDetails?: (doc: Document) => void;
  onOpenWorkspace?: (doc: Document) => void;
  onStartQuiz?: (doc: Document) => void;
  onOpenSummary?: (doc: Document) => void;
  onShareDocument?: (doc: Document) => void;
  onDeleteDocument?: (doc: Document) => void;
}

const fileTypeConfig: Record<
  DocumentFileType,
  { label: string; badgeClass: string; colorClass: string }
> = {
  pdf: { label: 'PDF', badgeClass: 'badge-pdf', colorClass: 'text-file-pdf' },
  docx: { label: 'DOCX', badgeClass: 'badge-doc', colorClass: 'text-file-doc' },
  pptx: { label: 'PPTX', badgeClass: 'badge-ppt', colorClass: 'text-file-ppt' },
  txt: { label: 'TXT', badgeClass: 'badge-code', colorClass: 'text-file-code' },
  md: { label: 'MD', badgeClass: 'badge-code', colorClass: 'text-file-code' },
  image: { label: 'IMG', badgeClass: 'badge-img', colorClass: 'text-file-img' },
};

function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export const DocumentCard: React.FC<DocumentCardProps> = ({
  document,
  subjectName,
  isSelected = false,
  onOpenDetails,
  onOpenWorkspace,
  onStartQuiz,
  onOpenSummary,
  onShareDocument,
  onDeleteDocument,
}) => {
  const { lang, t } = useLanguage();
  const fileConfig = fileTypeConfig[document.fileType] || fileTypeConfig.pdf;

  const renderAIStatusBadge = (status: DocumentAIStatus, progress: number) => {
    switch (status) {
      case 'ready':
      case 'uploaded':
        return null;
      case 'extracting':
      case 'summarizing':
      case 'embedding':
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cta bg-cta-50 dark:bg-orange-950/40 border border-cta-200 dark:border-orange-900 px-2 py-0.5 rounded-full">
            <Clock size={12} className="animate-spin" />
            <span>Đang xử lý ({progress}%)</span>
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-status-danger bg-status-danger-bg border border-red-200 px-2 py-0.5 rounded-full">
            <AlertCircle size={12} />
            <span>Thất bại</span>
          </span>
        );
    }
  };

  return (
    <div
      onClick={() => onOpenDetails?.(document)}
      onDoubleClick={() => onOpenWorkspace?.(document)}
      className={`dms-file-card group relative bg-surface dark:bg-zinc-900/60 rounded-xl p-4 flex flex-col justify-between transition-all duration-fast cursor-pointer border ${
        isSelected
          ? 'border-zinc-900 dark:border-zinc-200 ring-1 ring-zinc-900/15 dark:ring-zinc-200/20'
          : 'border-border-default dark:border-white/[0.06] hover:border-border-strong dark:hover:border-white/[0.12]'
      }`}
    >
      {/* Top Preview Block */}
      <div>
        <div className="dms-file-preview h-28 bg-canvas dark:bg-zinc-800/40 rounded-lg flex items-center justify-center relative overflow-hidden mb-3 border border-border-subtle dark:border-white/[0.05] group-hover:bg-zinc-100/80 dark:group-hover:bg-zinc-800/65 transition-colors">
          <FileText size={44} className={fileConfig.colorClass} strokeWidth={1.5} />
          <span className={`absolute top-2.5 right-2.5 file-badge ${fileConfig.badgeClass}`}>
            {fileConfig.label}
          </span>
        </div>

        {/* Subject Tag */}
        {subjectName && (
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate mb-1">
            {subjectName}
          </div>
        )}

        {/* File Name */}
        <h4
          className="text-sm font-semibold text-text-primary truncate mb-1"
          title={document.title || document.originalName}
        >
          {document.title || document.originalName}
        </h4>

        {/* File Size & Meta */}
        <div className="text-xs text-text-muted flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-3">
          <span className="font-mono">{formatBytes(document.fileSize)}</span>
          {document.metadata?.pageCount && (
            <>
              <span>•</span>
              <span>{document.metadata.pageCount} {t('common.pages')}</span>
            </>
          )}
          <span>•</span>
          <span>{new Date(document.createdAt).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}</span>
        </div>
      </div>

      {/* Bottom Actions — Guaranteed Single Line */}
      <div
        className="pt-2.5 border-t border-border-subtle dark:border-white/[0.06] flex items-center justify-between gap-2 flex-nowrap"
        onClick={(e) => e.stopPropagation()}
      >
        {renderAIStatusBadge(document.aiStatus, document.processingProgress) || (
          onOpenWorkspace ? (
            <button
              type="button"
              onClick={() => onOpenWorkspace(document)}
              className="text-xs font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <BookOpen size={13} className="shrink-0" />
              <span>{t('documents.openOriginal')}</span>
            </button>
          ) : (
            <span />
          )
        )}

        <div className="flex items-center gap-0.5 shrink-0">
          {document.aiStatus === 'ready' && onOpenSummary && (
            <button
              type="button"
              onClick={() => onOpenSummary(document)}
              title={t('nav.summaries')}
              className="btn-icon p-1.5 text-zinc-400 hover:text-text-primary hover:bg-surface-hover rounded-md cursor-pointer"
            >
              <Sparkles size={14} />
            </button>
          )}
          {document.aiStatus === 'ready' && onStartQuiz && (
            <button
              type="button"
              onClick={() => onStartQuiz(document)}
              title={t('documents.tabQuiz')}
              className="btn-icon p-1.5 text-zinc-400 hover:text-text-primary hover:bg-surface-hover rounded-md cursor-pointer"
            >
              <HelpCircle size={14} />
            </button>
          )}
          {onShareDocument && (
            <button
              type="button"
              onClick={() => onShareDocument(document)}
              title={t('share.buttonLabel')}
              className="btn-icon p-1.5 text-zinc-400 hover:text-text-primary hover:bg-surface-hover rounded-md cursor-pointer"
            >
              <Share2 size={14} />
            </button>
          )}
          {onDeleteDocument && (
            <button
              type="button"
              onClick={() => onDeleteDocument(document)}
              title="Xóa tài liệu"
              className="btn-icon p-1.5 text-text-muted hover:text-status-danger hover:bg-status-danger-bg rounded-md cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
