'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, ClipboardCheck, FileText, Flame, Moon, Sun, Upload, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { DocuNestLogo } from '@/components/common/DocuNestLogo';
import { LanguageToggle } from '@/components/common/LanguageToggle';
import { FileTypeVisual } from '@/components/FileTypeVisual';
import { ProductShowcase, Workspace, frame } from '@/components/landing/ProductShowcase';

const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-slate-800 to-slate-950 px-5 py-3 font-semibold text-white shadow-sm ring-1 ring-inset ring-white/10 dark:from-white dark:to-slate-100 dark:text-zinc-950';
const links = [
  ['#features','navFeatures'], ['#workspace-preview','previewNavStudy'], ['#how-it-works','navHowItWorks'],
];
const formats = ['pdf','docx','pptx','txt','md'];

export default function LandingPage() {
  const { user, isLoading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const href = user?.role === 'admin' ? '/admin' : user ? '/dashboard' : '/login';
  const label = t(user?.role === 'admin' ? 'landing.navGoAdmin' : 'landing.navGoDashboard');
  const cards = [
    { title:'feat1Title', text:'fileHint', visual:
      <div className="flex flex-wrap justify-center gap-4">{formats.map(format => <FileTypeVisual key={format} fileType={format} size="sm"/>)}</div> },
    { title:'studyTogether', text:'privateStudy', visual:
      <div className="flex flex-wrap items-center justify-center gap-4 text-sm"><Users size={18}/>@minhan
        <span className="text-zinc-500 dark:text-zinc-400">{t('landing.viewOnly')}</span>
      </div> },
    { title:'previewNavNotes', text:'markdownHint', visual:
      <div className="flex items-center justify-center gap-4 text-sm font-medium">
        <FileTypeVisual fileType="md" size="sm"/> A-star.md
      </div> },
    { title:'streakTitle', text:'idleHint', visual:
      <div className="flex flex-wrap items-center justify-center gap-5">
        <div className="grid grid-cols-7 gap-1.5" aria-hidden>{Array.from({length:28},(_,i) =>
          <span key={i} className={`size-4 rounded-[4px] ${i>=21 ? 'bg-emerald-600' : i%3 ? 'bg-emerald-600/20' : 'bg-zinc-200 dark:bg-zinc-700'}`}/>)}</div>
        <span className="flex items-center gap-2 text-sm font-semibold"><Flame size={18} className="text-amber-500"/>{t('landing.sevenDays')}</span>
      </div> },
  ];
  const nav = links.map(([target,key]) => <a key={target} className="hover:underline underline-offset-4" href={target}>{t('landing.'+key)}</a>);

  return (
    <div className="min-h-screen [&_*]:!transition-none [&_*]:!animate-none bg-[#FAFAFA] text-zinc-950 dark:bg-[#09090B] dark:text-zinc-50 [&_.lucide]:stroke-[1.75]">
      <header className="sticky top-0 z-50 border-b border-slate-200/60 bg-white/75 backdrop-blur-xl dark:border-white/[0.06] dark:bg-zinc-950/75">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-8">
          <Link href="/" aria-label="DocuNest"><DocuNestLogo variant="full" size="sm"/></Link>
          <nav className="hidden gap-7 text-sm font-medium lg:flex">{nav}</nav>
          <div className="flex items-center gap-2 sm:gap-4">
            <LanguageToggle/>
            <button onClick={toggleTheme} aria-label={t(theme === 'dark' ? 'common.lightMode' : 'common.darkMode')} className="p-1">{theme === 'dark' ? <Sun size={17}/> : <Moon size={17}/>}</button>
            <Link href={href} aria-label={label} className={primary + ' !px-3 !py-2 text-sm'}><span className="hidden sm:inline">{label}</span><ArrowRight size={16}/></Link>
          </div>
        </div>
      </header>
      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:py-24">
          <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">{t('landing.studentWorkspace')}</p>
              <h1 className="mt-5 text-[clamp(1.875rem,8.5vw,4rem)] font-bold leading-[1.22] tracking-[-0.04em] lg:text-[clamp(2.75rem,4.55vw,3.875rem)]">
                <span className="block bg-gradient-to-b from-zinc-600 via-zinc-950 to-black bg-clip-text text-transparent drop-shadow-[0_2px_2px_rgba(15,23,42,0.09)] dark:from-white dark:via-zinc-100 dark:to-zinc-400 forced-colors:text-[CanvasText]">
                  {t('landing.heroHeadlineLine1')}
                </span>
                <span className="block bg-[linear-gradient(175deg,#334155_12%,#64748b_42%,#40516a_58%,#1e293b_92%)] bg-clip-text text-transparent drop-shadow-[0_3px_3px_rgba(51,65,85,0.12)] dark:bg-[linear-gradient(175deg,#94a3b8_12%,#e2e8f0_42%,#b0bfd2_58%,#8494aa_92%)] forced-colors:text-[CanvasText]">
                  {t('landing.heroHeadlineLine2')}
                </span>
              </h1>
              <div className="mt-7 flex flex-wrap gap-3 text-sm">
                <Link href={href} className={primary}>{!isLoading && user ? label : t('landing.heroPrimaryCta')}<ArrowRight size={16}/></Link>
                <a href="#how-it-works" className="rounded-xl border border-slate-200 bg-white px-5 py-3 font-semibold shadow-sm dark:border-zinc-800 dark:bg-zinc-900">{t('landing.heroSecondaryCta')}</a>
              </div>
          </div>
          <div id="documents-overview" className="min-w-0 scroll-mt-24"><Workspace/></div>
        </section>
        <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-5 border-y border-zinc-200 px-5 py-6 dark:border-zinc-800 sm:px-8 lg:grid-cols-4">
          {[BookOpen,FileText,ClipboardCheck,Flame].map((Icon,i) => <li key={i} className="flex items-center gap-3 text-sm font-medium"><Icon size={18} className="shrink-0"/>{t('landing.signal'+i)}</li>)}
        </ul>
        <ProductShowcase/>
        <section id="features" className="mx-auto grid max-w-6xl scroll-mt-20 gap-5 px-4 pb-16 sm:px-8 md:grid-cols-5">
          {cards.map(({title,text,visual},i) => (
            <article key={title} className={`${frame} flex flex-col p-7 ${i===0 || i===3 ? 'md:col-span-3' : 'md:col-span-2'}`}>
              <h2 className="text-xl font-semibold tracking-tight">{t('landing.'+title)}</h2>
              <p className="mb-6 mt-2 text-sm text-zinc-600 dark:text-zinc-400">{t('landing.'+text)}</p>
              <div className="mt-auto grid min-h-36 items-center rounded-xl bg-slate-50/90 p-4 dark:bg-zinc-950/60">{visual}</div>
            </article>
          ))}
        </section>
        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-16 sm:px-8">
          <h2 className="text-3xl font-bold tracking-tight">{t('landing.navHowItWorks')}</h2>
          <ol className="mt-9 grid gap-6 md:grid-cols-3">
            {[Upload,FileText,ClipboardCheck].map((Icon,i) => <li key={i}>
              <div className="mb-4 flex items-center gap-4"><Icon size={22}/>{i<2 && <span className="hidden flex-1 border-t border-dashed border-zinc-300 dark:border-zinc-700 md:block"/>}</div>
              <span className="mr-2 text-sm tabular-nums text-zinc-500">0{i+1}.</span><strong>{t('landing.flow'+i)}</strong>
            </li>)}
          </ol>
        </section>
        <section id="get-started" className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-3xl bg-slate-900 p-8 text-white sm:p-12">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('landing.finalHeading')}</h2>
            <Link href={href} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-950">{label}<ArrowRight size={16}/></Link>
          </div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-5 py-10 text-xs text-zinc-600 dark:text-zinc-400 sm:px-8">
        <DocuNestLogo variant="full" size="sm"/>{nav}
        {!user && <><Link href="/login">{t('landing.navSignIn')}</Link><Link href="/register">{t('landing.navGetStarted')}</Link></>}
        <span>{t('landing.footerCopyright',{year:new Date().getFullYear()})}</span>
      </footer>
    </div>
  );
}
