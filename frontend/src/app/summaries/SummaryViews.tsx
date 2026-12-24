import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, FileText, Loader2, Trash2, X } from 'lucide-react';
import { RichText } from '@/components/common/RichText';
import { useLanguage } from '@/contexts/LanguageContext';
import { aiApi } from '@/lib/api';
import { getSubjectColor } from '@/lib/subjectColors';
import type { Subject, Summary } from '@/types';

export const cardStyle = 'relative min-w-0 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] p-5 shadow-xs hover:shadow-md hover:border-sky-200/80 dark:hover:border-zinc-700 transition-all flex flex-col justify-between group';
const iconStyle = 'inline-flex items-center justify-center size-8 rounded-lg cursor-pointer text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800';
const heading = 'mb-4 text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100';

export function SubjectBadge({ subject }: { subject?: Subject }) {
  const { t } = useLanguage();
  const title = subject?.title || t('documents.documentFallback');
  return (
    <span title={title} className="inline-flex max-w-full min-w-0 items-center gap-2 bg-slate-100/80 dark:bg-zinc-800 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-300">
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: getSubjectColor(subject) }} />
      <span className="truncate">{title}</span>
    </span>
  );
}

export function SourceLine({ name, date }: { name: string; date: string }) {
  return (
    <>
      <span className="flex items-center gap-1.5 min-w-0" title={name}>
        <FileText size={14} className="shrink-0" />
        <span className="truncate">{name}</span>
      </span>
      <span className="shrink-0 tabular-nums">{date}</span>
    </>
  );
}

type SummaryProps = {
  summary: Summary;
  subject?: Subject;
  name: string;
  date: string;
  copied: boolean;
  onCopy: () => void;
};

export function SummaryCard({
  summary, subject, name, date, copied, onCopy, onOpen, onDelete,
}: SummaryProps & { onOpen: () => void; onDelete: () => void }) {
  const { t } = useLanguage();
  return (
    <article className={`${cardStyle} cursor-pointer`}>
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <SubjectBadge subject={subject} />
          <div className="relative z-10 flex shrink-0 transition opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
            <button onClick={onCopy} title={t('documents.copySummaryTooltip')} className={iconStyle}>
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
            <button onClick={onDelete} title={t('documents.deleteSummaryTooltip')} className={`${iconStyle} hover:text-rose-600 dark:hover:text-rose-400`}>
              <Trash2 size={16} />
            </button>
          </div>
        </div>
        <h2>
          <button onClick={onOpen} className="text-left cursor-pointer after:absolute after:inset-0 after:rounded-2xl">
            <span className="text-base font-bold text-slate-900 dark:text-zinc-100 line-clamp-2 break-words group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors">
              {summary.title}
            </span>
          </button>
        </h2>
        <p className="text-sm text-slate-500 dark:text-zinc-400 line-clamp-3 mt-2 leading-relaxed break-words">
          {summary.shortOverview.replace(/\*\*|__/g, '')}
        </p>
      </div>
      <footer className="border-t border-slate-100 dark:border-zinc-800/80 pt-3 mt-4 flex items-center justify-between gap-3 text-xs text-slate-400 dark:text-zinc-400">
        <SourceLine name={name} date={date} />
      </footer>
    </article>
  );
}

