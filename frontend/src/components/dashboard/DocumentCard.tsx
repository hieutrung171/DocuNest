import React from 'react';
import {
  Clock,
  AlertCircle,
  Sparkles,
  HelpCircle,
  BookOpen,
  Share2,
  Trash2,
} from 'lucide-react';
import type { Document, DocumentAIStatus } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  FileTypeVisual,
  getFileThumbnailFrameClasses,
} from '@/components/FileTypeVisual';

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
  const thumbnailFrameClass = getFileThumbnailFrameClasses(document.fileType);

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
      className={`dms-file-card group relative bg-white dark:bg-zinc-900 rounded-2xl p-4 flex flex-col justify-between shadow-sm transition-all duration-200 cursor-pointer border ${
        isSelected
          ? 'border-sky-500 dark:border-sky-400 ring-1 ring-sky-500/20 dark:ring-sky-400/25'
          : 'border-slate-200/70 dark:border-white/[0.06] hover:shadow-md hover:border-slate-300/90 dark:hover:border-white/[0.14]'
      }`}
    >
      {/* Top Thumbnail Preview Block (Format-Tinted Pastel + Subtle Dot Grid + Stylized Mini Sheet) */}
      <div>
        <div
          className={`dms-file-preview h-[116px] rounded-xl flex items-center justify-center relative overflow-hidden mb-3.5 border transition-colors duration-300 ${thumbnailFrameClass}`}
        >
          {/* Subtle Dot-Grid Depth Texture */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 text-slate-900/[0.055] dark:text-white/[0.05] [mask-image:radial-gradient(ellipse_at_center,black_45%,transparent_95%)]"
            style={{
              backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)',
              backgroundSize: '12px 12px',
            }}
          />

          <FileTypeVisual
            fileType={document.fileType}
            size="md"
            interactiveHover
            className="relative z-10"
          />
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
          <span className="font-mono tabular-nums">
            {formatBytes(document.fileSize)}
          </span>
          {document.metadata?.pageCount && (
            <>
              <span>•</span>
              <span className="tabular-nums">
                {document.metadata.pageCount} {t('common.pages')}
              </span>
            </>
          )}
          <span>•</span>
          <span className="tabular-nums">
            {new Date(document.createdAt).toLocaleDateString(
              lang === 'en' ? 'en-US' : 'vi-VN'
            )}
          </span>
        </div>
      </div>

      {/* Bottom Actions — Guaranteed Single Line */}
      <div
        className="pt-2.5 border-t border-border-subtle dark:border-white/[0.06] flex items-center justify-between gap-2 flex-nowrap"
        onClick={(e) => e.stopPropagation()}
      >
        {renderAIStatusBadge(document.aiStatus, document.processingProgress) ||
          (onOpenWorkspace ? (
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
          ))}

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
              title={t('common.delete')}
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
