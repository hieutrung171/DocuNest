'use client';

import { useState } from 'react';
import { Check, FileText, Flame, Headphones, Lock } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

export const frame = 'overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.04),0_20px_48px_-12px_rgba(15,23,42,0.10)] dark:border-white/10 dark:bg-zinc-900';
const muted = 'text-slate-500 dark:text-zinc-400';

function Paper({ course = 0 }: { course?: number }) {
  const { t } = useLanguage();
  return (
    <div className="min-w-0 bg-white px-5 py-7 dark:bg-zinc-900 sm:px-8">
      <div className={`flex items-center gap-2 text-xs ${muted}`}>
        <FileText size={15}/><span className="truncate">{t('landing.paper' + course)}</span>
      </div>
      <h3 className="mt-7 font-serif text-xl font-semibold sm:text-2xl" style={{ fontFamily: '"Times New Roman", "Noto Serif", serif' }}>
        {t('landing.topic' + course)}
      </h3>
      <p className="my-4 text-sm leading-6">{t('landing.detail' + course)}</p>
      <div className="rounded-lg bg-slate-50 p-4 text-center font-serif text-lg italic dark:bg-zinc-800">
        {['f(n) = g(n) + h(n)', 'CPU = IC × CPI / f', '1 : N'][course]}
      </div>
      <div className={`mt-5 text-right text-xs ${muted}`}>{t('quiz.pageNumber', { page: [36,12,8][course] })}</div>
    </div>
  );
}

export function Workspace() {
  const { t } = useLanguage();
  return (
    <div className={frame}>
      <div className="flex items-center justify-between border-b border-black/5 px-5 py-4 text-sm dark:border-white/10">
        <strong>DocuNest</strong>
        <span className="flex items-center gap-1.5 text-xs font-medium"><Flame size={15} className="text-amber-500"/>{t('landing.sevenDays')}</span>
      </div>
      <div className="grid grid-cols-[32%_1fr]">
        <div className="space-y-1 bg-slate-50 px-2 py-6 text-xs dark:bg-zinc-950/60">
          <p className={`mb-3 px-2 font-semibold uppercase tracking-wide ${muted}`}>{t('landing.previewSidebarSubjects')}</p>
          {[0,1,2].map(i => (
            <div key={i} className={`flex w-full items-center gap-2 rounded-lg px-2 py-3 text-left ${i === 0 ? 'bg-white font-semibold shadow-sm dark:bg-zinc-800' : ''}`}>
              <span className={`size-2 shrink-0 rounded-full ${['bg-sky-600','bg-amber-500','bg-emerald-600'][i]}`}/>
              <span className="break-words">{t('landing.previewSub' + (i+1))}</span>
            </div>
          ))}
        </div>
        <Paper/>
      </div>
    </div>
  );
}

export function ProductShowcase() {
  const { t } = useLanguage();
  const [active, setActive] = useState(0);
  const tabs = ['ragTab', 'examTab', 'summaryTab', 'roomTab'];
  const card = 'space-y-4 p-6 sm:p-8 text-sm leading-6';
  const heading = 'text-xl font-semibold tracking-tight';

  return (
    <section id="workspace-preview" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16 sm:px-8">
      <h2 className="mb-8 text-center text-3xl font-bold tracking-tight">{t('landing.previewHeading')}</h2>
      <div role="tablist" aria-label={t('landing.previewHeading')} className="mx-auto mb-7 grid w-fit grid-cols-2 gap-1 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-800 md:flex">
        {tabs.map((key, index) => (
          <button
            key={key}
            id={key}
            role="tab"
            aria-selected={active === index}
            aria-controls={key + '-panel'}
            tabIndex={active === index ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={event => {
              const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
              if (next === undefined) return;
              event.preventDefault();
              const target = (next + tabs.length) % tabs.length;
              setActive(target);
              document.getElementById(tabs[target])?.focus();
            }}
            className="rounded-xl px-3 py-3 text-sm font-medium aria-selected:bg-white aria-selected:shadow-sm dark:aria-selected:bg-zinc-700 sm:px-5"
          >
            {t('landing.' + key)}
          </button>
        ))}
      </div>
      <div className={`${frame} grid items-center md:grid-cols-2`}>
        <div className="hidden bg-slate-50 p-6 dark:bg-zinc-950/50 md:block"><Paper /></div>
        <article role="tabpanel" id="ragTab-panel" aria-labelledby="ragTab" hidden={active !== 0} className={card}>
          <h3 className={heading}>{t('landing.ragTab')}</h3>
          <p className="ml-auto w-fit rounded-2xl rounded-tr-sm bg-zinc-900 px-4 py-2 text-white dark:bg-zinc-100 dark:text-zinc-950">
            {t('landing.askFormula')}
          </p>
          <p>{t('landing.detail0')}</p>
          <p className="text-xs font-medium text-sky-700 dark:text-sky-300">
            {t('chat.sourceNumber', { count: 1 })} · {t('chat.pageShort', { page: 36 })}
          </p>
          <p className={muted}>{t('landing.alsoCheck')} · {t('landing.previewSub2')}</p>
          <div className={`border-t border-zinc-200 pt-3 dark:border-zinc-700 ${muted}`}>
            <strong>{t('landing.outside')}</strong>
            <p>{t('landing.outsideExample')}</p>
          </div>
        </article>
        <article role="tabpanel" id="examTab-panel" aria-labelledby="examTab" hidden={active !== 1} className={card}>
          <h3 className={heading}>{t('landing.examTab')}</h3>
          <p className={muted}>{t('landing.examHistory')}</p>
          <p className="text-4xl font-semibold tracking-tight">15 / 20</p>
          <div className="flex h-2 gap-1 overflow-hidden rounded-full">
            <i className="w-2/5 bg-slate-300"/>
            <i className="w-2/5 bg-slate-500"/>
            <i className="w-1/5 bg-slate-800 dark:bg-slate-100"/>
          </div>
          <p>{t('quiz.easy')} 8 · {t('quiz.medium')} 8 · {t('quiz.hard')} 4</p>
          <p className={muted}>{t('landing.examFeedback')} · {t('landing.retryFive')}</p>
        </article>
        <article role="tabpanel" id="summaryTab-panel" aria-labelledby="summaryTab" hidden={active !== 2} className={card}>
          <h3 className={heading}>{t('landing.summaryTab')}</h3>
          <strong className="block">{t('landing.topic0')}</strong>
          <p>{t('landing.previewSummaryLine2')}</p>
          <p className="border-l-2 border-sky-500 pl-4">{t('nav.notes')} · A* · {t('landing.searchTerms')}</p>
        </article>
        <article role="tabpanel" id="roomTab-panel" aria-labelledby="roomTab" hidden={active !== 3} className={card}>
          <h3 className={heading}>{t('landing.roomTab')}</h3>
          <div className="flex flex-wrap items-center gap-3">
            <Headphones size={17}/>{t('landing.ambient')}
            <Flame size={16} className="text-amber-500"/>{t('landing.sevenDays')}
          </div>
          <p className="flex items-center gap-2"><Check size={16}/>{t('landing.focusGoal')}</p>
          <p className={`flex items-center gap-2 ${muted}`}><Lock size={14}/>{t('landing.privateStudy')}</p>
        </article>
      </div>
    </section>
  );
}
