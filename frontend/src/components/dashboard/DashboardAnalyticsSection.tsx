'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Flame,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  TrendingUp,
  BarChart3,
  Plus,
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { studyApi } from '@/lib/api';
import { getSubjectColor } from '@/lib/subjectColors';
import {
  AnimatedBarChart,
  AnimatedCounter,
  SmoothAreaChart,
  type AreaChartDatum,
  type BarChartDatum,
} from '@/components/charts';
import { StreakCalendarModal } from './StreakCalendarModal';
import type { Subject, Document, StudyStats } from '@/types';

type AnalyticsRange = '7d' | '30d';

interface TrendPoint {
  date: string;
  shortLabel: string;
  fullLabel: string;
  minutes: number;
}

interface DashboardAnalyticsSectionProps {
  userName?: string;
  subjects: Subject[];
  documents: Document[];
  summariesCount: number;
  quizzesCount?: number;
  studyStats: StudyStats | null;
  isLoading: boolean;
  onViewAllDocuments: () => void;
  onSelectSubject: (subjectId: string) => void;
  onOpenCreateSubject: () => void;
}

const VI_SHORT_DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const EN_SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const VI_WEEK_MON_SUN = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const EN_WEEK_MON_SUN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function toIsoDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DashboardAnalyticsSection: React.FC<DashboardAnalyticsSectionProps> = ({
  userName,
  subjects,
  documents,
  summariesCount,
  studyStats,
  isLoading,
  onViewAllDocuments,
  onSelectSubject,
  onOpenCreateSubject,
}) => {
  const router = useRouter();
  const { lang, t } = useLanguage();

  const [range, setRange] = useState<AnalyticsRange>('7d');
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [monthMinutesMap, setMonthMinutesMap] = useState<Record<string, number>>({});

  // Fetch rolling 30-day calendar minutes (current + previous month if needed)
  useEffect(() => {
    let active = true;

    const now = new Date();
    const start = new Date(now);
    start.setDate(now.getDate() - 29);

    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;
    const prevYear = start.getFullYear();
    const prevMonth = start.getMonth() + 1;

    const requests = [studyApi.getCalendar(curYear, curMonth).catch(() => null)];
    if (prevYear !== curYear || prevMonth !== curMonth) {
      requests.push(studyApi.getCalendar(prevYear, prevMonth).catch(() => null));
    }

    Promise.all(requests).then((results) => {
      if (!active) return;
      const merged: Record<string, number> = {};
      for (const res of results) {
        if (res?.minutes_by_date) {
          Object.assign(merged, res.minutes_by_date);
        }
      }
      setMonthMinutesMap(merged);
    });

    return () => {
      active = false;
    };
  }, []);

  // Build Monday -> Sunday (T2 -> CN) 7-day strip for the Streak Card
  const weekStripDays = useMemo(() => {
    const labels = lang === 'en' ? EN_WEEK_MON_SUN : VI_WEEK_MON_SUN;

    if (studyStats?.week_history && studyStats.week_history.length === 7) {
      return studyStats.week_history.map((item, idx) => {
        const dow =
          typeof item.day_of_week === 'number' &&
          item.day_of_week >= 0 &&
          item.day_of_week <= 6
            ? item.day_of_week
            : idx;
        const [, mm, dd] = item.date.split('-');
        return {
          date: item.date,
          ddmm: dd && mm ? `${dd}/${mm}` : item.date,
          dayNum: dd ? Number(dd) : idx + 1,
          label: labels[dow] ?? item.day_label,
          minutes: item.minutes,
          completed: item.completed,
          isToday: item.is_today,
        };
      });
    }

    const now = new Date();
    const todayIso = toIsoDateLocal(now);
    const mondayOffset = (now.getDay() + 6) % 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - mondayOffset);

    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const iso = toIsoDateLocal(d);
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      return {
        date: iso,
        ddmm: `${dd}/${mm}`,
        dayNum: d.getDate(),
        label: labels[idx],
        minutes: 0,
        completed: false,
        isToday: iso === todayIso,
      };
    });
  }, [studyStats?.week_history, lang]);

  // Build daily study trend series (7d or 30d)
  const trendSeries: TrendPoint[] = useMemo(() => {
    const daysCount = range === '7d' ? 7 : 30;
    const now = new Date();
    const weekMap: Record<string, number> = {};
    for (const item of studyStats?.week_history ?? []) {
      weekMap[item.date] = item.minutes;
    }

    const list: TrendPoint[] = [];
    for (let offset = daysCount - 1; offset >= 0; offset--) {
      const d = new Date(now);
      d.setDate(now.getDate() - offset);
      const iso = toIsoDateLocal(d);
      const dayIdx = d.getDay();
      const ddmm = `${String(d.getDate()).padStart(2, '0')}/${String(
        d.getMonth() + 1
      ).padStart(2, '0')}`;

      const shortLabel =
        range === '7d'
          ? lang === 'en'
            ? EN_SHORT_DAYS[dayIdx]
            : VI_SHORT_DAYS[dayIdx]
          : ddmm;

      const minutes =
        weekMap[iso] !== undefined
          ? weekMap[iso]
          : monthMinutesMap[iso] !== undefined
            ? monthMinutesMap[iso]
            : 0;

      list.push({
        date: iso,
        shortLabel,
        fullLabel: ddmm,
        minutes,
      });
    }
    return list;
  }, [range, studyStats?.week_history, monthMinutesMap, lang]);

  const periodStudyMinutes = useMemo(
    () => trendSeries.reduce((sum, pt) => sum + pt.minutes, 0),
    [trendSeries]
  );

  // Area Chart dataset
  const areaChartData: AreaChartDatum[] = useMemo(
    () =>
      trendSeries.map((pt) => ({
        key: pt.date,
        shortLabel: pt.shortLabel,
        tooltipTitle:
          range === '7d' ? `${pt.shortLabel} (${pt.fullLabel})` : pt.fullLabel,
        tooltipValue: t('dashboard.chartTooltipMinutes', {
          minutes: pt.minutes,
        }),
        value: pt.minutes,
        pointBadge: pt.minutes > 0 ? `${pt.minutes}m` : undefined,
      })),
    [range, t, trendSeries]
  );

  // Bar Chart dataset (Top 6 subjects with soft per-subject accent color)
  const subjectBarItems: BarChartDatum[] = useMemo(() => {
    return [...subjects]
      .sort((a, b) => (b.totalDocuments ?? 0) - (a.totalDocuments ?? 0))
      .slice(0, 6)
      .map((sub) => {
        const count = sub.totalDocuments ?? 0;
        return {
          id: sub.id,
          shortLabel: sub.code || sub.title,
          fullLabel: sub.code ? `${sub.title} (${sub.code})` : sub.title,
          value: count,
          tooltipValue: t('dashboard.chartDocsUnit', { count }),
          accentColor: getSubjectColor(sub),
          onClick: () => onSelectSubject(sub.id),
        };
      });
  }, [onSelectSubject, subjects, t]);

  // Documents uploaded in the selected range (7d or 30d)
  const docsUploadedInPeriod = useMemo(() => {
    const days = range === '7d' ? 7 : 30;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return documents.filter((doc) => {
      const ts = new Date(doc.createdAt).getTime();
      return !Number.isNaN(ts) && ts >= cutoff;
    }).length;
  }, [documents, range]);

  const avgDocsPerSubject = useMemo(() => {
    if (subjects.length === 0) return '0';
    return (documents.length / subjects.length).toFixed(1).replace(/\.0$/, '');
  }, [documents.length, subjects.length]);

  const currentStreak = studyStats?.current_streak ?? 0;
  const longestStreak = studyStats?.longest_streak ?? 0;
  const todayMinutes = studyStats?.today_minutes ?? 0;
  const todayCompleted = studyStats?.today_completed ?? false;

  const scrollToSubjectsOrCreate = () => {
    if (subjects.length === 0) {
      onOpenCreateSubject();
      return;
    }
    const el = document.getElementById('dashboard-subjects-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-20 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06]" />
        <div className="h-28 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06]"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="h-72 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06]" />
          <div className="h-72 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06]" />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-5">
        {/* 1. GREETING BANNER */}
        <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] px-6 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-zinc-50 truncate">
              {t('dashboard.helloUser', { name: userName || 'Student' })}
            </h1>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
              {t('dashboard.greetingOverviewSub')}
            </p>
          </div>

          {/* Time Range Segmented Pill (7d / 30d) */}
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100/90 dark:bg-zinc-800/90 border border-slate-200/60 dark:border-white/[0.06] self-start sm:self-auto shrink-0">
            {(
              [
                { id: '7d' as const, label: t('dashboard.range7d') },
                { id: '30d' as const, label: t('dashboard.range30d') },
              ] as const
            ).map((opt) => {
              const active = range === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
                      : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. FEATURED STREAK HERO CARD (3-Column Balanced Layout + Mon-Sun 7-Day Strip) */}
        <section
          aria-label={t('study.streakWidgetTitle')}
          className="rounded-2xl p-5 md:p-6 border shadow-sm bg-gradient-to-r from-amber-50/90 via-orange-50/40 to-white border-amber-200/70 dark:from-amber-500/10 dark:via-zinc-900 dark:to-zinc-900 dark:border-amber-500/20"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Left: Flame Icon Box + Large Streak Count */}
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                <Flame
                  size={28}
                  strokeWidth={2}
                  className={
                    todayCompleted
                      ? 'text-amber-500 fill-amber-500/35'
                      : 'text-amber-500'
                  }
                />
              </div>

              <div className="min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <AnimatedCounter
                    value={currentStreak}
                    className="text-3xl md:text-4xl font-extrabold tabular-nums tracking-tight leading-none text-slate-900 dark:text-zinc-50"
                  />
                  <span className="text-base md:text-lg font-bold tracking-tight text-slate-800 dark:text-zinc-100">
                    {t('study.streakUnitExclaim')}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 mt-1 tabular-nums">
                  {t('dashboard.streakHeroSub', {
                    today: todayMinutes,
                    best: longestStreak,
                  })}
                </p>
              </div>
            </div>

            {/* Center: 7-Day Strip (T2 -> CN / Mon -> Sun) */}
            <div className="flex items-center justify-between sm:justify-start lg:justify-center gap-2 sm:gap-3 overflow-x-auto py-0.5">
              {weekStripDays.map((day) => {
                const tooltip = t('study.streakTooltipDay', {
                  date: day.ddmm,
                  minutes: day.minutes,
                });

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => setIsCalendarOpen(true)}
                    title={tooltip}
                    className="group/day flex flex-col items-center gap-1.5 shrink-0 cursor-pointer focus:outline-none"
                  >
                    <span
                      className={`text-[11px] font-semibold leading-none ${
                        day.isToday
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      {day.label}
                    </span>

                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-semibold tabular-nums transition-all ${
                        day.completed
                          ? 'bg-amber-500 text-white shadow-sm group-hover/day:bg-amber-600'
                          : 'bg-white dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-slate-500 dark:text-zinc-400 group-hover/day:border-amber-300 dark:group-hover/day:border-amber-500/40'
                      } ${day.isToday ? 'ring-2 ring-amber-400/50' : ''}`}
                    >
                      {day.completed ? (
                        <Check size={17} strokeWidth={2.75} />
                      ) : (
                        <span>{day.dayNum}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right: Primary & Secondary Actions */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => router.push('/study')}
                className="bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 px-4 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{t('study.streakStartNow')}</span>
                <ArrowRight size={15} />
              </button>

              <button
                type="button"
                onClick={() => setIsCalendarOpen(true)}
                className="bg-white hover:bg-slate-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 px-3.5 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Calendar size={15} className="text-amber-500 shrink-0" />
                <span>{t('study.streakViewCalendarBtn')}</span>
              </button>
            </div>
          </div>
        </section>

        {/* 3. ROW OF 4 SOFT PASTEL KPI STAT CARDS */}
        <section
          aria-label="Workspace KPIs"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          {/* Card 1: TOTAL DOCUMENTS (Sky Pastel) */}
          <div
            role="button"
            tabIndex={0}
            onClick={onViewAllDocuments}
            onKeyDown={(e) => e.key === 'Enter' && onViewAllDocuments()}
            className="group rounded-2xl border p-5 bg-sky-50/70 border-sky-200/60 dark:bg-sky-500/10 dark:border-sky-500/20 hover:border-sky-300/90 dark:hover:border-sky-400/40 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-sky-200/75">
                {t('dashboard.kpiTotalDocs')}
              </span>
              <span className="w-7 h-7 rounded-lg bg-sky-100/90 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight size={15} />
              </span>
            </div>
            <div>
              <div className="text-2xl sm:text-[28px] font-bold tabular-nums leading-none text-sky-900 dark:text-sky-100">
                <AnimatedCounter value={documents.length} />
              </div>
              <p className="text-xs text-slate-500 dark:text-sky-200/70 mt-1.5 tabular-nums">
                {t('dashboard.kpiTotalDocsSub', { count: docsUploadedInPeriod })}
              </p>
            </div>
          </div>

          {/* Card 2: ACTIVE SUBJECTS (Indigo Pastel) */}
          <div
            role="button"
            tabIndex={0}
            onClick={scrollToSubjectsOrCreate}
            onKeyDown={(e) => e.key === 'Enter' && scrollToSubjectsOrCreate()}
            className="group rounded-2xl border p-5 bg-indigo-50/70 border-indigo-200/60 dark:bg-indigo-500/10 dark:border-indigo-500/20 hover:border-indigo-300/90 dark:hover:border-indigo-400/40 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-indigo-200/75">
                {t('dashboard.kpiActiveSubjects')}
              </span>
              <span className="w-7 h-7 rounded-lg bg-indigo-100/90 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight size={15} />
              </span>
            </div>
            <div>
              <div className="text-2xl sm:text-[28px] font-bold tabular-nums leading-none text-indigo-900 dark:text-indigo-100">
                <AnimatedCounter value={subjects.length} />
              </div>
              <p className="text-xs text-slate-500 dark:text-indigo-200/70 mt-1.5">
                {t('dashboard.kpiActiveSubjectsSub', { avg: avgDocsPerSubject })}
              </p>
            </div>
          </div>

          {/* Card 3: SUMMARIES (Emerald Pastel) */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => router.push('/summaries')}
            onKeyDown={(e) => e.key === 'Enter' && router.push('/summaries')}
            className="group rounded-2xl border p-5 bg-emerald-50/70 border-emerald-200/60 dark:bg-emerald-500/10 dark:border-emerald-500/20 hover:border-emerald-300/90 dark:hover:border-emerald-400/40 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/75">
                {t('dashboard.kpiSummariesExams')}
              </span>
              <span className="w-7 h-7 rounded-lg bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight size={15} />
              </span>
            </div>
            <div>
              <div className="text-2xl sm:text-[28px] font-bold tabular-nums leading-none text-emerald-900 dark:text-emerald-100">
                <AnimatedCounter value={summariesCount} />
              </div>
              <p className="text-xs text-slate-500 dark:text-emerald-200/70 mt-1.5 tabular-nums">
                {t('dashboard.kpiSummariesExamsSub', {
                  summaries: summariesCount,
                  total: documents.length,
                })}
              </p>
            </div>
          </div>

          {/* Card 4: FOCUS TIME (Orange Pastel) */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => router.push('/study')}
            onKeyDown={(e) => e.key === 'Enter' && router.push('/study')}
            className="group rounded-2xl border p-5 bg-orange-50/70 border-orange-200/60 dark:bg-orange-500/10 dark:border-orange-500/20 hover:border-orange-300/90 dark:hover:border-orange-400/40 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-orange-200/75">
                {t('dashboard.kpiFocusTime')}
              </span>
              <span className="w-7 h-7 rounded-lg bg-orange-100/90 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300 flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight size={15} />
              </span>
            </div>
            <div>
              <div className="text-2xl sm:text-[28px] font-bold tabular-nums leading-none text-orange-900 dark:text-orange-100">
                <AnimatedCounter
                  value={periodStudyMinutes}
                  formatter={(n) =>
                    t('dashboard.kpiFocusMinutesUnit', { minutes: n })
                  }
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-orange-200/70 mt-1.5">
                {range === '7d'
                  ? t('dashboard.kpiFocusTimeSub7d')
                  : t('dashboard.kpiFocusTimeSub30d')}
              </p>
            </div>
          </div>
        </section>

        {/* 4. ROW OF 2 UPGRADED ANIMATED CHARTS */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* LEFT CHART: Study Focus Trend (Animated Smooth Area/Line Chart) */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] p-6 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <TrendingUp size={16} className="text-sky-600 dark:text-sky-400 shrink-0" />
                  <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-zinc-100">
                    {t('dashboard.chartStudyTrendTitle')}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  {range === '7d'
                    ? t('dashboard.chartStudyTrendSub7d')
                    : t('dashboard.chartStudyTrendSub30d')}
                </p>
              </div>

              <AnimatedCounter
                value={periodStudyMinutes}
                formatter={(n) => t('dashboard.chartTotalPeriod', { minutes: n })}
                className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold tabular-nums shrink-0"
              />
            </div>

            <SmoothAreaChart
              data={areaChartData}
              uniqueId="user-study-trend"
              animationKey={range}
              ariaLabel={t('dashboard.chartStudyTrendTitle')}
              yUnit="m"
              minYMax={30}
              yStepRound={10}
              denseMode={range === '30d'}
            />
          </div>

          {/* RIGHT CHART: Documents by Subject (Staggered Animated Bar Chart) */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] p-6 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart3 size={16} className="text-blue-600 dark:text-sky-400 shrink-0" />
                  <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-zinc-100">
                    {t('dashboard.chartDocsBySubjectTitle')}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  {t('dashboard.chartDocsBySubjectSub')}
                </p>
              </div>

              <AnimatedCounter
                value={documents.length}
                formatter={(n) => t('dashboard.chartDocsUnit', { count: n })}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-semibold tabular-nums shrink-0"
              />
            </div>

            {subjectBarItems.length === 0 ? (
              <div className="h-52 rounded-xl border border-dashed border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-zinc-950/40 flex flex-col items-center justify-center gap-3 p-4 text-center">
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  {t('dashboard.chartNoSubjectsEmpty')}
                </p>
                <button
                  type="button"
                  onClick={onOpenCreateSubject}
                  className="h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus size={14} />
                  <span>{t('subjects.createButton')}</span>
                </button>
              </div>
            ) : (
              <AnimatedBarChart
                items={subjectBarItems}
                animationKey={`subjects-${subjectBarItems.length}`}
              />
            )}
          </div>
        </section>
      </div>

      {/* Duolingo Monthly Streak Calendar Modal */}
      <StreakCalendarModal
        isOpen={isCalendarOpen}
        onClose={() => setIsCalendarOpen(false)}
        stats={studyStats}
      />
    </>
  );
};
