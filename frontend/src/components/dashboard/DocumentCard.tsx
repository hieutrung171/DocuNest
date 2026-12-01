import React from 'react';
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  HelpCircle,
  BookOpen,
  Trash2,
} from 'lucide-react';
import type { Document, DocumentFileType, DocumentAIStatus } from '@/types';

interface DocumentCardProps {
  document: Document;
  subjectName?: string;
  isSelected?: boolean;
  onOpenDetails?: (doc: Document) => void;
  onOpenWorkspace?: (doc: Document) => void;
  onStartQuiz?: (doc: Document) => void;
  onOpenSummary?: (doc: Document) => void;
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
  onDeleteDocument,
}) => {
  const fileConfig = fileTypeConfig[document.fileType] || fileTypeConfig.pdf;

  const renderAIStatusBadge = (status: DocumentAIStatus, progress: number) => {
    switch (status) {
      case 'ready':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
            <CheckCircle2 size={12} />
            <span>AI Sẵn sàng</span>
          </span>
        );
      case 'extracting':
      case 'summarizing':
      case 'embedding':
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cta bg-cta-50 dark:bg-orange-950/40 border border-cta-200 dark:border-orange-900 px-2 py-0.5 rounded-full">
            <Clock size={12} className="animate-spin" />
            <span>Đang xử lý AI ({progress}%)</span>
          </span>
        );
      case 'uploaded':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted bg-canvas border border-border-default px-2 py-0.5 rounded-full">
            <Clock size={12} />
            <span>Đã lưu tệp</span>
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
      className={`dms-file-card group relative bg-surface rounded-xl p-4 flex flex-col justify-between transition-all duration-fast shadow-xs hover:shadow-md cursor-pointer border ${
        isSelected
          ? 'border-primary ring-2 ring-primary/20'
          : 'border-border-default hover:border-primary-400'
      }`}
    >
      {/* Top Preview Block */}
      <div>
        <div className="dms-file-preview h-28 bg-canvas rounded-lg flex items-center justify-center relative overflow-hidden mb-3 border border-border-subtle group-hover:bg-primary-subtle/40 transition-colors">
          <FileText size={44} className={fileConfig.colorClass} strokeWidth={1.5} />
          <span className={`absolute top-2.5 right-2.5 file-badge ${fileConfig.badgeClass}`}>
            {fileConfig.label}
          </span>
          {onOpenWorkspace && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenWorkspace(document);
              }}
              className="absolute bottom-2 left-2.5 px-2.5 py-1 rounded-lg bg-surface/95 border border-border-default text-[11px] font-semibold text-primary hover:bg-primary hover:text-white hover:border-primary shadow-xs inline-flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all cursor-pointer"
              title="Mở không gian đọc & học AI"
            >
              <BookOpen size={12} />
              <span>Mở học</span>
            </button>
          )}
        </div>

        {/* Subject Tag */}
        {subjectName && (
          <div className="text-[11px] font-semibold text-primary truncate mb-1">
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
              <span>{document.metadata.pageCount} trang</span>
            </>
          )}
          <span>•</span>
          <span>{new Date(document.createdAt).toLocaleDateString('vi-VN')}</span>
        </div>
      </div>

      {/* Bottom Status & Actions */}
      <div className="pt-2.5 border-t border-border-subtle flex items-center justify-between gap-2">
        {renderAIStatusBadge(document.aiStatus, document.processingProgress)}

        <div
          className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
          onClick={(e) => e.stopPropagation()}
        >
          {document.aiStatus === 'ready' && onOpenSummary && (
            <button
              type="button"
              onClick={() => onOpenSummary(document)}
              title="Xem tóm tắt AI"
              className="btn-icon p-1.5 text-primary hover:bg-primary-subtle rounded-md cursor-pointer"
            >
              <Sparkles size={14} />
            </button>
          )}
          {document.aiStatus === 'ready' && onStartQuiz && (
            <button
              type="button"
              onClick={() => onStartQuiz(document)}
              title="Làm bài trắc nghiệm"
              className="btn-icon p-1.5 text-cta hover:bg-cta-subtle rounded-md cursor-pointer"
            >
              <HelpCircle size={14} />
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