function Concept({ item, documentId }: { item: Summary['keyConcepts'][number]; documentId: string }) {
  const { t } = useLanguage();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState('');
  const [failed, setFailed] = useState(false);

  async function explain() {
    setLoading(true);
    setFailed(false);
    try {
      const result = await aiApi.explainTopic(documentId, item.term);
      setAnalysis(result.explanation);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-w-0 rounded-xl border border-slate-200/80 dark:border-zinc-800">
      <button
        aria-expanded={open}
        aria-controls={id}
        className="flex w-full items-center gap-3 rounded-xl px-4 py-4 cursor-pointer text-left hover:bg-slate-50 dark:hover:bg-zinc-800/50"
        onClick={() => {
          setOpen(!open);
          if (!open && !item.details?.trim() && !analysis && !loading) void explain();
        }}
      >
        <span className="min-w-0 flex-1 font-semibold break-words">{item.term}</span>
        {item.pageReference && (
          <span className="text-xs text-slate-500 dark:text-zinc-400">{t('quiz.pageNumber', { page: item.pageReference })}</span>
        )}
        <ChevronDown size={17} className={`shrink-0 motion-safe:transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={id} inert={!open} className={`grid motion-safe:transition-[grid-template-rows] duration-200 ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="min-h-0 min-w-0 overflow-hidden">
          <div className="px-4 pb-4 space-y-3 text-slate-700 dark:text-zinc-300">
            <RichText content={item.definition} />
            {item.details && <RichText content={item.details} />}
            {analysis && <RichText content={analysis} />}
            {failed && <p role="alert">{t('documents.analysisFailed')}</p>}
            {!analysis && (
              <button disabled={loading} onClick={explain} className="flex items-center gap-2 text-left text-sm font-medium text-sky-700 dark:text-sky-300 cursor-pointer">
                {loading && <Loader2 size={15} className="animate-spin" />}
                {t(loading ? 'documents.loadingDeepDive' : 'documents.deepDiveLabel')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function emphasizeLead(point: string) {
  if (/[*_`$[\]]/.test(point.split(':', 1)[0])) return point;
  return point.replace(/^([^:\n]{1,65}):\s+/, '**$1:** ');
}

export function SummaryReader({
  summary, subject, name, date, copied, onCopy, onClose,
}: SummaryProps & { onClose: () => void }) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="summary-title"
      onCancel={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto w-[95vw] max-w-6xl h-[90vh] rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 shadow-2xl border border-slate-200/80 dark:border-zinc-800 backdrop:bg-slate-950/45 p-0 text-slate-900 dark:text-zinc-100"
    >
      <div className="flex h-full flex-col">
        <header className="shrink-0 border-b border-slate-100 dark:border-zinc-800 px-6 md:px-10 py-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2">
          <div className="min-w-0"><SubjectBadge subject={subject} /></div>
          <div className="flex items-center gap-2 md:row-span-3 md:self-start">
            <button onClick={onCopy} aria-label={t('common.copy')} className="inline-flex items-center gap-2 border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2 text-sm font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-800">
              {copied ? <Check size={16} /> : <Copy size={16} />}
              <span className="hidden sm:inline">{t('common.copy')}</span>
            </button>
            <button onClick={onClose} aria-label={t('common.close')} className={iconStyle}><X size={20} /></button>
          </div>
          <h2 id="summary-title" className="col-span-full md:col-span-1 text-xl md:text-2xl font-bold tracking-tight line-clamp-2 break-words">{summary.title}</h2>
          <div className="col-span-full md:col-span-1 flex items-center gap-3 text-xs text-slate-500 dark:text-zinc-400">
            <SourceLine name={name} date={date} />
          </div>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 md:px-10 py-8 space-y-8 text-[15px] leading-7">
          {summary.shortOverview && (
            <RichText content={summary.shortOverview} className="bg-slate-50/90 dark:bg-zinc-800/50 border-l-4 border-sky-500 rounded-r-xl p-5 leading-relaxed text-slate-700 dark:text-zinc-300" />
          )}
          {summary.bulletPoints.length > 0 && (
            <section>
              <h3 className={heading}>{t('documents.keyPoints')}</h3>
              <ol className="space-y-3.5">
                {summary.bulletPoints.map((point, index) => (
                  <li key={index} className="flex items-start gap-3 text-slate-700 dark:text-zinc-300">
                    <span aria-hidden className="grid place-items-center shrink-0 mt-0.5 w-6 h-6 rounded-full bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 text-xs font-bold">{index + 1}</span>
                    <RichText content={emphasizeLead(point)} className="min-w-0 flex-1" />
                  </li>
                ))}
              </ol>
            </section>
          )}
          {summary.keyConcepts.length > 0 && (
            <section>
              <h3 className={heading}>{t('documents.keyConcepts')}</h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
                {summary.keyConcepts.map((item, index) => (
                  <Concept key={index} item={item} documentId={summary.documentId} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </dialog>
  );
}
