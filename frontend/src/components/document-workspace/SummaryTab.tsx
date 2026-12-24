'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  RotateCw,
  Layers,
  FileCheck,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import type { Summary } from '@/types';
import { aiApi } from '@/lib/api';
import { SummarySkeleton } from './WorkspaceSkeletons';
import { RichText } from '@/components/common/RichText';
import { useLanguage } from '@/contexts/LanguageContext';

interface SummaryTabProps {
  summary: Summary | null;
  isLoading: boolean;
  onRegenerate: () => void;
  onJumpToPage: (page: number) => void;
  hideToolbarAndTitle?: boolean;
  readOnly?: boolean;
}

export const SummaryTab: React.FC<SummaryTabProps> = ({
  summary,
  isLoading,
  onRegenerate,
  onJumpToPage,
  hideToolbarAndTitle = false,
  readOnly = false,
}) => {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [expandedTerm, setExpandedTerm] = useState<string | null>(null);
  const [deepDives, setDeepDives] = useState<Record<string, string>>({});
  const [loadingTerm, setLoadingTerm] = useState<string | null>(null);
  const [errorByTerm, setErrorByTerm] = useState<Record<string, string>>({});

  if (isLoading) {
    return <SummarySkeleton />;
  }

  if (!summary) {
    return (
      <div className="p-8 text-center flex flex-col items-center justify-center h-full">
        <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 flex items-center justify-center mb-3">
          <Sparkles size={24} />
        </div>
        <h4 className="font-semibold text-sm text-text-primary mb-1">{t('documents.noSummaryTitle')}</h4>
        <p className="text-xs text-text-muted max-w-xs mb-4">
          {readOnly ? t('share.viewerReadOnlySummary') : t('documents.noSummaryDesc')}
        </p>
        {!readOnly && (
          <button
            type="button"
            onClick={onRegenerate}
            className="btn btn-cta text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles size={14} />
            <span>{t('documents.generateSummary')}</span>
          </button>
        )}
      </div>
    );
  }

  const handleCopy = () => {
    const textToCopy = [
      `# ${summary.title}`,
      '',
      summary.shortOverview,
      '',
      `## ${t('documents.keyPoints')}`,
      ...summary.bulletPoints.map((b, i) => `${i + 1}. ${b}`),
      ...(summary.keyConcepts.length > 0
        ? [
            '',
            `## ${t('documents.keyConcepts')}`,
            ...summary.keyConcepts.map(
              (c) => `- **${c.term}**: ${c.definition}${c.details ? `\n  ${c.details}` : ''}`
            ),
          ]
        : []),
    ].join('\n');

    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fetchDeepDive = async (term: string) => {
    if (!summary) return;
    setErrorByTerm((prev) => {
      const next = { ...prev };
      delete next[term];
      return next;
    });
    try {
      setLoadingTerm(term);
      const res = await aiApi.explainTopic(summary.documentId, term);
      setDeepDives((prev) => ({ ...prev, [term]: res.explanation }));
    } catch (err) {
      setErrorByTerm((prev) => ({
        ...prev,
        [term]:
          err instanceof Error
            ? err.message
            : t('documents.analysisFailed'),
      }));
    } finally {
      setLoadingTerm(null);
    }
  };

  const handleToggleConcept = (term: string, hasBuiltInDetails: boolean) => {
    if (expandedTerm === term) {
      setExpandedTerm(null);
      return;
    }
    setExpandedTerm(term);
    // Nếu bản tóm tắt cũ chưa có `details` sẵn và chưa tải deep-dive -> tự gọi AI phân tích ngay!
    if (!readOnly && !hasBuiltInDetails && !deepDives[term] && loadingTerm !== term) {
      void fetchDeepDive(term);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface">
      {/* Top Toolbar */}
      {!hideToolbarAndTitle && (
        <div className="px-4 py-2.5 border-b border-border-default flex items-center justify-between gap-2 shrink-0 bg-canvas/40">
          <h3 className="text-sm font-bold text-text-primary tracking-tight truncate">
            {summary.title}
          </h3>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="btn btn-secondary py-1 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              title={t('documents.copySummaryTooltip')}
            >
              {copied ? <Check size={13} className="text-sky-500" /> : <Copy size={13} />}
              <span>{copied ? t('common.copied') : t('common.copy')}</span>
            </button>

            {!readOnly && (
              <button
                type="button"
                onClick={onRegenerate}
                className="btn btn-secondary py-1 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                title={t('documents.regenerate')}
              >
                <RotateCw size={13} />
                <span className="hidden sm:inline">{t('documents.regenerate')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scrollable Summary Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6 text-sm">
        {/* 1. Short Overview */}
        <section className="space-y-2.5">
          <div className="text-text-secondary leading-relaxed bg-slate-50 dark:bg-zinc-800/50 p-4 rounded-r-xl border-l-4 border-sky-500 text-sm">
            <RichText content={summary.shortOverview} />
          </div>
        </section>

        {/* 2. Key Bullet Points (Numbered, Spacious & Scannable) */}
        <section className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
            <FileCheck size={14} className="text-primary" />
            <span>{t('documents.keyPoints')} ({summary.bulletPoints.length})</span>
          </h4>
          <ol className="space-y-2">
            {summary.bulletPoints.map((point, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 text-xs sm:text-[13px] text-text-secondary leading-relaxed p-3 rounded-xl bg-canvas/70 border border-border-subtle"
              >
                <span className="w-5 h-5 rounded-full bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <RichText content={point} className="flex-1 min-w-0" />
              </li>
            ))}
          </ol>
        </section>

        {/* 3. Clickable Expandable Algorithms & Key Concepts */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
              <Layers size={14} className="text-cta" />
              <span>{t('documents.keyConcepts')} ({summary.keyConcepts.length})</span>
            </h4>
            <span className="text-[11px] text-text-muted">{t('documents.clickForDetails')}</span>
          </div>

          <div className="space-y-2.5">
            {summary.keyConcepts.map((item, idx) => {
              const isExpanded = expandedTerm === item.term;
              const isFetching = loadingTerm === item.term;
              const deepDiveText = deepDives[item.term];
              const termError = errorByTerm[item.term];
              const hasDetails = Boolean(item.details && item.details.trim());

              return (
                <div
                  key={idx}
                  className={`rounded-xl border transition-all overflow-hidden ${
                    isExpanded
                      ? 'bg-surface border-sky-300 shadow-xs'
                      : 'bg-canvas border-border-default hover:border-sky-300'
                  }`}
                >
                  {/* Clickable Card Header */}
                  <button
                    type="button"
                    onClick={() => handleToggleConcept(item.term, hasDetails)}
                    className="w-full text-left p-3.5 cursor-pointer flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="text-xs sm:text-[13px] font-semibold text-text-primary">
                          {item.term}
                        </strong>
                        {item.pageReference && (
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              onJumpToPage(item.pageReference!);
                            }}
                            className="text-[10px] font-mono text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 border border-sky-200 px-1.5 py-0.5 rounded hover:bg-sky-700 hover:text-white transition-colors"
                            title={t('quiz.pageNumber', { page: item.pageReference })}
                          >
                            {t('quiz.pageNumber', { page: item.pageReference })}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-text-muted leading-relaxed">
                        <RichText content={item.definition} />
                      </div>
                    </div>

                    <span className="p-1 rounded-md text-text-muted shrink-0 mt-0.5">
                      {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </span>
                  </button>

                  {/* Expanded Detail & Live AI Deep-Dive Area */}
                  {isExpanded && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-border-subtle space-y-3 bg-canvas/30">
                      {/* Built-in summary details if available */}
                      {hasDetails && !deepDiveText && (
                        <div className="text-xs sm:text-[13px] text-text-secondary leading-relaxed">
                          <RichText content={item.details!} />
                        </div>
                      )}

                      {/* Live AI deep-dive loading */}
                      {isFetching && (
                        <div className="flex items-center gap-2 py-2 text-xs text-sky-700 dark:text-sky-300 font-medium">
                          <Loader2 size={14} className="animate-spin" />
                          <span>{t('documents.loadingDeepDive')}</span>
                        </div>
                      )}

                      {/* Live AI deep-dive error */}
                      {termError && (
                        <div className="p-2.5 rounded-lg bg-status-danger-bg border border-red-200 text-xs text-status-danger flex items-center gap-2">
                          <AlertCircle size={14} className="shrink-0" />
                          <span>{termError}</span>
                        </div>
                      )}

                      {/* Live AI deep-dive full Markdown result */}
                      {deepDiveText && (
                        <div className="p-3.5 rounded-lg bg-surface border border-border-default text-xs sm:text-[13px] text-text-secondary leading-relaxed space-y-2">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300 flex items-center gap-1">
                            <Sparkles size={11} />
                            <span>{t('documents.deepDiveLabel')}</span>
                          </div>
                          <RichText content={deepDiveText} />
                        </div>
                      )}

                      {/* Trigger button for deeper RAG analysis */}
                      {!isFetching && !deepDiveText && (
                        <button
                          type="button"
                          onClick={() => void fetchDeepDive(item.term)}
                          className="btn btn-secondary py-1.5 px-3 text-xs inline-flex items-center gap-1.5 text-sky-700 dark:text-sky-300 border-sky-200 hover:bg-sky-50 dark:bg-sky-500/10 cursor-pointer"
                        >
                          <Sparkles size={13} />
                          <span>{t('documents.deepDiveLabel')}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
