'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Shield,
  TrendingUp,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/context/ToastContext';
import { adminApi, resolveMediaUrl } from '@/lib/api';
import {
  AnimatedBarChart,
  AnimatedCounter,
  SmoothAreaChart,
  type AreaChartDatum,
  type BarChartDatum,
} from '@/components/charts';
import type { AdminDocumentItem, AdminStats, AdminUserItem } from '@/types';

type AnalyticsRange = '7d' | '30d';

interface SignupPoint {
  date: string;
  shortLabel: string;
  fullLabel: string;
  count: number;
}

const VI_SHORT_DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const EN_SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CORE_FORMATS = ['pdf', 'docx', 'pptx', 'txt', 'md'] as const;

const FORMAT_FULL_NAMES: Record<
  (typeof CORE_FORMATS)[number],
  { vi: string; en: string }
> = {
  pdf: { vi: 'Tài liệu PDF (.pdf)', en: 'PDF Document (.pdf)' },
  docx: { vi: 'Tài liệu Word (.docx)', en: 'Word Document (.docx)' },
  pptx: { vi: 'Slide thuyết trình (.pptx)', en: 'Presentation (.pptx)' },
  txt: { vi: 'Văn bản thuần (.txt)', en: 'Plain Text (.txt)' },
  md: { vi: 'Tài liệu Markdown (.md)', en: 'Markdown (.md)' },
};

const PASTEL_AVATAR_STYLES = [
  'bg-sky-100 text-sky-700 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25',
  'bg-indigo-100 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25',
  'bg-emerald-100 text-emerald-700 border-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25',
  'bg-amber-100 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25',
  'bg-violet-100 text-violet-700 border-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/25',
  'bg-rose-100 text-rose-700 border-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25',
] as const;

function getInitials(name: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'U';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getPastelAvatarClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return PASTEL_AVATAR_STYLES[hash % PASTEL_AVATAR_STYLES.length];
}

function toIsoDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function AdminOverviewPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const [range, setRange] = useState<AnalyticsRange>('7d');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [allUsers, setAllUsers] = useState<AdminUserItem[]>([]);
  const [allDocuments, setAllDocuments] = useState<AdminDocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    Promise.all([
      adminApi.getStats(),
      adminApi.listUsers(),
      adminApi.listDocuments(),
    ])
      .then(([statsData, usersData, docsData]) => {
        if (!active) return;
        setStats(statsData);
        setAllUsers(usersData);
        setAllDocuments(docsData);
      })
      .catch((err: unknown) => {
        if (active) {
          showToast(
            err instanceof Error ? err.message : t('common.errorGeneric'),
            'error'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [showToast, t]);

  // Recent 6 users sorted newest first
  const recentUsers = useMemo(() => {
    return [...allUsers]
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
      .slice(0, 6);
  }, [allUsers]);

  // Period metrics (7d / 30d)
  const periodMetrics = useMemo(() => {
    const days = range === '7d' ? 7 : 30;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;

    const newUsers = allUsers.filter((u) => {
      const ts = new Date(u.created_at).getTime();
      return !Number.isNaN(ts) && ts >= cutoff;
    }).length;

    const newDocs = allDocuments.filter((d) => {
      const ts = new Date(d.created_at).getTime();
      return !Number.isNaN(ts) && ts >= cutoff;
    }).length;

    const totalUsersCount = stats?.total_users ?? allUsers.length;
    const activeUsersCount =
      stats?.active_users ?? allUsers.filter((u) => u.is_active).length;
    const activeRate =
      totalUsersCount > 0
        ? Math.round((activeUsersCount / totalUsersCount) * 100)
        : 100;

    return {
      newUsers,
      newDocs,
      totalUsersCount,
      activeUsersCount,
      activeRate,
    };
  }, [allDocuments, allUsers, range, stats]);

  // Chart 1: Daily User Registration Trend (7d or 30d)
  const signupSeries: SignupPoint[] = useMemo(() => {
    const daysCount = range === '7d' ? 7 : 30;
    const now = new Date();
    const countsByDate: Record<string, number> = {};

    for (const u of allUsers) {
      const parsed = new Date(u.created_at);
      if (!Number.isNaN(parsed.getTime())) {
        const iso = toIsoDateLocal(parsed);
        countsByDate[iso] = (countsByDate[iso] || 0) + 1;
      }
    }

    const series: SignupPoint[] = [];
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

      series.push({
        date: iso,
        shortLabel,
        fullLabel: ddmm,
        count: countsByDate[iso] || 0,
      });
    }
    return series;
  }, [allUsers, lang, range]);

  const totalSignupsInSeries = useMemo(
    () => signupSeries.reduce((acc, pt) => acc + pt.count, 0),
    [signupSeries]
  );

  // Area Chart dataset
  const signupAreaData: AreaChartDatum[] = useMemo(
    () =>
      signupSeries.map((pt) => ({
        key: pt.date,
        shortLabel: pt.shortLabel,
        tooltipTitle:
          range === '7d' ? `${pt.shortLabel} (${pt.fullLabel})` : pt.fullLabel,
        tooltipValue: t('admin.chartSignupUnit', { count: pt.count }),
        value: pt.count,
        pointBadge: pt.count > 0 ? `+${pt.count}` : undefined,
      })),
    [range, signupSeries, t]
  );

  // Bar Chart dataset: Document Format Distribution
  const formatBarItems: BarChartDatum[] = useMemo(() => {
    const counts: Record<string, number> = {
      pdf: 0,
      docx: 0,
      pptx: 0,
      txt: 0,
      md: 0,
    };

    for (const doc of allDocuments) {
      const norm = (doc.file_type || '').toLowerCase().replace(/^\./, '').trim();
      if (norm in counts) {
        counts[norm] += 1;
      } else if (norm === 'doc') {
        counts.docx += 1;
      } else if (norm === 'ppt') {
        counts.pptx += 1;
      } else if (norm) {
        counts[norm] = (counts[norm] || 0) + 1;
      }
    }

    return CORE_FORMATS.map((fmt) => {
      const count = counts[fmt] || 0;
      const names = FORMAT_FULL_NAMES[fmt];
      return {
        id: fmt,
        shortLabel: fmt.toUpperCase(),
        fullLabel: lang === 'en' ? names.en : names.vi,
        value: count,
        tooltipValue: t('admin.chartDocsTotalBadge', { count }),
        onClick: () => router.push(`/admin/documents?type=${fmt}`),
      };
    });
  }, [allDocuments, lang, router, t]);

  const totalDocsCount = stats?.total_documents ?? allDocuments.length;
  const totalSubjectsCount = stats?.total_subjects ?? 0;

  if (isLoading) {
    return (
      <div className="w-full max-w-none space-y-5 pb-12 animate-pulse">
        <div className="h-20 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06]" />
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
        <div className="h-80 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06]" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-none space-y-5 pb-12">
      {/* 1. GREETING BANNER */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] px-6 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
              {t('admin.helloAdmin', { name: user?.name || 'Administrator' })}
            </h1>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25">
              <Shield size={12} className="shrink-0" />
              <span>{t('admin.systemAdminBadge')}</span>
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            {t('admin.overviewSubtitle')}
          </p>
        </div>

        {/* Time Range Segmented Pill (7d / 30d) */}
        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100/90 dark:bg-zinc-800/90 border border-slate-200/60 dark:border-white/[0.06] self-start sm:self-auto shrink-0">
          {(
            [
              { id: '7d' as const, label: t('admin.range7d') },
              { id: '30d' as const, label: t('admin.range30d') },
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

      {/* 2. ROW OF 4 SOFT PASTEL KPI STAT CARDS */}
      <section
        aria-label="System KPIs"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {/* Card 1: TOTAL USERS (Sky Pastel) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => router.push('/admin/users')}
          onKeyDown={(e) => e.key === 'Enter' && router.push('/admin/users')}
          className="group rounded-2xl border p-5 bg-sky-50/80 border-sky-200/60 dark:bg-sky-500/10 dark:border-sky-500/20 hover:border-sky-300/90 dark:hover:border-sky-400/40 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-sky-200/75">
              {t('admin.statTotalUsers')}
            </span>
            <span className="w-7 h-7 rounded-lg bg-sky-100/90 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              <ArrowUpRight size={15} />
            </span>
          </div>
          <div>
            <div className="text-3xl font-bold tabular-nums leading-none text-sky-900 dark:text-sky-100 mt-1">
              <AnimatedCounter value={periodMetrics.totalUsersCount} />
            </div>
            <p className="text-xs text-slate-500 dark:text-sky-200/70 mt-1.5 tabular-nums">
              {t('admin.kpiUsersSub', { count: periodMetrics.newUsers })}
            </p>
          </div>
        </div>

        {/* Card 2: ACTIVE USERS (Emerald Pastel) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => router.push('/admin/users')}
          onKeyDown={(e) => e.key === 'Enter' && router.push('/admin/users')}
          className="group rounded-2xl border p-5 bg-emerald-50/80 border-emerald-200/60 dark:bg-emerald-500/10 dark:border-emerald-500/20 hover:border-emerald-300/90 dark:hover:border-emerald-400/40 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-emerald-200/75">
              {t('admin.statActiveUsers')}
            </span>
            <span className="w-7 h-7 rounded-lg bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              <ArrowUpRight size={15} />
            </span>
          </div>
          <div>
            <div className="text-3xl font-bold tabular-nums leading-none text-emerald-900 dark:text-emerald-100 mt-1">
              <AnimatedCounter value={periodMetrics.activeUsersCount} />
            </div>
            <p className="text-xs text-slate-500 dark:text-emerald-200/70 mt-1.5 tabular-nums">
              {t('admin.kpiActiveSub', { rate: periodMetrics.activeRate })}
            </p>
          </div>
        </div>

        {/* Card 3: SUBJECTS (Indigo Pastel) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => router.push('/admin/documents')}
          onKeyDown={(e) => e.key === 'Enter' && router.push('/admin/documents')}
          className="group rounded-2xl border p-5 bg-indigo-50/80 border-indigo-200/60 dark:bg-indigo-500/10 dark:border-indigo-500/20 hover:border-indigo-300/90 dark:hover:border-indigo-400/40 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-indigo-200/75">
              {t('admin.statSubjects')}
            </span>
            <span className="w-7 h-7 rounded-lg bg-indigo-100/90 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              <ArrowUpRight size={15} />
            </span>
          </div>
          <div>
            <div className="text-3xl font-bold tabular-nums leading-none text-indigo-900 dark:text-indigo-100 mt-1">
              <AnimatedCounter value={totalSubjectsCount} />
            </div>
            <p className="text-xs text-slate-500 dark:text-indigo-200/70 mt-1.5">
              {t('admin.kpiSubjectsSub')}
            </p>
          </div>
        </div>

        {/* Card 4: DOCUMENTS (Orange Pastel) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => router.push('/admin/documents')}
          onKeyDown={(e) => e.key === 'Enter' && router.push('/admin/documents')}
          className="group rounded-2xl border p-5 bg-orange-50/80 border-orange-200/60 dark:bg-orange-500/10 dark:border-orange-500/20 hover:border-orange-300/90 dark:hover:border-orange-400/40 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-orange-200/75">
              {t('admin.statDocuments')}
            </span>
            <span className="w-7 h-7 rounded-lg bg-orange-100/90 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300 flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              <ArrowUpRight size={15} />
            </span>
          </div>
          <div>
            <div className="text-3xl font-bold tabular-nums leading-none text-orange-900 dark:text-orange-100 mt-1">
              <AnimatedCounter value={totalDocsCount} />
            </div>
            <p className="text-xs text-slate-500 dark:text-orange-200/70 mt-1.5 tabular-nums">
              {t('admin.kpiDocsSub', { count: periodMetrics.newDocs })}
            </p>
          </div>
        </div>
      </section>

      {/* 3. ROW OF 2 UPGRADED SYSTEM ANALYTICS CHARTS */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* LEFT CHART: User Registration Trend (Animated Smooth Area/Line Chart) */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp size={16} className="text-sky-600 dark:text-sky-400 shrink-0" />
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-zinc-100">
                  {t('admin.chartSignupTrendTitle')}
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                {range === '7d'
                  ? t('admin.chartSignupTrendSub7d')
                  : t('admin.chartSignupTrendSub30d')}
              </p>
            </div>

            <AnimatedCounter
              value={totalSignupsInSeries}
              formatter={(n) => t('admin.chartSignupTotalBadge', { count: n })}
              className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold tabular-nums shrink-0"
            />
          </div>

          <SmoothAreaChart
            data={signupAreaData}
            uniqueId="admin-signup-trend"
            animationKey={range}
            ariaLabel={t('admin.chartSignupTrendTitle')}
            yUnit=""
            minYMax={4}
            yStepRound={2}
            denseMode={range === '30d'}
          />
        </div>

        {/* RIGHT CHART: Documents by File Type (Staggered Animated Bar Chart) */}
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 size={16} className="text-blue-600 dark:text-sky-400 shrink-0" />
                <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-zinc-100">
                  {t('admin.chartDocsDistTitle')}
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                {t('admin.chartDocsDistSub')}
              </p>
            </div>

            <AnimatedCounter
              value={totalDocsCount}
              formatter={(n) => t('admin.chartDocsTotalBadge', { count: n })}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-semibold tabular-nums shrink-0"
            />
          </div>

          <AnimatedBarChart
            items={formatBarItems}
            animationKey={`formats-${totalDocsCount}`}
          />
        </div>
      </section>

      {/* 4. RECENT USERS TABLE CARD */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-3">
          <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            {t('admin.recentUsersTitle')}
          </h2>
          <Link
            href="/admin/users"
            className="text-xs font-semibold text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 inline-flex items-center gap-1 transition-colors"
          >
            <span>{t('admin.manageAllUsers')}</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-white/[0.06] bg-slate-50/70 dark:bg-zinc-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                <th className="py-3 px-6">{t('admin.colUser')}</th>
                <th className="py-3 px-4">{t('admin.colRole')}</th>
                <th className="py-3 px-4">{t('admin.colStatus')}</th>
                <th className="py-3 px-4 hidden sm:table-cell">{t('admin.colUsage')}</th>
                <th className="py-3 px-6 text-right">{t('admin.colCreatedAt')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-xs">
              {recentUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 px-6 text-center text-slate-500 dark:text-zinc-400"
                  >
                    {t('admin.emptyUsers')}
                  </td>
                </tr>
              ) : (
                recentUsers.map((item) => {
                  const avatarTone = getPastelAvatarClass(item.email || item.id);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-full border flex items-center justify-center text-[11px] font-bold overflow-hidden shrink-0 ${avatarTone}`}
                          >
                            {item.avatar_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={resolveMediaUrl(item.avatar_url) || ''}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              getInitials(item.name)
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                              {item.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                              {item.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium border ${
                            item.role === 'admin'
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25'
                              : 'bg-slate-100 text-slate-700 border-slate-200/70 dark:bg-zinc-800 dark:text-zinc-300 dark:border-white/[0.08]'
                          }`}
                        >
                          {item.role === 'admin' ? (
                            <Shield size={11} />
                          ) : (
                            <UserIcon size={11} />
                          )}
                          <span>
                            {item.role === 'admin'
                              ? t('admin.roleAdmin')
                              : t('admin.roleUser')}
                          </span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            item.is_active
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25'
                              : 'bg-rose-50 text-rose-700 border-rose-200/60 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.is_active ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          <span>
                            {item.is_active
                              ? t('admin.statusActive')
                              : t('admin.statusLocked')}
                          </span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 hidden sm:table-cell text-slate-500 dark:text-zinc-400 tabular-nums">
                        {t('admin.usageSummary', {
                          subjects: item.subject_count,
                          docs: item.document_count,
                        })}
                      </td>

                      <td className="py-3.5 px-6 text-right text-slate-500 dark:text-zinc-400 tabular-nums">
                        {new Date(item.created_at).toLocaleDateString(
                          lang === 'en' ? 'en-US' : 'vi-VN'
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
