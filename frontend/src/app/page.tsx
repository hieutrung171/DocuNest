'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  motion,
  useScroll,
  useTransform,
  useMotionValueEvent,
  useReducedMotion,
} from 'framer-motion';
import {
  ArrowRight,
  Sun,
  Moon,
  FolderKanban,
  FileText,
  ClipboardCheck,
  MessageSquare,
  Home,
  Check,
  BookOpen,
  Flame,
  UploadCloud,
  FolderOpen,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { DocuNestLogo } from '@/components/common/DocuNestLogo';
import { LanguageToggle } from '@/components/common/LanguageToggle';
import {
  EDITORIAL_EASE,
  ScrollProgressBar,
  InteractiveBentoQuiz,
  SpotlightCtaBanner,
} from '@/components/landing/LandingMotion';

export default function LandingPage() {
  const { user, isLoading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const prefersReduced = useReducedMotion();

  const [isScrolled, setIsScrolled] = useState(false);
  const [isSmUp, setIsSmUp] = useState(false);

  const heroSectionRef = useRef<HTMLElement | null>(null);

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', (latest) => {
    const next = latest > 20;
    setIsScrolled((prev) => (prev === next ? prev : next));
  });

  // Enable parallax only on sm+ screens where floating cards are positioned over the laptop frame
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(min-width: 640px)');
    const update = () => setIsSmUp(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, []);

  const { scrollYProgress: heroProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });

  const laptopParallaxY = useTransform(heroProgress, [0, 1], [0, 22]);
  const uploadCardParallaxY = useTransform(heroProgress, [0, 1], [0, -30]);
  const summaryCardParallaxY = useTransform(heroProgress, [0, 1], [0, -48]);

  const enableHeroMotion = !prefersReduced && isSmUp;

  const workspaceHref = user?.role === 'admin' ? '/admin' : '/dashboard';
  const workspaceLabel =
    user?.role === 'admin' ? t('landing.navGoAdmin') : t('landing.navGoDashboard');

  const steps = [
    {
      number: '01',
      title: t('landing.step1Title'),
      desc: t('landing.step1Desc'),
    },
    {
      number: '02',
      title: t('landing.step2Title'),
      desc: t('landing.step2Desc'),
    },
    {
      number: '03',
      title: t('landing.step3Title'),
      desc: t('landing.step3Desc'),
    },
  ];

  const heroLeftContainer = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: 0.08,
        delayChildren: 0.04,
      },
    },
  };

  const heroLeftItem = {
    hidden: { opacity: 0, y: 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: EDITORIAL_EASE },
    },
  };

  const bentoCardVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: (idx: number) => ({
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.5,
        delay: idx * 0.09,
        ease: EDITORIAL_EASE,
      },
    }),
  };

  const summaryBulletContainer = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: 0.12,
        delayChildren: 0.16,
      },
    },
  };

  const summaryBulletItem = {
    hidden: { opacity: 0, x: -8 },
    visible: {
      opacity: 1,
      x: 0,
      transition: { duration: 0.42, ease: EDITORIAL_EASE },
    },
  };

  const currentYear = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0F0F10] text-zinc-950 dark:text-zinc-50 flex flex-col selection:bg-zinc-900 selection:text-white dark:selection:bg-zinc-100 dark:selection:text-zinc-950">
      {/* Ultra-slim Scroll Progress Bar */}
      <ScrollProgressBar />

      {/* 1. Minimalist Sticky Frosted Navbar */}
      <header
        className={`sticky top-0 z-50 h-16 transition-all duration-300 border-b ${
          isScrolled
            ? 'bg-[#FAF9F6]/85 dark:bg-[#0F0F10]/85 backdrop-blur-md border-black/[0.06] dark:border-white/[0.08]'
            : 'bg-transparent border-transparent'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
          {/* Left: Clean Brand Logo */}
          <Link href="/" className="inline-flex items-center shrink-0">
            <DocuNestLogo variant="full" size="sm" />
          </Link>

          {/* Center: 4 Clean Navigation Links (No breadcrumbs) */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-500 dark:text-zinc-400">
            <a
              href="#features"
              className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
            >
              {t('landing.navFeatures')}
            </a>
            <a
              href="#documents-overview"
              className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
            >
              {t('landing.navDocuments')}
            </a>
            <a
              href="#how-it-works"
              className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
            >
              {t('landing.navHowItWorks')}
            </a>
            <a
              href="#get-started"
              className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
            >
              {t('landing.navStartAnchor')}
            </a>
          </nav>

          {/* Right: Language, Theme, Ghost Login & Pill Primary CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <LanguageToggle />

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? t('common.lightMode') : t('common.darkMode')}
              aria-label={theme === 'dark' ? t('common.lightMode') : t('common.darkMode')}
              className="h-8 w-8 rounded-full flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-800 mx-0.5 hidden sm:block" />

            {!isLoading && user ? (
              <Link
                href={workspaceHref}
                className="h-9 px-4 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors shadow-sm shadow-zinc-950/10"
              >
                <span>{workspaceLabel}</span>
                <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="h-9 px-3.5 rounded-full text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100/80 dark:hover:bg-zinc-800/70 text-xs sm:text-sm font-medium inline-flex items-center transition-colors"
                >
                  {t('landing.navSignIn')}
                </Link>
                <Link
                  href="/register"
                  className="h-9 px-4 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-xs sm:text-sm font-medium inline-flex items-center transition-colors shadow-sm shadow-zinc-950/10"
                >
                  {t('landing.navGetStarted')}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* 2. 2-Column Editorial Product Hero Section — Clean Warm Paper Canvas */}
        <section ref={heroSectionRef} className="relative overflow-x-clip bg-[#FAF9F6] dark:bg-[#0F0F10]">

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-14 sm:pt-20 lg:pt-24 pb-20 sm:pb-28 lg:pb-32">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-10 xl:gap-14 items-center">
              {/* Left Column: Crisp Editorial Copy & Actions (Staggered Reveal) */}
              <motion.div
                variants={heroLeftContainer}
                initial={prefersReduced ? false : 'hidden'}
                animate="visible"
                className="lg:col-span-5 text-left"
              >
                <motion.div variants={heroLeftItem} className="inline-flex items-center gap-2.5">
                  <span className="w-5 h-px bg-zinc-400 dark:bg-zinc-600" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                    {t('landing.heroEyebrow')}
                  </span>
                </motion.div>

                <motion.h1
                  variants={heroLeftItem}
                  className="mt-5 text-[36px] sm:text-5xl lg:text-[46px] xl:text-[50px] font-bold tracking-[-0.03em] leading-[1.09] text-zinc-950 dark:text-zinc-50"
                >
                  <span className="block">{t('landing.heroHeadlineLine1')}</span>
                  <span className="block mt-1.5">{t('landing.heroHeadlineLine2')}</span>
                </motion.h1>

                <motion.p
                  variants={heroLeftItem}
                  className="mt-5 text-base sm:text-[17px] text-zinc-600 dark:text-zinc-400 leading-[1.65] max-w-[460px]"
                >
                  {t('landing.heroSubheadline')}
                </motion.p>

                {/* Primary & Secondary CTAs */}
                <motion.div
                  variants={heroLeftItem}
                  className="mt-8 flex flex-wrap items-center gap-3"
                >
                  <Link
                    href={!isLoading && user ? workspaceHref : '/register'}
                    className="h-11 px-6 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-sm font-medium inline-flex items-center gap-2 transition-all shadow-sm shadow-zinc-950/15"
                  >
                    <span>
                      {!isLoading && user ? workspaceLabel : t('landing.heroPrimaryCta')}
                    </span>
                    <ArrowRight size={15} />
                  </Link>
                  <a
                    href="#how-it-works"
                    className="h-11 px-5 rounded-full border border-zinc-300 dark:border-zinc-700 bg-transparent hover:bg-zinc-950/[0.04] dark:hover:bg-white/[0.05] text-zinc-800 dark:text-zinc-200 text-sm font-medium inline-flex items-center transition-colors"
                  >
                    {t('landing.heroSecondaryCta')}
                  </a>
                </motion.div>

                {/* Understated Format Metadata */}
                <motion.div
                  variants={heroLeftItem}
                  className="mt-8 pt-6 border-t border-zinc-200/80 dark:border-white/[0.08] flex flex-wrap items-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400"
                >
                  <div className="inline-flex items-center gap-1.5">
                    {['PDF', 'DOCX', 'PPTX'].map((fmt) => (
                      <span
                        key={fmt}
                        className="px-1.5 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900 border border-zinc-200/90 dark:border-white/10 font-mono text-[10px] font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        {fmt}
                      </span>
                    ))}
                  </div>
                  <span className="text-zinc-300 dark:text-zinc-700">·</span>
                  <span>{t('landing.heroMicroNote')}</span>
                </motion.div>
              </motion.div>

              {/* Right Column: Architectural Static Stage + Laptop App Frame + 2 Protruding Floating Cards */}
              <div className="lg:col-span-7 relative sm:py-7 sm:px-5 lg:px-6">
                {/* Crisp Static Editorial Stage */}
                <div className="rounded-[28px] bg-[#F0EFEA] dark:bg-[#18181B] border border-black/[0.06] dark:border-white/[0.08] p-4 sm:p-7 lg:p-8">
                  {/* Main Laptop Frame with Scroll Parallax + Tactile Hover Zoom */}
                  <motion.div
                    initial={prefersReduced ? false : { opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.14, ease: EDITORIAL_EASE }}
                    style={enableHeroMotion ? { y: laptopParallaxY } : undefined}
                    className="relative z-10 hover:z-30 will-change-transform"
                  >
                  <motion.div
                    whileHover={prefersReduced ? undefined : { scale: 1.02, y: -4 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                    className="group/laptop will-change-transform"
                  >
                  {/* Laptop Screen Bezel */}
                  <div className="relative rounded-[20px] p-2 bg-zinc-900 dark:bg-zinc-800/95 ring-1 ring-zinc-950/10 dark:ring-white/10 shadow-[0_2px_6px_rgba(24,24,27,0.06),0_30px_70px_-20px_rgba(24,24,27,0.24)] group-hover/laptop:shadow-[0_10px_24px_rgba(24,24,27,0.1),0_40px_90px_-18px_rgba(24,24,27,0.34)] dark:shadow-[0_32px_72px_-20px_rgba(0,0,0,0.75)] dark:group-hover/laptop:shadow-[0_42px_96px_-18px_rgba(0,0,0,0.92)] transition-shadow duration-300">
                    {/* Inner App Viewport */}
                    <div className="rounded-[13px] border border-zinc-800/15 dark:border-white/[0.06] bg-white dark:bg-zinc-950 overflow-hidden">
                      {/* Slim Window Chrome */}
                      <div className="h-9 px-3.5 border-b border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/90 dark:bg-zinc-900/80 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                          <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                          <span className="w-2.5 h-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                        </div>
                        <div className="px-2.5 py-0.5 rounded-md bg-white dark:bg-zinc-950 border border-zinc-200/80 dark:border-white/[0.08] text-[10px] font-medium text-zinc-600 dark:text-zinc-400 truncate">
                          {t('landing.previewWindowTitle')}
                        </div>
                        <div className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-[10px] font-medium text-amber-700 dark:text-amber-400 shrink-0">
                          <Flame size={10} className="text-amber-500 fill-amber-500/30" />
                          <span>{t('landing.previewRagReady')}</span>
                        </div>
                      </div>

                      {/* Clean Document Management Workspace */}
                      <div className="grid grid-cols-12 min-h-[296px] sm:min-h-[330px] text-left">
                        {/* Mini Sidebar */}
                        <div className="hidden sm:flex sm:col-span-4 flex-col p-3 bg-zinc-50/75 dark:bg-zinc-900/45 border-r border-zinc-200/80 dark:border-white/[0.06] space-y-3">
                          <div className="h-7 px-2.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 text-[10px] font-medium flex items-center justify-center gap-1.5">
                            <UploadCloud size={11} />
                            <span className="truncate">{t('nav.uploadDocument')}</span>
                          </div>

                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-zinc-500 dark:text-zinc-400">
                              <Home size={12} className="text-zinc-400 shrink-0" />
                              <span className="truncate">{t('landing.previewNavHome')}</span>
                            </div>
                            <div className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-zinc-200/75 dark:bg-zinc-800 text-zinc-950 dark:text-zinc-100 text-[11px] font-medium">
                              <FolderOpen size={12} className="text-zinc-900 dark:text-zinc-100 shrink-0" />
                              <span className="truncate">{t('landing.navDocuments')}</span>
                            </div>
                            <div className="flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-zinc-500 dark:text-zinc-400">
                              <FileText size={12} className="text-zinc-400 shrink-0" />
                              <span className="truncate">{t('landing.previewNavSummaries')}</span>
                            </div>
                            <div className="flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-zinc-500 dark:text-zinc-400">
                              <ClipboardCheck size={12} className="text-zinc-400 shrink-0" />
                              <span className="truncate">{t('landing.previewNavMockExam')}</span>
                            </div>
                            <div className="flex items-center gap-2 px-2 py-1.5 rounded-md text-[11px] text-zinc-500 dark:text-zinc-400">
                              <MessageSquare size={12} className="text-zinc-400 shrink-0" />
                              <span className="truncate">{t('landing.previewNavChat')}</span>
                            </div>
                          </div>

                          {/* Subjects */}
                          <div className="pt-2.5 border-t border-zinc-200/80 dark:border-white/[0.06] space-y-1">
                            <p className="px-2 text-[9px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                              {t('landing.previewSidebarSubjects')}
                            </p>
                            {[
                              { color: 'bg-rose-500', name: t('landing.previewSub1'), count: 4, active: true },
                              { color: 'bg-blue-500', name: t('landing.previewSub2'), count: 3, active: false },
                              { color: 'bg-amber-500', name: t('landing.previewSub3'), count: 5, active: false },
                            ].map((sub) => (
                              <div
                                key={sub.name}
                                className={`flex items-center justify-between px-2 py-1 rounded-md text-[11px] ${
                                  sub.active
                                    ? 'bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100 font-medium'
                                    : 'text-zinc-500 dark:text-zinc-400'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 truncate">
                                  <span className={`w-1.5 h-1.5 rounded-full ${sub.color} shrink-0`} />
                                  <span className="truncate">{sub.name}</span>
                                </span>
                                <span className="text-[10px] font-mono text-zinc-400">{sub.count}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Main Document Manager Area */}
                        <div className="col-span-12 sm:col-span-8 p-4 bg-white dark:bg-zinc-950 flex flex-col justify-between gap-4">
                          <div className="space-y-3.5">
                            {/* Header & Filters */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                                <span className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                                  {t('landing.previewSub1')}
                                </span>
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="px-2 py-0.5 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-[10px] font-medium">
                                  {t('landing.previewFilterAll')}
                                </span>
                                {['PDF', 'DOCX', 'PPTX'].map((tag) => (
                                  <span
                                    key={tag}
                                    className="px-1.5 py-0.5 rounded-md border border-zinc-200/80 dark:border-white/[0.08] text-[10px] font-mono text-zinc-500 dark:text-zinc-400"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {/* Clean File List */}
                            <div className="space-y-2">
                              {[
                                {
                                  ext: 'PDF',
                                  badgeClass:
                                    'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
                                  title: t('landing.previewDocTitle'),
                                  meta: t('landing.previewDocMeta'),
                                  status: t('landing.previewStatusSummarized'),
                                  active: true,
                                },
                                {
                                  ext: 'DOCX',
                                  badgeClass:
                                    'bg-zinc-500/10 text-zinc-700 dark:text-zinc-300 border-zinc-300/80 dark:border-zinc-700',
                                  title: t('landing.previewDoc2Title'),
                                  meta: t('landing.previewDoc2Meta'),
                                  status: t('landing.previewStatusSummarized'),
                                  active: false,
                                },
                                {
                                  ext: 'PPTX',
                                  badgeClass:
                                    'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
                                  title: t('landing.previewDoc3Title'),
                                  meta: t('landing.previewDoc3Meta'),
                                  status: t('landing.previewStatusReady'),
                                  active: false,
                                },
                              ].map((doc) => (
                                <motion.div
                                  key={doc.title}
                                  whileHover={prefersReduced ? undefined : { x: 4 }}
                                  transition={{ type: 'spring', stiffness: 440, damping: 30 }}
                                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 transition-colors cursor-default ${
                                    doc.active
                                      ? 'bg-zinc-50 dark:bg-zinc-900/70 border-zinc-300/90 dark:border-zinc-700 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80'
                                      : 'bg-white dark:bg-zinc-950 border-zinc-200/75 dark:border-white/[0.07] hover:bg-zinc-50 dark:hover:bg-zinc-900/70 hover:border-zinc-300/80 dark:hover:border-zinc-700/80'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className={`w-8 h-8 rounded-lg border flex items-center justify-center text-[9px] font-mono font-semibold shrink-0 ${doc.badgeClass}`}
                                    >
                                      {doc.ext}
                                    </span>
                                    <div className="min-w-0">
                                      <p className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                        {doc.title}
                                      </p>
                                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                                        {doc.meta}
                                      </p>
                                    </div>
                                  </div>
                                  <span className="shrink-0 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800/90 border border-zinc-200/70 dark:border-white/[0.06] text-[10px] font-medium text-zinc-600 dark:text-zinc-300">
                                    {doc.status}
                                  </span>
                                </motion.div>
                              ))}
                            </div>
                          </div>

                          {/* Subtle Footer Row Inside Mockup */}
                          <div className="pt-2.5 border-t border-zinc-100 dark:border-white/[0.06] flex items-center justify-between text-[10px] text-zinc-400 dark:text-zinc-500">
                            <span className="tabular-nums">{t('landing.bentoDocsCount1')}</span>
                            <span className="font-mono">PDF · DOCX · PPTX</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Slim Laptop Base Lip */}
                  <div
                    aria-hidden="true"
                    className="hidden sm:block mx-auto w-[96%] h-3 rounded-b-xl bg-gradient-to-b from-zinc-200 via-zinc-200/90 to-zinc-300/90 dark:from-zinc-700 dark:via-zinc-800 dark:to-zinc-900 border-x border-b border-zinc-300/80 dark:border-zinc-700/70 shadow-[0_14px_28px_-12px_rgba(24,24,27,0.28)]"
                  >
                    <div className="w-14 h-1 rounded-b-full bg-zinc-400/50 dark:bg-zinc-600/60 mx-auto" />
                  </div>
                  </motion.div>
                </motion.div>
                </div>

                {/* 2 Floating Cards: Stacked cleanly on mobile, protruding naturally past stage edges on sm+ */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:mt-0 sm:block">
                  {/* Floating Card 1: Drag-and-Drop Upload (Bottom-Left) */}
                  <motion.div
                    initial={prefersReduced ? false : { opacity: 0, y: 22 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.28, ease: EDITORIAL_EASE }}
                    style={enableHeroMotion ? { y: uploadCardParallaxY } : undefined}
                    className="sm:absolute sm:left-0 sm:bottom-0 z-20 hover:z-40 sm:w-[244px] will-change-transform"
                  >
                    <motion.div
                      animate={enableHeroMotion ? { y: [0, -5, 0] } : undefined}
                      transition={
                        enableHeroMotion
                          ? { duration: 5.8, repeat: Infinity, ease: 'easeInOut' }
                          : undefined
                      }
                    >
                      <motion.div
                        whileHover={prefersReduced ? undefined : { scale: 1.06, y: -6 }}
                        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                        className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200/90 dark:border-white/10 hover:border-zinc-300 dark:hover:border-white/25 p-3.5 text-left shadow-[0_2px_8px_rgba(24,24,27,0.04),0_20px_44px_-12px_rgba(24,24,27,0.16)] hover:shadow-2xl dark:shadow-[0_14px_38px_-10px_rgba(0,0,0,0.65)] dark:hover:shadow-[0_28px_60px_-10px_rgba(0,0,0,0.85)] transition-[box-shadow,border-color] duration-300 cursor-default will-change-transform"
                      >
                      <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/80 dark:bg-zinc-950/60 px-3 py-2.5 flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 shrink-0">
                          <UploadCloud size={15} strokeWidth={1.8} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {t('landing.floatingUploadTitle')}
                          </p>
                          <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {t('landing.floatingUploadHint')}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/75 dark:border-white/[0.06]">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {t('landing.floatingUploadFile')}
                          </p>
                          <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                            {t('landing.floatingUploadDone')}
                          </p>
                        </div>
                        <span className="w-5 h-5 rounded-full bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 flex items-center justify-center shrink-0">
                          <Check size={11} strokeWidth={2.6} />
                        </span>
                      </div>
                      </motion.div>
                    </motion.div>
                  </motion.div>

                  {/* Floating Card 2: Structured Document Summary & Citations (Top-Right) */}
                  <motion.div
                    initial={prefersReduced ? false : { opacity: 0, y: 22 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.36, ease: EDITORIAL_EASE }}
                    style={enableHeroMotion ? { y: summaryCardParallaxY } : undefined}
                    className="sm:absolute sm:right-0 sm:top-0 z-20 hover:z-40 sm:w-[258px] will-change-transform"
                  >
                    <motion.div
                      animate={enableHeroMotion ? { y: [0, 5, 0] } : undefined}
                      transition={
                        enableHeroMotion
                          ? { duration: 6.6, delay: 0.4, repeat: Infinity, ease: 'easeInOut' }
                          : undefined
                      }
                    >
                      <motion.div
                        whileHover={prefersReduced ? undefined : { scale: 1.06, y: -6 }}
                        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                        className="rounded-2xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200/90 dark:border-white/10 hover:border-zinc-300 dark:hover:border-white/25 p-3.5 text-left shadow-[0_2px_8px_rgba(24,24,27,0.04),0_20px_44px_-12px_rgba(24,24,27,0.16)] hover:shadow-2xl dark:shadow-[0_14px_38px_-10px_rgba(0,0,0,0.65)] dark:hover:shadow-[0_28px_60px_-10px_rgba(0,0,0,0.85)] transition-[box-shadow,border-color] duration-300 cursor-default will-change-transform"
                      >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-100 dark:border-white/[0.06]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <FileText size={13} className="text-zinc-500 dark:text-zinc-400 shrink-0" />
                          <span className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {t('landing.previewSummaryLabel')}
                          </span>
                        </div>
                        <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[9px] font-mono text-zinc-600 dark:text-zinc-400 shrink-0">
                          {t('landing.bentoSummaryTag')}
                        </span>
                      </div>

                      <div className="mt-2.5 space-y-2">
                        <div className="text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100 mr-1">
                            {t('landing.previewSummaryKey1')}:
                          </span>
                          <span>{t('landing.previewSummaryLine1')}</span>
                        </div>
                        <div className="text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100 mr-1">
                            {t('landing.previewSummaryKey2')}:
                          </span>
                          <span className="font-mono text-[10px] text-zinc-700 dark:text-zinc-300">
                            f(n) = g(n) + h(n)
                          </span>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-zinc-100 dark:border-white/[0.06] flex items-center gap-1.5">
                        <BookOpen size={11} className="text-zinc-400 shrink-0" />
                        <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-white/10 text-[10px] font-mono text-zinc-700 dark:text-zinc-300">
                          [{t('landing.previewCitation1')}]
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-white/10 text-[10px] font-mono text-zinc-700 dark:text-zinc-300">
                          [{t('landing.previewCitation2')}]
                        </span>
                      </div>
                      </motion.div>
                    </motion.div>
                  </motion.div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Core Features — Subtle Monochrome Bento Grid (Warm Editorial Secondary Paper) */}
        <section
          id="features"
          className="scroll-mt-16 bg-[#F4F3EE] dark:bg-[#141416] border-t border-black/[0.06] dark:border-white/[0.08] pt-16 sm:pt-20 pb-16 sm:pb-24 px-4 sm:px-6"
        >
          <div className="max-w-6xl mx-auto">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
              className="max-w-xl"
            >
              <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
                {t('landing.featuresEyebrow')}
              </p>
              <h2 className="mt-2.5 text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                {t('landing.featuresTitle')}
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-zinc-500 dark:text-zinc-400 leading-relaxed">
                {t('landing.featuresSubtitle')}
              </p>
            </motion.div>

            {/* Bento Grid: 7+5 top row, 5+7 bottom row */}
            <div
              id="documents-overview"
              className="scroll-mt-24 mt-10 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5"
            >
              {/* Card 1 (7 cols): Subject-based Organization */}
              <motion.div
                custom={0}
                variants={bentoCardVariants}
                initial={prefersReduced ? false : 'hidden'}
                whileInView="visible"
                whileHover={prefersReduced ? undefined : { y: -4 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                className="group lg:col-span-7 rounded-2xl bg-white dark:bg-[#18181B] border border-black/[0.07] dark:border-white/[0.08] p-6 flex flex-col justify-between gap-6 hover:border-black/[0.15] dark:hover:border-white/[0.16] hover:shadow-[0_18px_40px_-16px_rgba(24,24,27,0.1)] dark:hover:shadow-[0_20px_48px_-16px_rgba(0,0,0,0.65)] transition-[border-color,box-shadow] duration-300"
              >
                <div className="space-y-2.5 max-w-md">
                  <div className="w-9 h-9 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-zinc-950 flex items-center justify-center text-zinc-700 dark:text-zinc-300">
                    <FolderKanban size={17} strokeWidth={1.75} />
                  </div>
                  <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-100">
                    {t('landing.feat1Title')}
                  </h3>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {t('landing.feat1Desc')}
                  </p>
                </div>

                {/* Mini UI Graphic: Course Folders with Smooth Row Hover & Group Zoom */}
                <div className="rounded-xl overflow-hidden border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-950">
                  <div
                    className={`p-3.5 space-y-2 ${
                      prefersReduced
                        ? ''
                        : 'transition-transform duration-300 ease-out group-hover:scale-[1.03] will-change-transform'
                    }`}
                  >
                  {[
                    {
                      color: 'bg-rose-500',
                      name: t('landing.previewSub1'),
                      meta: t('landing.bentoDocsCount1'),
                      tags: ['PDF', 'PPTX'],
                    },
                    {
                      color: 'bg-blue-500',
                      name: t('landing.previewSub2'),
                      meta: t('landing.bentoDocsCount2'),
                      tags: ['PDF', 'DOCX'],
                    },
                    {
                      color: 'bg-amber-500',
                      name: t('landing.previewSub3'),
                      meta: t('landing.bentoDocsCount3'),
                      tags: ['PDF', 'MD'],
                    },
                  ].map((item) => (
                    <motion.div
                      key={item.name}
                      whileHover={prefersReduced ? undefined : { x: 4 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-zinc-100 dark:border-white/[0.06] bg-zinc-50/60 dark:bg-zinc-900/50 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/70 hover:border-zinc-200/90 dark:hover:border-white/10 transition-colors cursor-default"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-2 h-2 rounded-full ${item.color} shrink-0`} />
                        <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-1.5 py-0.5 rounded text-[10px] font-mono text-zinc-500 dark:text-zinc-400 bg-white dark:bg-zinc-950 border border-zinc-200/80 dark:border-white/[0.08]"
                          >
                            {tag}
                          </span>
                        ))}
                        <span className="text-[11px] text-zinc-400 ml-1 hidden sm:inline tabular-nums">
                          {item.meta}
                        </span>
                      </div>
                    </motion.div>
                  ))}
                  </div>
                </div>
              </motion.div>

              {/* Card 2 (5 cols): Focused Summaries (Staggered Bullet Reveal + Group Zoom) */}
              <motion.div
                custom={1}
                variants={bentoCardVariants}
                initial={prefersReduced ? false : 'hidden'}
                whileInView="visible"
                whileHover={prefersReduced ? undefined : { y: -4 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                className="group lg:col-span-5 rounded-2xl bg-white dark:bg-[#18181B] border border-black/[0.07] dark:border-white/[0.08] p-6 flex flex-col justify-between gap-6 hover:border-black/[0.15] dark:hover:border-white/[0.16] hover:shadow-[0_18px_40px_-16px_rgba(24,24,27,0.1)] dark:hover:shadow-[0_20px_48px_-16px_rgba(0,0,0,0.65)] transition-[border-color,box-shadow] duration-300"
              >
                <div className="space-y-2.5">
                  <div className="w-9 h-9 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-zinc-950 flex items-center justify-center text-zinc-700 dark:text-zinc-300">
                    <FileText size={17} strokeWidth={1.75} />
                  </div>
                  <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-100">
                    {t('landing.feat2Title')}
                  </h3>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {t('landing.feat2Desc')}
                  </p>
                </div>

                {/* Mini UI Graphic: Clean Summary Sheet with Staggered Bullets & Group Zoom */}
                <div className="rounded-xl overflow-hidden border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-950">
                  <div
                    className={`p-4 space-y-3 ${
                      prefersReduced
                        ? ''
                        : 'transition-transform duration-300 ease-out group-hover:scale-[1.03] will-change-transform'
                    }`}
                  >
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-100 dark:border-white/[0.06]">
                    <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/[0.08] px-2 py-0.5 rounded-md">
                      {t('landing.bentoSummaryTag')}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                      f(n) = g(n) + h(n)
                    </span>
                  </div>
                  <motion.div
                    variants={summaryBulletContainer}
                    initial={prefersReduced ? false : 'hidden'}
                    whileInView="visible"
                    viewport={{ once: true, amount: 0.25 }}
                    className="space-y-2.5"
                  >
                    {[
                      t('landing.bentoSummaryBullet1'),
                      t('landing.bentoSummaryBullet2'),
                      t('landing.previewSummaryLine2'),
                    ].map((line, i) => (
                      <motion.div
                        key={i}
                        variants={summaryBulletItem}
                        className="flex items-start gap-2.5 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed"
                      >
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 shrink-0" />
                        <span>{line}</span>
                      </motion.div>
                    ))}
                  </motion.div>
                  </div>
                </div>
              </motion.div>

              {/* Card 3 (5 cols): Interactive Quiz, Mock Exam & Streak */}
              <motion.div
                custom={2}
                variants={bentoCardVariants}
                initial={prefersReduced ? false : 'hidden'}
                whileInView="visible"
                whileHover={prefersReduced ? undefined : { y: -4 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                className="group lg:col-span-5 rounded-2xl bg-white dark:bg-[#18181B] border border-black/[0.07] dark:border-white/[0.08] p-6 flex flex-col justify-between gap-6 hover:border-black/[0.15] dark:hover:border-white/[0.16] hover:shadow-[0_18px_40px_-16px_rgba(24,24,27,0.1)] dark:hover:shadow-[0_20px_48px_-16px_rgba(0,0,0,0.65)] transition-[border-color,box-shadow] duration-300"
              >
                <div className="space-y-2.5">
                  <div className="w-9 h-9 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-zinc-950 flex items-center justify-center text-zinc-700 dark:text-zinc-300">
                    <ClipboardCheck size={17} strokeWidth={1.75} />
                  </div>
                  <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-100">
                    {t('landing.feat3Title')}
                  </h3>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {t('landing.feat3Desc')}
                  </p>
                </div>

                {/* Interactive Quiz Micro-interaction */}
                <InteractiveBentoQuiz
                  question={t('landing.bentoQuizQuestion')}
                  options={[
                    { key: 'A', label: t('landing.bentoQuizOptA') },
                    { key: 'B', label: t('landing.bentoQuizOptB') },
                    { key: 'C', label: t('landing.bentoQuizOptC') },
                  ]}
                  correctKey="B"
                  streakLabel={t('landing.previewRagReady')}
                />
              </motion.div>

              {/* Card 4 (7 cols): Grounded Q&A */}
              <motion.div
                custom={3}
                variants={bentoCardVariants}
                initial={prefersReduced ? false : 'hidden'}
                whileInView="visible"
                whileHover={prefersReduced ? undefined : { y: -4 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                className="group lg:col-span-7 rounded-2xl bg-white dark:bg-[#18181B] border border-black/[0.07] dark:border-white/[0.08] p-6 flex flex-col justify-between gap-6 hover:border-black/[0.15] dark:hover:border-white/[0.16] hover:shadow-[0_18px_40px_-16px_rgba(24,24,27,0.1)] dark:hover:shadow-[0_20px_48px_-16px_rgba(0,0,0,0.65)] transition-[border-color,box-shadow] duration-300"
              >
                <div className="space-y-2.5 max-w-md">
                  <div className="w-9 h-9 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-neutral-50 dark:bg-zinc-950 flex items-center justify-center text-zinc-700 dark:text-zinc-300">
                    <MessageSquare size={17} strokeWidth={1.75} />
                  </div>
                  <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-100">
                    {t('landing.feat4Title')}
                  </h3>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    {t('landing.feat4Desc')}
                  </p>
                </div>

                {/* Mini UI Graphic: Grounded Citation Excerpt with Group Zoom */}
                <div className="rounded-xl overflow-hidden border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-950">
                  <div
                    className={`p-4 space-y-3 ${
                      prefersReduced
                        ? ''
                        : 'transition-transform duration-300 ease-out group-hover:scale-[1.03] will-change-transform'
                    }`}
                  >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-zinc-600 dark:text-zinc-400">
                      <BookOpen size={12} className="text-zinc-400" />
                      {t('landing.bentoRagSource')}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400 truncate">
                      {t('landing.previewDocTitle')}
                    </span>
                  </div>

                  <blockquote className="pl-3.5 border-l-2 border-zinc-300 dark:border-zinc-700 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    {t('landing.bentoRagQuote')}
                  </blockquote>

                  <div className="flex items-center flex-wrap gap-2 pt-1">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-white/10 text-[11px] font-mono font-medium text-zinc-700 dark:text-zinc-300">
                      [{t('landing.previewCitation1')}]
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-white/10 text-[11px] font-mono font-medium text-zinc-700 dark:text-zinc-300">
                      [{t('landing.previewCitation2')}]
                    </span>
                  </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* 5. How It Works — Clean 3-Column Editorial Top-Rule Grid (Warm Paper Contrast Band) */}
        <section
          id="how-it-works"
          className="scroll-mt-16 bg-[#FAF9F6] dark:bg-[#0F0F10] py-16 sm:py-24 px-4 sm:px-6 border-t border-black/[0.06] dark:border-white/[0.08]"
        >
          <div className="max-w-6xl mx-auto">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
              className="max-w-xl"
            >
              <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
                {t('landing.howEyebrow')}
              </p>
              <h2 className="mt-2.5 text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                {t('landing.howTitle')}
              </h2>
            </motion.div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8">
              {steps.map((step, idx) => (
                <div key={step.number} className="pt-0">
                  <motion.div
                    initial={prefersReduced ? false : { scaleX: 0 }}
                    whileInView={{ scaleX: 1 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{
                      duration: 0.65,
                      delay: idx * 0.16,
                      ease: EDITORIAL_EASE,
                    }}
                    className="h-px w-full bg-zinc-200 dark:bg-zinc-800 origin-left"
                  />
                  <motion.div
                    initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{
                      duration: 0.5,
                      delay: idx * 0.16 + 0.08,
                      ease: EDITORIAL_EASE,
                    }}
                    className="pt-5"
                  >
                    <p className="text-xs font-mono text-zinc-400 mb-3">{step.number}</p>
                    <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-100">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      {step.desc}
                    </p>
                  </motion.div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Crisp Monochrome Final CTA Box with Scale Reveal & Hover Spotlight (Warm Secondary Paper Band) */}
        <section
          id="get-started"
          className="scroll-mt-20 bg-[#F4F3EE] dark:bg-[#141416] border-t border-black/[0.06] dark:border-white/[0.08] py-16 sm:py-24 px-4 sm:px-6"
        >
          <div className="max-w-6xl mx-auto">
            <SpotlightCtaBanner>
              <div className="max-w-2xl mx-auto">
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                  {t('landing.ctaTitle')}
                </h2>
                <p className="mt-3 text-sm sm:text-base text-zinc-400 leading-relaxed">
                  {t('landing.ctaSubtitle')}
                </p>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    href={!isLoading && user ? workspaceHref : '/register'}
                    className="h-11 px-6 rounded-full bg-white text-zinc-950 hover:bg-zinc-200 text-sm font-medium inline-flex items-center gap-2 transition-colors"
                  >
                    <span>
                      {!isLoading && user ? workspaceLabel : t('landing.heroPrimaryCta')}
                    </span>
                    <ArrowRight size={15} />
                  </Link>
                  {!isLoading && !user && (
                    <Link
                      href="/login"
                      className="h-11 px-5 rounded-full border border-zinc-700 text-zinc-200 hover:bg-zinc-800 text-sm font-medium inline-flex items-center transition-colors"
                    >
                      {t('landing.navSignIn')}
                    </Link>
                  )}
                </div>
              </div>
            </SpotlightCtaBanner>
          </div>
        </section>
      </main>

      {/* Compact Single-Row Footer */}
      <footer className="bg-[#FAF9F6] dark:bg-[#0F0F10] border-t border-black/[0.06] dark:border-white/[0.08] py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0">
            <DocuNestLogo variant="full" size="sm" />
            <span className="hidden sm:inline-block h-3.5 w-px bg-zinc-200 dark:bg-zinc-800" />
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              {t('landing.footerDesc')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
            <a
              href="#features"
              className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
            >
              {t('landing.navFeatures')}
            </a>
            <a
              href="#how-it-works"
              className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
            >
              {t('landing.navHowItWorks')}
            </a>
            {!isLoading && user ? (
              <Link
                href={workspaceHref}
                className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
              >
                {workspaceLabel}
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
                >
                  {t('landing.navSignIn')}
                </Link>
                <Link
                  href="/register"
                  className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
                >
                  {t('landing.navGetStarted')}
                </Link>
              </>
            )}
            <span className="text-zinc-400 dark:text-zinc-600">
              {t('landing.footerCopyright', { year: currentYear })}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
