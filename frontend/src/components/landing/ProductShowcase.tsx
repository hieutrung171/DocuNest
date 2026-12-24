'use client';

import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  FileText,
  Flame,
  MessageSquare,
  Play,
  Timer,
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

const modes = [
  { key: 'rag', label: 'feat4Title', icon: MessageSquare },
  { key: 'exam', label: 'feat3Title', icon: ClipboardList },
  { key: 'summary', label: 'feat2Title', icon: BookOpen },
  { key: 'focus', label: 'previewNavStudy', icon: Timer },
] as const;

export type PreviewMode = (typeof modes)[number]['key'];

export function ProductShowcase({
  mode,
  select,
}: {
  mode: PreviewMode;
  select: (mode: PreviewMode) => void;
}) {
  const { t } = useLanguage();
  const reduced = useReducedMotion();
  const [sourceOpen, setSourceOpen] = useState(true);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [goalChecked, setGoalChecked] = useState(true);

  const panelClass =
    'rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900';
  const actionChipClass =
    'inline-flex items-center gap-2 rounded-xl border border-sky-200/80 bg-sky-50/90 hover:bg-sky-100/80 px-3 py-2 text-xs font-semibold text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:hover:bg-sky-500/20 dark:text-sky-300 transition-colors cursor-pointer';

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;

  return (
    <section
      id="workspace-preview"
      className="scroll-mt-20 mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24"
    >
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.9fr] lg:gap-12">
        {/* Left Column: Title + Segmented Vertical Tabs */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            {t('landing.previewNavStudy')}
          </p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
            {t('landing.previewHeading')}
          </h2>
          <p className="mt-2.5 text-sm leading-6 text-slate-500 dark:text-zinc-400">
            {t('landing.featuresSubtitle')}
          </p>

          <div className="mt-6 flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1.5 dark:border-white/[0.06] dark:bg-zinc-900/90 lg:flex-col">
            {modes.map(({ key, label, icon: Icon }) => {
              const isActive = mode === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => select(key)}
                  className={`relative flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'text-slate-900 dark:text-zinc-50'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="landing-mode"
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 32,
                        duration: reduced ? 0 : undefined,
                      }}
                      className="absolute inset-0 rounded-xl border border-slate-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-zinc-800"
                    />
                  )}
                  <Icon
                    size={16}
                    className={`relative shrink-0 ${
                      isActive
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-slate-400 dark:text-zinc-500'
                    }`}
                  />
                  <span className="relative font-medium">{t(`landing.${label}`)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Clean Single-Border Interactive Preview */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-zinc-900">
          <div className="min-h-[340px] bg-slate-50/70 p-5 dark:bg-zinc-950/70 sm:p-7 flex flex-col">
            {/* Mockup Window Header */}
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-200/80 pb-3 dark:border-white/[0.06]">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-zinc-300 min-w-0">
                <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" />
                <FileText size={14} className="text-slate-400 shrink-0" />
                <span className="truncate">{t('landing.previewDocTitle')}</span>
              </div>
              <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500 shrink-0">
                {t('landing.previewSub1')}
              </span>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: reduced ? 0 : 0.2 }}
                className="flex-1 flex flex-col justify-center"
              >
                {/* TAB 1: RAG Q&A */}
                {mode === 'rag' && (
                  <div className="space-y-4">
                    <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-slate-900 px-4 py-2.5 text-sm text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950">
                      {t('landing.previewQuestion')}
                    </div>

                    <div className="space-y-3">
                      <p className="text-sm leading-6 text-slate-700 dark:text-zinc-200">
                        {t('landing.previewAnswer')}
                      </p>

                      <button
                        type="button"
                        aria-expanded={sourceOpen}
                        onClick={() => setSourceOpen((prev) => !prev)}
                        className={actionChipClass}
                      >
                        <BookOpen size={13} />
                        <span>
                          {t('chat.sourceNumber', { count: 1 })} ·{' '}
                          {t('landing.previewCitation2')}
                        </span>
                        <ChevronDown
                          size={13}
                          className={`transition-transform ${sourceOpen ? 'rotate-180' : ''}`}
                        />
                      </button>

                      {sourceOpen && (
                        <div className={panelClass}>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-900 dark:text-zinc-100 truncate">
                              {t('landing.previewDocTitle')}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 font-semibold shrink-0">
                              {t('landing.previewCitation2')}
                            </span>
                          </div>
                          <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-zinc-400 border-l-2 border-sky-400 pl-3">
                            {t('landing.previewSummaryLine2')}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: MOCK EXAM & WRONG-ANSWER DRILL */}
                {mode === 'exam' && (
                  <div className={panelClass + ' space-y-5'}>
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-[11px] font-semibold text-slate-700 dark:text-zinc-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                          {t('landing.previewSub1')}
                        </span>
                        <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-zinc-50">
                          {t('landing.feat3Title')}
                        </h3>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                          7.5 <span className="text-sm font-medium text-slate-400">/ 10</span>
                        </div>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 tabular-nums">
                          15 / 20
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex h-2 gap-1 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                        <span className="w-2/5 rounded-full bg-sky-500" />
                        <span className="w-2/5 rounded-full bg-indigo-500" />
                        <span className="w-1/5 rounded-full bg-amber-500" />
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {[
                          { label: `${t('quiz.easy')} 8`, dot: 'bg-sky-500' },
                          { label: `${t('quiz.medium')} 8`, dot: 'bg-indigo-500' },
                          { label: `${t('quiz.hard')} 4`, dot: 'bg-amber-500' },
                        ].map((d) => (
                          <span
                            key={d.label}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100/90 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200/70 dark:border-zinc-700/70 font-medium tabular-nums"
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${d.dot}`} />
                            {d.label}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-1 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-zinc-800">
                      <button
                        type="button"
                        aria-expanded={reviewOpen}
                        onClick={() => setReviewOpen((prev) => !prev)}
                        className={actionChipClass}
                      >
                        <Play size={12} />
                        <span>{t('landing.retryFive')}</span>
                      </button>
                      <span className="text-xs text-slate-400 dark:text-zinc-500 font-mono tabular-nums">
                        18:24 / 20:00
                      </span>
                    </div>

                    {reviewOpen && (
                      <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-200/70 dark:border-zinc-800 p-3.5 text-xs text-slate-700 dark:text-zinc-300">
                        <span className="font-mono font-bold text-amber-600 dark:text-amber-400 mr-2">
                          1 / 5
                        </span>
                        {t('landing.previewQuestion')}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: FOCUSED SUMMARY */}
                {mode === 'summary' && (
                  <div className={panelClass + ' space-y-4'}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900 dark:text-zinc-50">
                        {t('landing.feat2Title')}
                      </h3>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                        <Clock size={11} />
                        <span>4 min</span>
                      </span>
                    </div>

                    <div className="space-y-3">
                      {[1, 2].map((i) => (
                        <div
                          key={i}
                          className="rounded-xl bg-slate-50/80 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-zinc-800 p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                              {t(`landing.previewSummaryKey${i}`)}
                            </strong>
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                              {t(`landing.previewCitation${i}`)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                            {t(`landing.previewSummaryLine${i}`)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB 4: FOCUS SPACE & ANTI-IDLE STREAK */}
                {mode === 'focus' && (
                  <div
                    className={
                      panelClass +
                      ' flex flex-col sm:flex-row items-center gap-6 justify-between'
                    }
                  >
                    <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 108 108">
                        <circle
                          cx="54"
                          cy="54"
                          r={ringRadius}
                          fill="none"
                          strokeWidth="6"
                          className="stroke-slate-100 dark:stroke-zinc-800"
                        />
                        <circle
                          cx="54"
                          cy="54"
                          r={ringRadius}
                          fill="none"
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringCircumference * 0.28}
                          className="stroke-sky-500"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                          25:00
                        </span>
                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
                          Active
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25 text-xs font-semibold">
                        <Flame size={13} />
                        <span>{t('landing.sevenDays')}</span>
                      </div>

                      <label className="flex items-center justify-center sm:justify-start gap-2.5 text-sm font-medium text-slate-700 dark:text-zinc-200 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={goalChecked}
                          onChange={(e) => setGoalChecked(e.target.checked)}
                          className="sr-only"
                        />
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                            goalChecked
                              ? 'bg-sky-500 border-sky-500 text-white'
                              : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                          }`}
                        >
                          {goalChecked && <CheckCircle2 size={13} />}
                        </span>
                        <span className={goalChecked ? 'line-through text-slate-400 dark:text-zinc-500' : ''}>
                          {t('landing.focusGoal')}
                        </span>
                      </label>

                      <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                        {t('landing.focusFeatureDesc')}
                      </p>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
