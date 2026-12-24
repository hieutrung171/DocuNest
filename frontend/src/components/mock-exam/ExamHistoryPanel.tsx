'use client';

import React, { useMemo, useState } from 'react';
import {
  Clock,
  Eye,
  History,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { getSubjectColor } from '@/lib/subjectColors';
import type { MockExamAttemptSummary, Subject } from '@/types';

interface ExamHistoryPanelProps {
  attempts: MockExamAttemptSummary[];
  subjects: Subject[];
  isLoading: boolean;
  reviewingId: string | null;
  retryingId: string | null;
  onReview: (attempt: MockExamAttemptSummary) => void;
  onRetryWrong: (attempt: MockExamAttemptSummary) => void;
  onRetake: (attempt: MockExamAttemptSummary) => void;
  onRequestDelete: (attempt: MockExamAttemptSummary) => void;
  onGoCreate: () => void;
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDateTime(iso: string, lang: 'vi' | 'en'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const datePart = d.toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString(lang === 'en' ? 'en-US' : 'vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart} · ${timePart}`;
}

export const ExamHistoryPanel: React.FC<ExamHistoryPanelProps> = ({
  attempts,
  subjects,
  isLoading,
  reviewingId,
  retryingId,
  onReview,
  onRetryWrong,
  onRetake,
  onRequestDelete,
  onGoCreate,
}) => {
  const { lang, t } = useLanguage();
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const subjectColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of subjects) {
      map[String(s.id)] = getSubjectColor(s);
    }
    return map;
  }, [subjects]);

  // Unique subject options combining existing subjects and historical subject names
  const filterSubjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of subjects) {
      map.set(String(s.id), s.title);
    }
    for (const a of attempts) {
      if (a.subjectId && !map.has(String(a.subjectId))) {
        map.set(String(a.subjectId), a.subjectName);
      }
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [attempts, subjects]);

  const filteredAttempts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attempts.filter((item) => {
      if (
        subjectFilter !== 'all' &&
        String(item.subjectId ?? '') !== String(subjectFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return item.subjectName.toLowerCase().includes(q);
    });
  }, [attempts, searchQuery, subjectFilter]);

  const kpiStats = useMemo(() => {
    const total = attempts.length;
    if (total === 0) {
      return { total: 0, avgScore: 0, bestScore: 0 };
    }
    const sum = attempts.reduce((acc, a) => acc + a.score, 0);
    const best = attempts.reduce((max, a) => Math.max(max, a.score), 0);
    return {
      total,
      avgScore: Number((sum / total).toFixed(1)),
      bestScore: Number(best.toFixed(1)),
    };
  }, [attempts]);

  if (isLoading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06]"
            />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06]" />
      </div>
    );
  }

  if (attempts.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 shadow-sm px-6 py-16 flex flex-col items-center justify-center text-center">
        <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400 border border-sky-100 dark:border-sky-500/20 flex items-center justify-center mb-4">
          <History size={22} strokeWidth={1.75} />
        </div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
          {t('quiz.mockHistoryEmptyTitle')}
        </h2>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-zinc-400 max-w-sm leading-relaxed">
          {t('quiz.mockHistoryEmptyDesc')}
        </p>
        <button
          type="button"
          onClick={onGoCreate}
          className="mt-5 h-10 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs sm:text-sm font-medium shadow-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus size={15} />
          <span>{t('quiz.mockHistoryEmptyCta')}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 1. Compact KPI Strip (3 white rounded-2xl cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] p-5 shadow-sm flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              {t('quiz.mockHistoryKpiTotal')}
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50 leading-none">
              {kpiStats.total}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400 flex items-center justify-center shrink-0">
            <History size={18} />
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] p-5 shadow-sm flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              {t('quiz.mockHistoryKpiAvg')}
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50 leading-none">
              {kpiStats.avgScore.toFixed(1)}
              <span className="text-sm font-medium text-slate-400 dark:text-zinc-500 ml-1">
                / 10
              </span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <TrendingUp size={18} />
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] p-5 shadow-sm flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              {t('quiz.mockHistoryKpiBest')}
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50 leading-none">
              {kpiStats.bestScore.toFixed(1)}
              <span className="text-sm font-medium text-slate-400 dark:text-zinc-500 ml-1">
                / 10
              </span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Trophy size={18} />
          </div>
        </div>
      </div>

      {/* 2. Filter Bar (Search + Subject Dropdown) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-sm">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('quiz.mockHistorySearchPlaceholder')}
            className="w-full h-10 pl-9 pr-8 rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 shadow-sm text-xs sm:text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-sky-400 dark:focus:border-sky-500 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={t('common.close')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-zinc-500 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="h-10 px-3.5 rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 shadow-sm text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-200 cursor-pointer focus:outline-none focus:border-sky-400 dark:focus:border-sky-500 sm:min-w-[200px]"
        >
          <option value="all">{t('quiz.mockHistoryAllSubjects')}</option>
          {filterSubjects.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.title}
            </option>
          ))}
        </select>
      </div>

      {/* 3. History List Card */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm overflow-hidden">
        {filteredAttempts.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-slate-500 dark:text-zinc-400">
            {t('quiz.mockHistoryNoMatch')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {filteredAttempts.map((item) => {
              const pct =
                item.totalQuestions > 0
                  ? Math.round((item.correctCount / item.totalQuestions) * 100)
                  : 0;
              const scoreBadgeClass =
                pct >= 80
                  ? 'bg-sky-50 text-sky-700 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25'
                  : pct >= 50
                    ? 'bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25'
                    : 'bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25';

              const dotColor =
                (item.subjectId && subjectColorMap[String(item.subjectId)]) ||
                getSubjectColor({ id: item.subjectId, name: item.subjectName });
              const isOpeningReview = reviewingId === item.id;
              const isOpeningRetry = retryingId === item.id;
              const wrongCount = Math.max(0, item.totalQuestions - item.correctCount);

              return (
                <div
                  key={item.id}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  {/* Left: Subject Dot + Name + Retry Badge + Date/Time */}
                  <div className="min-w-0 flex items-start gap-3">
                    <span
                      className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: dotColor }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                          {item.subjectName}
                        </h3>
                        {item.isRetry && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/70 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/25 shrink-0">
                            {t('quiz.mockRetryHistoryBadge')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums mt-0.5">
                        {formatDateTime(item.createdAt, lang)}
                      </p>
                    </div>
                  </div>

                  {/* Middle: Score Badge + Correct/Total + Duration + Difficulty Dots */}
                  <div className="flex flex-wrap items-center gap-3 lg:gap-4">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums border ${scoreBadgeClass}`}
                    >
                      <span>{item.score.toFixed(1)}/10</span>
                      <span className="opacity-70 font-semibold">({pct}%)</span>
                    </span>

                    <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200 tabular-nums">
                      {item.correctCount}/{item.totalQuestions}
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                      <Clock size={12} className="shrink-0" />
                      <span>{formatDuration(item.timeSpentSeconds)}</span>
                    </span>

                    {/* Difficulty Breakdown Dots: sky (easy) / indigo (medium) / amber (hard) */}
                    <div
                      className="inline-flex items-center gap-2.5 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100/90 text-slate-700 border border-slate-200/70 dark:bg-zinc-800/80 dark:text-zinc-300 dark:border-zinc-700/70 tabular-nums"
                      title={`${t('quiz.easy')}: ${item.difficultyBreakdown.easy} · ${t('quiz.medium')}: ${item.difficultyBreakdown.medium} · ${t('quiz.hard')}: ${item.difficultyBreakdown.hard}`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                        <span>{item.difficultyBreakdown.easy}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                        <span>{item.difficultyBreakdown.medium}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        <span>{item.difficultyBreakdown.hard}</span>
                      </span>
                    </div>
                  </div>

                  {/* Right: Retry Wrong / Review / Retake / Delete Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {wrongCount > 0 && (
                      <button
                        type="button"
                        disabled={reviewingId !== null || retryingId !== null}
                        onClick={() => onRetryWrong(item)}
                        className="h-8 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-zinc-950 text-xs font-medium shadow-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isOpeningRetry ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <RefreshCw size={12} />
                        )}
                        <span>{t('quiz.mockRetryWrongShort', { count: wrongCount })}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={reviewingId !== null || retryingId !== null}
                      onClick={() => onReview(item)}
                      className="h-8 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isOpeningReview ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Eye size={13} />
                      )}
                      <span>{t('quiz.mockHistoryReviewBtn')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRetake(item)}
                      className="h-8 px-3 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RotateCcw size={13} />
                      <span>{t('quiz.mockHistoryRetakeBtn')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRequestDelete(item)}
                      title={t('common.delete')}
                      aria-label={t('common.delete')}
                      className="h-8 w-8 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 hover:border-rose-300 dark:hover:border-rose-500/40 hover:bg-rose-50/60 dark:hover:bg-rose-500/10 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
