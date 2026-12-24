'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Flame, ArrowRight, Calendar, Check } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { StreakCalendarModal } from './StreakCalendarModal';
import type { StudyStats } from '@/types';

interface StudyStreakWidgetProps {
  stats: StudyStats | null;
  isLoading?: boolean;
}

const VI_DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const EN_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const StudyStreakWidget: React.FC<StudyStreakWidgetProps> = ({
  stats,
  isLoading = false,
}) => {
  const { lang, t } = useLanguage();
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  if (isLoading && !stats) {
    return (
      <div className="h-[124px] rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-white/[0.06] animate-pulse" />
    );
  }

  const threshold = stats?.streak_threshold_minutes ?? 5;
  const todayMinutes = stats?.today_minutes ?? 0;
  const todayCompleted = stats?.today_completed ?? false;
  const currentStreak = stats?.current_streak ?? 0;
  const longestStreak = stats?.longest_streak ?? 0;
  const weekHistory = stats?.week_history ?? [];
  const dayNames = lang === 'en' ? EN_DAYS : VI_DAYS;
  const hasActiveFlame = todayCompleted || currentStreak > 0;

  return (
    <>
      <section
        aria-label={t('study.streakWidgetTitle')}
        onClick={() => setIsCalendarOpen(true)}
        className="group/card rounded-2xl p-6 md:p-7 bg-gradient-to-r from-amber-50/90 via-white to-white border border-amber-200/70 shadow-xs dark:from-amber-500/10 dark:via-zinc-900/90 dark:to-zinc-900/90 dark:border-amber-500/20 hover:border-amber-300/90 dark:hover:border-amber-500/35 transition-colors flex flex-col xl:flex-row xl:items-center justify-between gap-6 cursor-pointer"
      >
        {/* LEFT: Hero Streak Counter & Flame Icon */}
        <div className="flex items-center gap-4 md:gap-5 min-w-0">
          <div
            className={`w-14 h-14 md:w-16 md:h-16 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
              hasActiveFlame
                ? 'bg-amber-500/15 text-amber-500 ring-1 ring-amber-500/20'
                : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-400'
            }`}
          >
            <Flame
              className={`w-8 h-8 ${
                todayCompleted ? 'fill-amber-500/30 text-amber-500' : ''
              }`}
              strokeWidth={1.8}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span className="text-4xl md:text-5xl font-extrabold tracking-tight tabular-nums leading-none text-zinc-900 dark:text-zinc-50">
                {currentStreak}
              </span>
              <span className="text-lg font-semibold text-zinc-800 dark:text-zinc-200">
                {t('study.streakUnitExclaim')}
              </span>
            </div>

            <div className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400 tabular-nums flex items-center flex-wrap gap-x-2 gap-y-0.5">
              <span>
                {todayCompleted
                  ? t('study.streakTodayDone', { minutes: todayMinutes })
                  : t('study.streakTodayProgress', {
                      current: todayMinutes,
                      target: threshold,
                    })}
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <span>{t('study.streakBestLabel', { count: longestStreak })}</span>
              {todayCompleted && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700">·</span>
                  <span className="font-medium text-amber-600 dark:text-amber-400">
                    {t('study.streakKeptToday')}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* CENTER: Spacious 7-Day Connected Streak Strip (T2 -> CN) */}
        {weekHistory.length > 0 && (
          <div
            className="flex items-center justify-start xl:justify-center overflow-x-auto thin-scrollbar py-1"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="inline-flex items-center gap-2.5">
              {weekHistory.map((day, idx) => {
                const label = dayNames[day.day_of_week] || day.day_label;
                const prevCompleted = idx > 0 && weekHistory[idx - 1].completed;
                const nextCompleted =
                  idx < weekHistory.length - 1 && weekHistory[idx + 1].completed;
                const connectLeft = day.completed && prevCompleted;
                const connectRight = day.completed && nextCompleted;

                const tooltip = t('study.streakTooltipDay', {
                  date: day.date,
                  minutes: day.minutes,
                });

                return (
                  <button
                    key={day.date}
                    type="button"
                    title={tooltip}
                    onClick={() => setIsCalendarOpen(true)}
                    className="group/day relative flex flex-col items-center cursor-pointer"
                  >
                    <div className="relative flex items-center justify-center w-10 h-10 md:w-11 md:h-11">
                      {/* Soft warm amber bridge connecting consecutive completed days */}
                      {connectLeft && (
                        <span
                          aria-hidden="true"
                          className="absolute left-[-12px] right-1/2 top-1/2 -translate-y-1/2 h-7 bg-amber-500/20 dark:bg-amber-500/25 pointer-events-none"
                        />
                      )}
                      {connectRight && (
                        <span
                          aria-hidden="true"
                          className="absolute left-1/2 right-[-12px] top-1/2 -translate-y-1/2 h-7 bg-amber-500/20 dark:bg-amber-500/25 pointer-events-none"
                        />
                      )}

                      {/* Day Circle (w-10 h-10 md:w-11 md:h-11) */}
                      <span
                        className={`relative z-10 w-10 h-10 md:w-11 md:h-11 rounded-full flex items-center justify-center text-xs transition-transform group-hover/day:scale-105 ${
                          day.completed
                            ? `bg-amber-500 text-white font-semibold shadow-sm shadow-amber-500/25 ${
                                day.is_today
                                  ? 'ring-2 ring-amber-500/30 ring-offset-2 ring-offset-white dark:ring-offset-zinc-900'
                                  : ''
                              }`
                            : day.is_today
                              ? 'bg-white dark:bg-zinc-900 border-2 border-amber-500/70 text-amber-600 dark:text-amber-400 font-semibold ring-2 ring-amber-500/30 ring-offset-2 ring-offset-white dark:ring-offset-zinc-900'
                              : 'bg-zinc-100 dark:bg-zinc-800/90 border border-zinc-200/80 dark:border-white/[0.06] text-zinc-400 dark:text-zinc-500'
                        }`}
                      >
                        {day.completed ? (
                          <Check size={18} strokeWidth={2.8} />
                        ) : day.is_today ? (
                          <Flame size={17} className="text-amber-500/80" />
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600" />
                        )}
                      </span>
                    </div>

                    <span
                      className={`text-xs font-medium mt-1.5 leading-none tabular-nums ${
                        day.is_today
                          ? 'font-semibold text-amber-600 dark:text-amber-400'
                          : day.completed
                            ? 'text-zinc-700 dark:text-zinc-300'
                            : 'text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* RIGHT: Balanced Action Buttons */}
        <div
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setIsCalendarOpen(true)}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 px-3.5 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Calendar size={15} className="text-zinc-400" />
            <span>{t('study.streakViewCalendarBtn')}</span>
          </button>

          <Link
            href="/study"
            className="bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 px-4 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <span>{t('study.streakStartNow')}</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <StreakCalendarModal
        isOpen={isCalendarOpen}
        onClose={() => setIsCalendarOpen(false)}
        stats={stats}
      />
    </>
  );
};
