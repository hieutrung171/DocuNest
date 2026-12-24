'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Sun,
  Moon,
  FileText,
  ClipboardCheck,
  MessageSquare,
  BookOpen,
  Flame,
  Folder,
  Users,
  Timer,
} from 'lucide-react';
import {
  ProductShowcase,
  type PreviewMode,
} from '@/components/landing/ProductShowcase';
import { FileTypeVisual } from '@/components/FileTypeVisual';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { DocuNestLogo } from '@/components/common/DocuNestLogo';
import { LanguageToggle } from '@/components/common/LanguageToggle';
import { SUBJECT_PALETTE } from '@/lib/subjectColors';

export default function LandingPage() {
  const { user, isLoading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const reduced = useReducedMotion();

  const workspaceHref = user?.role === 'admin' ? '/admin' : '/dashboard';
  const workspaceLabel =
    user?.role === 'admin' ? t('landing.navGoAdmin') : t('landing.navGoDashboard');

  const ctaHref = !isLoading && user ? workspaceHref : '/register';
  const ctaLabel = !isLoading && user ? workspaceLabel : t('landing.heroPrimaryCta');

  const [mode, setMode] = useState<PreviewMode>('rag');

  const enter = (delay: number) => ({
    initial: reduced ? (false as const) : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: {
      delay: reduced ? 0 : delay,
      duration: reduced ? 0 : 0.45,
      ease: 'easeOut' as const,
    },
  });

  const formats = ['pdf', 'docx', 'pptx'] as const;
  const obsidianSurface =
    'bg-gradient-to-b from-slate-800 to-slate-950 hover:from-slate-700 hover:to-slate-900 text-white border border-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_4px_12px_rgba(15,23,42,0.18)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_6px_18px_rgba(15,23,42,0.24)] dark:from-white dark:to-slate-100 dark:hover:from-slate-50 dark:hover:to-slate-200 dark:text-slate-950 dark:border-white/80';
  const primaryCtaClass = `group inline-flex h-11 px-5 items-center justify-center gap-2 rounded-xl text-sm font-semibold motion-safe:hover:-translate-y-0.5 transition-all ${obsidianSurface}`;
  const navbarCtaClass = `group inline-flex h-9 px-4 items-center justify-center gap-1.5 rounded-xl text-[13px] font-semibold transition-all ${obsidianSurface}`;
  const sectionTitleClass =
    'text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50';

  const strengths = [
    { icon: BookOpen, label: t('landing.strength1') },
    { icon: FileText, label: t('landing.strength2') },
    { icon: ClipboardCheck, label: t('landing.strength3') },
    { icon: Timer, label: t('landing.strength4') },
  ];

  const bentoFeatures = [
    {
      key: 'feat1',
      span: 'md:col-span-4',
      icon: Folder,
      preview: (
        <div className="divide-y divide-slate-200/60 dark:divide-zinc-800/80">
          {formats.map((format, i) => (
            <div
              key={format}
              className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileTypeVisual size="sm" fileType={format} />
                <span className="text-xs font-semibold text-slate-800 dark:text-zinc-100 truncate">
                  {t(`landing.previewSub${i + 1}`)}
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-zinc-400 shrink-0 tabular-nums">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: SUBJECT_PALETTE[i] }}
                />
                {t(`landing.bentoDocsCount${i + 1}`)}
              </span>
            </div>
          ))}
        </div>
      ),
    },
    {
      key: 'sharedFeature',
      span: 'md:col-span-2',
      icon: Users,
      preview: (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex -space-x-2">
              {[
                { initials: 'AN', cls: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300' },
                { initials: 'LM', cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300' },
                { initials: 'TH', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300' },
              ].map((m) => (
                <span
                  key={m.initials}
                  className={`grid size-7 place-items-center rounded-full border-2 border-slate-50 dark:border-zinc-950 text-[10px] font-bold ${m.cls}`}
                >
                  {m.initials}
                </span>
              ))}
            </span>
            <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
              {t('landing.studyTogether')}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-zinc-800/80">
            <span className="text-xs font-medium text-slate-700 dark:text-zinc-200 truncate">
              {t('landing.previewDocTitle')}
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 shrink-0">
              {t('share.studyBtn')} →
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'feat2',
      span: 'md:col-span-2',
      icon: BookOpen,
      preview: (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <strong className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
              {t('landing.previewSummaryKey1')}
            </strong>
            <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
              {t('landing.previewCitation1')}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
            {t('landing.previewSummaryLine1')}
          </p>
        </div>
      ),
    },
    {
      key: 'feat3',
      span: 'md:col-span-4',
      icon: ClipboardCheck,
      preview: (
        <div className="space-y-3">
          <div className="flex h-2 gap-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-zinc-800">
            <span className="w-2/5 rounded-full bg-sky-500" />
            <span className="w-2/5 rounded-full bg-indigo-500" />
            <span className="w-1/5 rounded-full bg-amber-500" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-zinc-300 tabular-nums">
              {[
                { label: `${t('quiz.easy')} 4`, dot: 'bg-sky-500' },
                { label: `${t('quiz.medium')} 4`, dot: 'bg-indigo-500' },
                { label: `${t('quiz.hard')} 2`, dot: 'bg-amber-500' },
              ].map((d) => (
                <span key={d.label} className="inline-flex items-center gap-1.5 font-medium">
                  <span className={`w-1.5 h-1.5 rounded-full ${d.dot}`} />
                  {d.label}
                </span>
              ))}
            </div>
            <span className="text-xs font-semibold text-sky-600 dark:text-sky-400">
              {t('landing.retryFive')} →
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'focusFeature',
      span: 'md:col-span-2',
      icon: Flame,
      preview: (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 motion-safe:animate-pulse" />
              <strong className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                25:00
              </strong>
            </div>
            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              {t('landing.sevenDays')}
            </span>
          </div>
          <div aria-hidden="true" className="grid grid-cols-7 gap-1">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => (
              <span
                key={day}
                className={`h-2 rounded-sm ${
                  day <= 5 ? 'bg-amber-400' : 'bg-slate-200/80 dark:bg-zinc-800'
                }`}
              />
            ))}
          </div>
        </div>
      ),
    },
    {
      key: 'feat4',
      span: 'md:col-span-4',
      icon: MessageSquare,
      preview: (
        <div className="space-y-2.5">
          <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-tr-sm bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-zinc-100 shadow-sm">
            {t('landing.previewQuestion')}
          </p>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
            {t('landing.previewAnswer')}{' '}
            <span className="font-semibold text-sky-600 dark:text-sky-400">
              [{t('chat.sourceNumber', { count: 1 })} · {t('landing.previewCitation2')}]
            </span>
          </p>
        </div>
      ),
    },
  ];

  const currentYear = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 flex flex-col selection:bg-sky-500/20">
      {/* 1. Sticky Glass Navbar */}
      <header className="sticky top-0 z-50 h-16 backdrop-blur-xl bg-white/75 dark:bg-zinc-950/75 border-b border-slate-200/60 dark:border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center shrink-0">
            <DocuNestLogo variant="full" size="sm" />
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-500 dark:text-zinc-400">
            <a
              href="#features"
              className="hover:text-slate-900 dark:hover:text-zinc-100 transition-colors"
            >
              {t('landing.navFeatures')}
            </a>
            <a
              href="#how-it-works"
              className="hover:text-slate-900 dark:hover:text-zinc-100 transition-colors"
            >
              {t('landing.navHowItWorks')}
            </a>
            <a
              href="#workspace-preview"
              className="hover:text-slate-900 dark:hover:text-zinc-100 transition-colors"
            >
              {t('landing.previewNavStudy')}
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <LanguageToggle />

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? t('common.lightMode') : t('common.darkMode')}
              aria-label={theme === 'dark' ? t('common.lightMode') : t('common.darkMode')}
              className="h-8 w-8 rounded-full flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <div className="h-4 w-px bg-slate-200 dark:bg-zinc-800 mx-0.5 hidden sm:block" />

            {!isLoading && user ? (
              <Link href={workspaceHref} className={navbarCtaClass}>
                <span>{workspaceLabel}</span>
                <ArrowRight
                  size={14}
                  className="group-hover:translate-x-0.5 transition-transform"
                />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="h-9 px-3.5 rounded-xl text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-zinc-800/70 text-xs sm:text-sm font-medium inline-flex items-center transition-colors"
                >
                  {t('landing.navSignIn')}
                </Link>
                <Link href="/register" className={navbarCtaClass}>
                  <span>{t('landing.navGetStarted')}</span>
                  <ArrowRight
                    size={14}
                    className="group-hover:translate-x-0.5 transition-transform"
                  />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* 2. Calm, Elevated Hero Section */}
        <section className="relative isolate bg-gradient-to-b from-[#F8FAFC] via-white to-white dark:from-zinc-950 dark:via-zinc-950 dark:to-zinc-900/80">
          {/* Ultra-fine dot texture softly masked behind Hero only */}
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 opacity-30 text-slate-400 dark:text-zinc-700 [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:20px_20px] [mask-image:radial-gradient(ellipse_at_55%_45%,black,transparent_72%)]"
          />

          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:py-24">
            {/* Left Column: Plain Eyebrow, Bold H1, Concise Subcopy, Dual CTAs */}
            <div className="min-w-0">
              <motion.p
                {...enter(0)}
                className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400"
              >
                {t('landing.studentWorkspace')}
              </motion.p>

              <motion.h1
                {...enter(0.06)}
                className="mt-4 text-4xl sm:text-5xl xl:text-[56px] font-extrabold tracking-tight leading-[1.08] text-slate-900 dark:text-white"
              >
                {t('landing.heroHeadlineLine1')}
                <span className="block text-slate-500 dark:text-zinc-400">
                  {t('landing.heroHeadlineLine2')}
                </span>
              </motion.h1>

              <motion.p
                {...enter(0.12)}
                className="mt-5 max-w-lg text-base leading-7 text-slate-600 dark:text-zinc-300"
              >
                {t('landing.heroSubheadline')}
              </motion.p>

              <motion.div
                {...enter(0.18)}
                className="mt-8 flex flex-wrap items-center gap-3"
              >
                <Link href={ctaHref} className={primaryCtaClass}>
                  <span>{ctaLabel}</span>
                  <ArrowRight
                    size={15}
                    className="group-hover:translate-x-0.5 transition-transform"
                  />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex h-11 px-5 items-center rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-700 text-sm font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 shadow-sm transition-colors"
                >
                  {t('landing.heroSecondaryCta')}
                </a>
              </motion.div>
            </div>

            {/* Right Column: Clean, Uncluttered Elevated Product Mockup */}
            <div id="documents-overview" className="min-w-0 scroll-mt-20 [perspective:1200px]">
              <motion.div
                initial={reduced ? false : { opacity: 0, y: 20 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  rotateY: reduced ? 0 : -3,
                  rotateX: reduced ? 0 : 1.5,
                }}
                whileHover={reduced ? undefined : { rotateY: 0, rotateX: 0 }}
                transition={{ duration: 0.55 }}
                className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-zinc-900 shadow-[0_2px_4px_rgba(15,23,42,0.04),0_20px_50px_-12px_rgba(15,23,42,0.12)] overflow-hidden"
              >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 px-5 py-3 bg-slate-50/70 dark:bg-zinc-950/60">
                  <div className="flex items-center gap-1.5">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="size-2 rounded-full bg-slate-300/80 dark:bg-zinc-700"
                      />
                    ))}
                    <span className="ml-2 text-xs font-medium text-slate-500 dark:text-zinc-400">
                      DocuNest / {t('landing.navDocuments')}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                    <Flame size={12} />
                    {t('landing.sevenDays')}
                  </span>
                </div>

                <div className="p-5 sm:p-6">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: SUBJECT_PALETTE[0] }}
                    />
                    <h2 className="text-base font-bold text-slate-900 dark:text-zinc-50">
                      {t('landing.previewSub1')}
                    </h2>
                  </div>

                  <ul className="mt-4 divide-y divide-slate-100 dark:divide-zinc-800/80">
                    {formats.map((format, i) => {
                      const key = ['previewDoc', 'previewDoc2', 'previewDoc3'][i];
                      return (
                        <li
                          key={format}
                          className="flex items-center gap-3.5 py-3.5 first:pt-2 last:pb-1 transition-transform duration-200 hover:translate-x-1"
                        >
                          <FileTypeVisual fileType={format} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800 dark:text-zinc-100">
                              {t(`landing.${key}Title`)}
                            </p>
                            <span className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                              {t(`landing.${key}Meta`)}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* 3. Quiet Single-Row Strengths Strip */}
        <section className="border-y border-slate-200/70 bg-white/80 dark:border-white/[0.06] dark:bg-zinc-900/50">
          <ul className="mx-auto grid max-w-7xl grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 px-5 py-5 sm:px-8">
            {strengths.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-600 dark:text-zinc-400"
              >
                <Icon className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" />
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* 4. Interactive Product Showcase (Tabbed Live Preview) */}
        <ProductShowcase mode={mode} select={setMode} />

        {/* 5. Flattened Asymmetric Bento Grid (6 Cards) */}
        <section
          id="features"
          className="mx-auto max-w-7xl scroll-mt-16 px-5 py-20 sm:px-8 sm:py-24"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              {t('landing.featuresEyebrow')}
            </p>
            <h2 className={`mt-2 ${sectionTitleClass}`}>
              {t('landing.featuresTitle')}
            </h2>
            <p className="mt-2.5 text-sm leading-6 text-slate-500 dark:text-zinc-400">
              {t('landing.featuresSubtitle')}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-6 gap-5">
            {bentoFeatures.map(({ key, span, icon: Icon, preview }, i) => (
              <motion.article
                key={key}
                whileHover={reduced ? undefined : { y: -3 }}
                initial={reduced ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: reduced ? 0 : i * 0.05, duration: 0.4 }}
                className={`group flex flex-col justify-between gap-5 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 p-6 shadow-sm hover:border-slate-300/80 dark:hover:border-white/15 transition-colors ${span}`}
              >
                <div>
                  <Icon
                    size={19}
                    className="text-slate-700 dark:text-zinc-300 mb-3.5"
                  />
                  <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-zinc-50">
                    {t(`landing.${key}Title`)}
                  </h3>
                  <p className="mt-1.5 text-sm leading-6 text-slate-600 dark:text-zinc-400">
                    {t(`landing.${key}Desc`)}
                  </p>
                </div>

                <div className="overflow-hidden rounded-xl bg-slate-50/80 dark:bg-zinc-950/50 p-4">
                  <div className="motion-safe:group-hover:scale-[1.02] transition-transform duration-500 ease-out">
                    {preview}
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        {/* 6. How It Works (3-Step Visual Timeline) */}
        <section
          id="how-it-works"
          className="scroll-mt-16 border-t border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900/50"
        >
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              {t('landing.howEyebrow')}
            </p>
            <h2 className={`mt-2 ${sectionTitleClass}`}>{t('landing.howTitle')}</h2>

            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {[1, 2, 3].map((step) => (
                <motion.li
                  key={step}
                  initial={reduced ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ delay: reduced ? 0 : (step - 1) * 0.08, duration: 0.4 }}
                >
                  <div className="flex items-center gap-4">
                    <span className="grid size-9 place-items-center rounded-xl bg-slate-100 text-xs font-bold font-mono text-slate-700 dark:bg-zinc-800 dark:text-zinc-200 shrink-0">
                      0{step}
                    </span>
                    {step < 3 && (
                      <motion.span
                        initial={reduced ? false : { scaleX: 0 }}
                        whileInView={{ scaleX: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.6, delay: 0.12 }}
                        className="origin-left hidden flex-1 border-t border-dashed border-slate-300 dark:border-zinc-700 md:block"
                      />
                    )}
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-zinc-50">
                    {t(`landing.step${step}Title`)}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-zinc-400">
                    {t(`landing.step${step}Desc`)}
                  </p>
                </motion.li>
              ))}
            </ol>
          </div>
        </section>

        {/* 7. Final Glossy CTA Banner */}
        <section
          id="get-started"
          className="mx-auto max-w-7xl scroll-mt-16 px-5 py-20 sm:px-8 sm:py-24"
        >
          <div className="relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6 rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950 shadow-xl shadow-slate-900/15 p-8 md:p-12 text-white">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_92%_12%,rgba(56,189,248,0.22),transparent_52%)]"
            />
            <div className="relative max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {t('landing.ctaTitle')}
              </h2>
              <p className="mt-2.5 text-sm leading-6 text-slate-300">
                {t('landing.ctaSubtitle')}
              </p>
            </div>
            <Link
              href={ctaHref}
              className="group relative inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white hover:bg-slate-100 px-5 text-sm font-semibold text-slate-900 shadow-sm transition-all motion-safe:hover:-translate-y-0.5 shrink-0"
            >
              <span>{!isLoading && user ? workspaceLabel : t('landing.freeStart')}</span>
              <ArrowRight
                size={15}
                className="group-hover:translate-x-0.5 transition-transform"
              />
            </Link>
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="bg-[#F8FAFC] dark:bg-zinc-950 border-t border-slate-200/70 dark:border-white/[0.06] py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0">
            <DocuNestLogo variant="full" size="sm" />
            <span className="hidden sm:inline-block h-3.5 w-px bg-slate-200 dark:bg-zinc-800" />
            <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
              {t('landing.footerDesc')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-zinc-400 shrink-0">
            <a
              href="#features"
              className="hover:text-slate-950 dark:hover:text-zinc-100 transition-colors"
            >
              {t('landing.navFeatures')}
            </a>
            <a
              href="#how-it-works"
              className="hover:text-slate-950 dark:hover:text-zinc-100 transition-colors"
            >
              {t('landing.navHowItWorks')}
            </a>
            {!isLoading && user ? (
              <Link
                href={workspaceHref}
                className="hover:text-slate-950 dark:hover:text-zinc-100 transition-colors"
              >
                {workspaceLabel}
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hover:text-slate-950 dark:hover:text-zinc-100 transition-colors"
                >
                  {t('landing.navSignIn')}
                </Link>
                <Link
                  href="/register"
                  className="hover:text-slate-950 dark:hover:text-zinc-100 transition-colors"
                >
                  {t('landing.navGetStarted')}
                </Link>
              </>
            )}
            <span className="text-slate-400 dark:text-zinc-500">
              © {currentYear} DocuNest
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
