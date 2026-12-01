import React, { useState } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  RotateCw,
  Clock,
  Layers,
  FileCheck,
} from 'lucide-react';
import type { Summary } from '@/types';
import { SummarySkeleton } from './WorkspaceSkeletons';
import { RichText } from '@/components/common/RichText';

interface SummaryTabProps {
  summary: Summary | null;
  isLoading: boolean;
  onRegenerate: () => void;
  onJumpToPage: (page: number) => void;
}

export const SummaryTab: React.FC<SummaryTabProps> = ({
  summary,
  isLoading,
  onRegenerate,
  onJumpToPage,
}) => {
  const [copied, setCopied] = useState(false);

  if (isLoading) {
    return <SummarySkeleton />;
  }

  if (!summary) {
    return (
      <div className="p-8 text-center flex flex-col items-center justify-center h-full">
        <div className="w-12 h-12 rounded-2xl bg-primary-subtle text-primary flex items-center justify-center mb-3">
          <Sparkles size={24} />
        </div>
        <h4 className="font-semibold text-sm text-text-primary mb-1">Chưa có bản tóm tắt</h4>
        <p className="text-xs text-text-muted max-w-xs mb-4">
          Nhấn nút bên dưới để AI tự động trích xuất các ý chính, thuật ngữ và tạo bản tóm tắt.
        </p>
        <button
          type="button"
          onClick={onRegenerate}
          className="btn btn-cta text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles size={14} />
          <span>Tạo tóm tắt thông minh</span>
        </button>
      </div>
    );
  }

  const handleCopy = () => {
    const textToCopy = `# ${summary.title}\n\n${summary.shortOverview}\n\n## Ý chính:\n${summary.bulletPoints
      .map((b) => `- ${b}`)
      .join('\n')}`;

    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface">
      {/* Top Toolbar */}
      <div className="p-4 border-b border-border-default flex items-center justify-between shrink-0 bg-canvas/40">
        <div className="flex items-center gap-2">
          <span className="file-badge badge-code">AI Generated</span>
          <span className="text-xs text-text-muted flex items-center gap-1">
            <Clock size={12} />
            <span>Đọc ~{summary.estimatedReadingMinutes} phút</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="btn btn-secondary py-1 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            title="Sao chép toàn bộ tóm tắt"
          >
            {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
            <span>{copied ? 'Đã sao chép' : 'Sao chép'}</span>
          </button>

          <button
            type="button"
            onClick={onRegenerate}
            className="btn btn-secondary py-1 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            title="Tạo lại bản tóm tắt mới"
          >
            <RotateCw size={13} />
            <span className="hidden sm:inline">Tạo lại</span>
          </button>
        </div>
      </div>

      {/* Scrollable Summary Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
        {/* Title & Short Overview */}
        <div>
          <h3 className="text-base font-bold text-text-primary tracking-tight mb-2">
            {summary.title}
          </h3>
          <div className="text-text-secondary leading-relaxed bg-primary-subtle/50 p-3.5 rounded-xl border border-primary-200/60 text-xs md:text-sm">
            <RichText content={summary.shortOverview} />
          </div>
        </div>

        {/* Bullet Points */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
            <FileCheck size={14} className="text-primary" />
            <span>Các ý chính quan trọng</span>
          </h4>
          <ul className="space-y-2">
            {summary.bulletPoints.map((point, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-xs text-text-secondary leading-relaxed p-2 rounded-lg hover:bg-canvas transition-colors"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0"></span>
                <RichText content={point} className="flex-1" />
              </li>
            ))}
          </ul>
        </div>

        {/* Key Concepts with Clickable Page References */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
            <Layers size={14} className="text-cta" />
            <span>Thuật ngữ & Khái niệm cốt lõi</span>
          </h4>
          <div className="space-y-2">
            {summary.keyConcepts.map((item, idx) => (
              <div
                key={idx}
                className="p-3 bg-canvas border border-border-default rounded-xl hover:border-primary-300 transition-colors"
              >
                <div className="flex items-center justify-between mb-1">
                  <strong className="text-xs font-semibold text-text-primary">
                    {item.term}
                  </strong>
                  {item.pageReference && (
                    <button
                      type="button"
                      onClick={() => onJumpToPage(item.pageReference!)}
                      className="text-[11px] font-mono text-primary bg-primary-subtle border border-primary-200 px-1.5 py-0.5 rounded hover:bg-primary hover:text-white transition-colors cursor-pointer"
                      title={`Nhảy tới trang ${item.pageReference}`}
                    >
                      [Trang {item.pageReference}]
                    </button>
                  )}
                </div>
                <div className="text-xs text-text-muted leading-relaxed">
                  <RichText content={item.definition} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Keywords */}
        <div className="pt-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted mb-2">
            Từ khóa tra cứu
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {summary.keywords.map((kw, idx) => (
              <span key={idx} className="file-badge badge-code">
                #{kw}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
