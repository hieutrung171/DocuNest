'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Flame,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Check,
  Clock,
  Trophy,
  FileText,
  Loader2,
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { studyApi } from '@/lib/api';
import type { StudyCalendarData, StudyStats } from '@/types';

interface StreakCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: StudyStats | null;
}

const VI_WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const EN_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function formatDisplayDate(iso: string, lang: 'vi' | 'en'): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  if (lang === 'en') {
    return `${EN_MONTHS[m - 1]?.slice(0, 3) ?? m} ${d}, ${y}`;
  }
  return `${pad2(d)}/${pad2(m)}/${y}`;
}

function formatShortDayMonth(iso: string, lang: 'vi' | 'en'): string {
  const [, m, d] = iso.split('-').map(Number);
  if (!m || !d) return iso;
  if (lang === 'en') {
    return `${EN_MONTHS[m - 1]?.slice(0, 3) ?? m} ${d}`;
  }
  return `${pad2(d)}/${pad2(m)}`;
}

export const StreakCalendarModal: React.FC<StreakCalendarModalProps> = ({
  isOpen,
  onClose,
  stats,
}) => {
  const { lang, t } = useLanguage();
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const todayIso = toIsoDate(currentYear, currentMonth, now.getDate());

  const [viewYear, setViewYear] = useState(currentYear);
  const [viewMonth, setViewMonth] = useState(currentMonth);
  const [calendarData, setCalendarData] = useState<StudyCalendarData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIso, setSelectedIso] = useState<string | null>(todayIso);

  // Reset to current month when opened
  useEffect(() => {
    if (isOpen) {
      setViewYear(currentYear);
      setViewMonth(currentMonth);
      setSelectedIso(todayIso);
    }
  }, [isOpen, currentYear, currentMonth, todayIso]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Fetch calendar data whenever modal is open or month changes
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setIsLoading(true);
    studyApi
      .getCalendar(viewYear, viewMonth)
      .then((data) => {
        if (active) setCalendarData(data);
      })
      .catch(() => {
        if (active) {
          setCalendarData({
            year: viewYear,
            month: viewMonth,
            streak_threshold_minutes: stats?.streak_threshold_minutes ?? 5,
            completed_dates: [],
            minutes_by_date: {},
            total_minutes_month: 0,
            sessions_by_date: {},
          });
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, viewYear, viewMonth, stats?.streak_threshold_minutes]);

  const completedSet = useMemo(
    () => new Set(calendarData?.completed_dates ?? []),
    [calendarData]
  );
  const minutesMap = calendarData?.minutes_by_date ?? {};

  const calendarGrid = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth - 1, 1);
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    // Monday = 0 .. Sunday = 6
    const leadingBlanks = (firstDay.getDay() + 6) % 7;

    const cells: ({ day: number; iso: string; col: number } | null)[] = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const col = (leadingBlanks + d - 1) % 7;
      cells.push({
        day: d,
        iso: toIsoDate(viewYear, viewMonth, d),
        col,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return { cells, daysInMonth };
  }, [viewYear, viewMonth]);

  if (!isOpen) return null;

  const currentStreak = stats?.current_streak ?? 0;
  const longestStreak = stats?.longest_streak ?? 0;
  const todayCompleted = stats?.today_completed ?? false;
  const threshold = stats?.streak_threshold_minutes ?? 5;
  const remainingMinutes = Math.max(0, threshold - (stats?.today_minutes ?? 0));

  const isViewingCurrentMonth =
    viewYear === currentYear && viewMonth === currentMonth;

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
    setSelectedIso(null);
  };

  const handleNextMonth = () => {
    if (isViewingCurrentMonth) return;
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
    setSelectedIso(null);
  };

  const monthHeading =
    lang === 'en'
      ? t('study.streakMonthLabel', {
          monthName: EN_MONTHS[viewMonth - 1] ?? String(viewMonth),
          year: viewYear,
        })
      : t('study.streakMonthLabel', { month: viewMonth, year: viewYear });

  const weekdays = lang === 'en' ? EN_WEEKDAYS : VI_WEEKDAYS;
  const selectedSessions = selectedIso
    ? (calendarData?.sessions_by_date?.[selectedIso] ?? [])
    : [];
  const selectedMinutes = selectedIso
    ? (minutesMap[selectedIso] ??
        selectedSessions.reduce((acc, item) => acc + item.minutes, 0))
    : 0;
  const selectedCompletedGoals = Array.from(
    new Set(selectedSessions.flatMap((s) => s.goals_completed || []))
  );
  const selectedDocTitles = Array.from(
    new Set(selectedSessions.flatMap((s) => s.document_titles || []))
  );

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('study.streakCalendarTitle')}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-lg w-full max-h-[90vh] overflow-y-auto thin-scrollbar rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 shadow-2xl"
      >
        {/* Top Hero Header — Duolingo Warm Amber Gradient */}
        <div className="bg-gradient-to-br from-amber-500 to-orange-500 text-white p-6 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>

          <div className="flex items-center justify-between gap-4 pr-6">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-extrabold tabular-nums leading-none tracking-tight">
                  {currentStreak}
                </span>
                <span className="text-lg font-bold tracking-tight text-white/95">
                  {t('study.streakUnitExclaim')}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-white/85 font-medium">
                {t('study.streakCalendarTitle')}
              </p>
            </div>

            <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <Flame
                size={38}
                className="text-white fill-amber-200/50 drop-shadow-sm"
                strokeWidth={1.75}
              />
            </div>
          </div>

          {/* Today Status Banner */}
          <div className="mt-4 rounded-xl bg-white/15 border border-white/20 px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-medium text-white">
            {todayCompleted ? (
              <CheckCircle2 size={15} className="shrink-0 text-white" />
            ) : (
              <Clock size={15} className="shrink-0 text-white/90" />
            )}
            <span className="leading-snug">
              {todayCompleted
                ? t('study.streakModalTodayDone')
                : t('study.streakModalTodayTodo', { minutes: remainingMinutes })}
            </span>
          </div>
        </div>

        {/* Body — Monthly Calendar (T2 -> CN) */}
        <div className="p-5 space-y-4">
          {/* Month Switcher */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label={t('study.streakPrevMonth')}
              className="w-8 h-8 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/70 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>

            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {monthHeading}
              </h3>
              {isLoading && (
                <Loader2 size={13} className="animate-spin text-amber-500" />
              )}
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              disabled={isViewingCurrentMonth}
              aria-label={t('study.streakNextMonth')}
              className="w-8 h-8 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-zinc-800/70 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 text-center">
            {weekdays.map((wd) => (
              <span
                key={wd}
                className="text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 py-1"
              >
                {wd}
              </span>
            ))}
          </div>

          {/* Days Grid with Continuous Duolingo Pill Bars */}
          <div className="grid grid-cols-7 gap-y-1.5">
            {calendarGrid.cells.map((cell, idx) => {
              if (!cell) {
                return <div key={`blank-${idx}`} className="h-9" />;
              }

              const { day, iso, col } = cell;
              const isCompleted = completedSet.has(iso);
              const isToday = iso === todayIso;
              const isSelected = iso === selectedIso;
              const mins = minutesMap[iso] ?? 0;

              const prevIso =
                col > 0 && day > 1
                  ? toIsoDate(viewYear, viewMonth, day - 1)
                  : null;
              const nextIso =
                col < 6 && day < calendarGrid.daysInMonth
                  ? toIsoDate(viewYear, viewMonth, day + 1)
                  : null;

              const prevCompleted = Boolean(prevIso && completedSet.has(prevIso));
              const nextCompleted = Boolean(nextIso && completedSet.has(nextIso));
              const isInRun = isCompleted && (prevCompleted || nextCompleted);

              const tooltip = t('study.streakTooltipDay', {
                date: formatDisplayDate(iso, lang),
                minutes: mins,
              });

              return (
                <div
                  key={iso}
                  className="relative h-9 flex items-center justify-center"
                >
                  {/* Connected Streak Pill Bar */}
                  {isInRun && (
                    <div
                      aria-hidden="true"
                      className={`absolute inset-y-0.5 bg-amber-500 ${
                        !prevCompleted && nextCompleted
                          ? 'left-1 right-0 rounded-l-full'
                          : prevCompleted && nextCompleted
                            ? 'inset-x-0 rounded-none'
                            : 'left-0 right-1 rounded-r-full'
                      }`}
                    />
                  )}

                  <button
                    type="button"
                    title={tooltip}
                    onClick={() => setSelectedIso(iso)}
                    className={`relative z-10 w-8 h-8 rounded-full text-xs tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                      isCompleted
                        ? `font-semibold text-white ${
                            !isInRun ? 'bg-amber-500' : ''
                          } ${
                            isSelected
                              ? 'ring-2 ring-white/90 dark:ring-zinc-900/90'
                              : isToday
                                ? 'ring-2 ring-amber-200'
                                : ''
                          }`
                        : isToday
                          ? 'border-2 border-amber-500/80 text-amber-600 dark:text-amber-400 font-semibold bg-amber-500/10'
                          : mins > 0
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 font-medium'
                            : isSelected
                              ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium'
                              : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {day}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Selected Day Study Log ("Nhật ký ngày DD/MM") */}
          {selectedIso && (
            <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/80 dark:border-white/[0.06] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {t('study.dailyLogTitle', {
                      date: formatShortDayMonth(selectedIso, lang),
                    })}
                  </span>
                  {completedSet.has(selectedIso) && (
                    <Flame
                      size={13}
                      className="text-amber-500 fill-amber-500/80 shrink-0"
                    />
                  )}
                </div>

                {selectedMinutes > 0 && (
                  <span className="text-[11px] font-mono font-medium tabular-nums px-2 py-0.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 shrink-0">
                    {t('study.minutesUnit', { count: selectedMinutes })}
                  </span>
                )}
              </div>

              {selectedCompletedGoals.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {t('study.dailyLogGoalsHeader')}
                  </p>
                  <ul className="space-y-1 max-h-28 overflow-y-auto thin-scrollbar">
                    {selectedCompletedGoals.map((goalText, i) => (
                      <li
                        key={`${selectedIso}-goal-${i}`}
                        className="flex items-start gap-2 text-xs text-zinc-800 dark:text-zinc-200"
                      >
                        <Check
                          size={13}
                          strokeWidth={2.5}
                          className="text-emerald-500 shrink-0 mt-0.5"
                        />
                        <span className="leading-snug">{goalText}</span>
                      </li>
                    ))}
                  </ul>
                  {selectedDocTitles.length > 0 && (
                    <div className="pt-1 flex flex-wrap gap-1.5">
                      {selectedDocTitles.map((docTitle, i) => (
                        <span
                          key={`${selectedIso}-doc-${i}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-200/60 dark:bg-white/[0.06] text-[10px] text-zinc-600 dark:text-zinc-300 max-w-full"
                        >
                          <FileText size={10} className="text-zinc-400 shrink-0" />
                          <span className="truncate max-w-[200px]">{docTitle}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : selectedMinutes > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-xs text-zinc-600 dark:text-zinc-300">
                    {t('study.dailyLogStudiedMinutes', { minutes: selectedMinutes })}
                  </p>
                  {selectedDocTitles.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        {t('study.dailyLogDocsHeader')}
                      </p>
                      <ul className="space-y-1">
                        {selectedDocTitles.map((docTitle, i) => (
                          <li
                            key={`${selectedIso}-doconly-${i}`}
                            className="flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300"
                          >
                            <FileText size={12} className="text-zinc-400 shrink-0" />
                            <span className="truncate">{docTitle}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-zinc-400 dark:text-zinc-500">
                  {t('study.dailyLogNoSessions')}
                </p>
              )}
            </div>
          )}

          {/* Footer: 2 Summary Metrics */}
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-zinc-200/80 dark:border-white/[0.06]">
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/70 dark:border-white/[0.06]">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                <Trophy size={12} className="text-amber-500 shrink-0" />
                <span>{t('study.streakBestStatLabel')}</span>
              </div>
              <p className="mt-1 text-base font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                {t('study.summaryDaysCount', { count: longestStreak })}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/70 dark:border-white/[0.06]">
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                <Clock size={12} className="text-teal-500 shrink-0" />
                <span>{t('study.streakMonthTotalLabel')}</span>
              </div>
              <p className="mt-1 text-base font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                {t('study.minutesUnit', {
                  count: calendarData?.total_minutes_month ?? 0,
                })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
