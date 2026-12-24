'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  UploadCloud,
  X,
  BookOpen,
  Search,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { FileTypeVisual } from '@/components/FileTypeVisual';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { SummaryCard, SummaryReader, SubjectBadge, SourceLine, cardStyle } from './SummaryViews';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Document, Subject, Summary } from '@/types';
import { aiApi, documentsApi, subjectsApi } from '@/lib/api';

type SummariesViewTab = 'summarized' | 'unsummarized';

function formatShortDate(iso: string, lang: 'vi' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function SummariesPageContent() {
  const { showToast } = useToast();
  const { t, lang } = useLanguage();
  const searchParams = useSearchParams();
  const targetDocId = searchParams.get('docId');

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SummariesViewTab>('summarized');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('all');
  const [highlightedDocId, setHighlightedDocId] = useState<string | null>(null);
  const handledDocParamRef = useRef<string | null>(null);

  // Real data from Backend
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Interactive states
  const [generatingDocId, setGeneratingDocId] = useState<string | null>(null);
  const [activeSummary, setActiveSummary] = useState<Summary | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteSummary, setConfirmDeleteSummary] = useState<Summary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    subjectsApi.getAll().then(setSubjects).catch(() => {});
  }, []);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    Promise.all([
      aiApi.listSummaries(selectedSubjectId).catch(() => []),
      documentsApi.getAll(selectedSubjectId).catch(() => []),
    ])
      .then(([sumList, docList]) => {
        if (!isMounted) return;
        setSummaries(sumList);
        setDocuments(docList);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [selectedSubjectId]);

  const docMap = useMemo(() => {
    const map = new Map<string, Document>();
    documents.forEach((d) => map.set(d.id, d));
    return map;
  }, [documents]);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [subjects]);

  const summarizedDocIds = useMemo(
    () => new Set(summaries.map((s) => s.documentId)),
    [summaries]
  );

  // Documents in current subject filter that don't have a summary yet
  const unsummarizedDocs = useMemo(
    () => documents.filter((d) => !summarizedDocIds.has(d.id)),
    [documents, summarizedDocIds]
  );

  // Auto-open summary or jump to unsummarized row when arriving via ?docId=...
  useEffect(() => {
    if (!targetDocId || isLoading) return;
    if (handledDocParamRef.current === targetDocId) return;

    const existingSummary = summaries.find(
      (s) => String(s.documentId) === String(targetDocId)
    );
    if (existingSummary) {
      handledDocParamRef.current = targetDocId;
      setActiveTab('summarized');
      setActiveSummary(existingSummary);
      setHighlightedDocId(null);
      return;
    }

    const pendingDoc = documents.find((d) => String(d.id) === String(targetDocId));
    if (pendingDoc) {
      handledDocParamRef.current = targetDocId;
      setActiveTab('unsummarized');
      setHighlightedDocId(pendingDoc.id);
      window.setTimeout(() => {
        const el = document.getElementById(`unsummarized-doc-${pendingDoc.id}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
    }
  }, [targetDocId, isLoading, summaries, documents]);

  // Filtered summaries by search query
  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return summaries;
    return summaries.filter((item) => {
      const doc = docMap.get(item.documentId);
      const sub = doc ? subjectMap.get(doc.subjectId) : undefined;
      return (
        item.title.toLowerCase().includes(q) ||
        item.shortOverview.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.toLowerCase().includes(q)) ||
        (doc?.title.toLowerCase().includes(q) ?? false) ||
        (doc?.originalName.toLowerCase().includes(q) ?? false) ||
        (sub?.title.toLowerCase().includes(q) ?? false)
      );
    });
  }, [summaries, searchQuery, docMap, subjectMap]);

  // Filtered unsummarized docs by search query
  const filteredUnsummarizedDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return unsummarizedDocs;
    return unsummarizedDocs.filter((doc) => {
      const sub = subjectMap.get(doc.subjectId);
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.originalName.toLowerCase().includes(q) ||
        (sub?.title.toLowerCase().includes(q) ?? false)
      );
    });
  }, [unsummarizedDocs, searchQuery, subjectMap]);

  const handleGenerateForDoc = async (doc: Document) => {
    try {
      setGeneratingDocId(doc.id);
      const created = await aiApi.generateSummary(doc.id);
      setSummaries((prev) => [
        created,
        ...prev.filter((s) => s.documentId !== doc.id),
      ]);
      setActiveSummary(created);
      showToast(t('documents.summaryCreated', { title: doc.title }), 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('documents.summaryFailed'),
        'error'
      );
    } finally {
      setGeneratingDocId(null);
    }
  };

  const handleCopySummary = async (item: Summary) => {
    const md = [
      `# ${item.title}`,
      '',
      item.shortOverview,
      '',
      `## ${t('documents.keyPoints')}`,
      ...item.bulletPoints.map((b) => `- ${b}`),
      ...(item.keyConcepts.length > 0
        ? [
            '',
            `## ${t('documents.keyConcepts')}`,
            ...item.keyConcepts.map((c) => `- **${c.term}**: ${c.definition}`),
          ]
        : []),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(md);
      setCopiedId(item.id);
      showToast(t('documents.summaryCopied'), 'success');
      setTimeout(() => setCopiedId((id) => id === item.id ? null : id), 2000);
    } catch {
      showToast(t('common.copyFailed'), 'error');
    }
  };

  const executeDeleteSummary = async () => {
    if (!confirmDeleteSummary) return;
    const target = confirmDeleteSummary;
    try {
      setIsDeleting(true);
      await aiApi.deleteSummary(target.id);
      setSummaries((prev) => prev.filter((s) => s.id !== target.id));
      if (activeSummary?.id === target.id) {
        setActiveSummary(null);
      }
      setConfirmDeleteSummary(null);
      showToast(t('documents.summaryDeleted'), 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t('documents.summaryDeleteFailed'),
        'error'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  function summaryProps(summary: Summary) {
    const doc = docMap.get(summary.documentId);
    return {
      summary,
      name: doc?.originalName || doc?.title || t('documents.documentFallback'),
      subject: doc ? subjectMap.get(doc.subjectId) : undefined,
      date: formatShortDate(summary.createdAt, lang),
      copied: copiedId === summary.id,
      onCopy: () => void handleCopySummary(summary),
    };
  }

  const grid = 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5';
  const control = 'h-10 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-sky-500 transition-colors';

  return (
    <div className="dms-app-layout">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        subjects={subjects}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      <div className="dms-workspace">
        <Header
          pageTitle={t('nav.summaries')}
          onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
        />

        <div className="dms-content-wrapper bg-[#F4F7FB] dark:bg-zinc-950">
          <main className="dms-main-view bg-[#F4F7FB] dark:bg-zinc-950">
            <div className="w-full max-w-none space-y-6 pb-12">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                  {t('documents.summaryPageTitle')}
                </h1>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  {t('documents.summaryPageSubtitle')}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex bg-white dark:bg-zinc-900 p-1 rounded-xl border border-slate-200/80 dark:border-white/[0.08]">
                  {(['summarized', 'unsummarized'] as const).map((tab) => {
                    const done = tab === 'summarized';
                    return (
                      <button
                        key={tab}
                        aria-pressed={activeTab === tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-2 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer ${
                          activeTab === tab
                            ? 'bg-slate-100 text-slate-950 dark:bg-zinc-700 dark:text-white'
                            : 'text-slate-500 dark:text-zinc-400 hover:text-sky-700 dark:hover:text-sky-400'
                        }`}
                      >
                        {t(done ? 'documents.summaryTabDone' : 'documents.summaryTabPending')} ({done ? summaries.length : unsummarizedDocs.length})
                      </button>
                    );
                  })}
                </div>
                <div className="flex w-full sm:w-auto flex-col sm:flex-row gap-2.5">
                  <div className="relative sm:w-64 lg:w-80">
                    <Search
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t('documents.summarySearchPlaceholder')}
                      aria-label={t('documents.summarySearchPlaceholder')}
                      className={`${control} w-full pl-9 pr-8 placeholder:text-zinc-400`}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label={t('common.close')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  <select
                    value={selectedSubjectId}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    aria-label={t('chat.allSubjects', { count: subjects.length })}
                    className={`${control} px-3 cursor-pointer sm:w-48 truncate`}
                  >
                    <option value="all">{t('chat.allSubjects', { count: subjects.length })}</option>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.code ? `[${sub.code}] ` : ''}
                        {sub.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Loading Skeleton */}
              {isLoading ? (
                <div className={`${grid} animate-pulse`}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                    <div
                      key={i}
                      className="p-5 bg-white dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-white/[0.06] rounded-xl space-y-3"
                    >
                      <div className="h-3.5 bg-zinc-200/70 dark:bg-zinc-800 rounded w-1/3" />
                      <div className="h-5 bg-zinc-200 dark:bg-zinc-800 rounded w-4/5" />
                      <div className="h-10 bg-zinc-100 dark:bg-zinc-800/60 rounded" />
                      <div className="h-3 bg-zinc-100 dark:bg-zinc-800/50 rounded w-1/2" />
                    </div>
                  ))}
                </div>
              ) : summaries.length === 0 && unsummarizedDocs.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title={t('documents.noSummaryTitle')}
                  description={t('documents.noSummaryDesc')}
                  actionLabel={t('documents.goHomeUpload')}
                  actionIcon={UploadCloud}
                  onAction={() => (window.location.href = '/dashboard')}
                />
              ) : activeTab === 'summarized' ? (
                summaries.length === 0 ? (
                  <div className="py-14 px-6 rounded-xl bg-white dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-white/[0.06] text-center space-y-3">
                    <div className="w-10 h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-400 flex items-center justify-center mx-auto">
                      <BookOpen size={18} />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {t('documents.noSummaryTitle')}
                      </h2>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                        {t('documents.noSummaryDesc')}
                      </p>
                    </div>
                    {unsummarizedDocs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('unsummarized')}
                        className="h-9 px-4 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 text-xs font-medium transition-colors cursor-pointer"
                      >
                        {t('documents.summarySwitchToPendingBtn')} ({unsummarizedDocs.length})
                      </button>
                    )}
                  </div>
                ) : filteredSummaries.length === 0 ? (
                  <div className="p-10 text-center bg-white dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-white/[0.06] rounded-xl text-sm text-zinc-500 dark:text-zinc-400">
                    {t('documents.noMatchingSummary', { query: searchQuery })}
                  </div>
                ) : (
                  <div className={grid}>
                    {filteredSummaries.map((item) => (
                      <SummaryCard
                        key={item.id}
                        {...summaryProps(item)}
                        onOpen={() => setActiveSummary(item)}
                        onDelete={() => setConfirmDeleteSummary(item)}
                      />
                    ))}
                  </div>
                )
              ) : (
                unsummarizedDocs.length === 0 ? (
                  <div className="py-14 px-6 rounded-xl bg-white dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-white/[0.06] text-center space-y-2.5">
                    <div className="w-10 h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                      <CheckCircle2 size={18} />
                    </div>
                    <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {t('documents.summaryAllDoneTitle')}
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                      {t('documents.summaryAllDoneDesc')}
                    </p>
                  </div>
                ) : filteredUnsummarizedDocs.length === 0 ? (
                  <div className="p-10 text-center bg-white dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-white/[0.06] rounded-xl text-sm text-zinc-500 dark:text-zinc-400">
                    {t('documents.noMatchingSummary', { query: searchQuery })}
                  </div>
                ) : (
                  <div className={grid}>
                    {filteredUnsummarizedDocs.map((doc) => (
                      <article
                        key={doc.id}
                        id={`unsummarized-doc-${doc.id}`}
                        className={`${cardStyle} ${highlightedDocId === doc.id ? 'ring-2 ring-sky-400' : ''}`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-3">
                            <SubjectBadge subject={subjectMap.get(doc.subjectId)} />
                            <FileTypeVisual fileType={doc.fileType} size="sm" />
                          </div>
                          <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-zinc-100 line-clamp-2 break-words">
                            {doc.title}
                          </h2>
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                            <button
                              disabled={generatingDocId !== null}
                              onClick={() => void handleGenerateForDoc(doc)}
                              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-zinc-700 py-2 px-3 text-sm font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-60"
                            >
                              {generatingDocId === doc.id && <Loader2 size={14} className="animate-spin" />}
                              {t(generatingDocId === doc.id ? 'documents.generatingSummary' : 'documents.generateSummary')}
                            </button>
                            {doc.metadata?.pageCount ? (
                              <span className="text-xs text-slate-500 dark:text-zinc-400">{doc.metadata.pageCount} {t('common.pages')}</span>
                            ) : null}
                          </div>
                        </div>
                        <footer className="mt-4 pt-3 flex items-center justify-between gap-3 border-t border-slate-100 dark:border-zinc-800/80 text-xs text-slate-400 dark:text-zinc-400">
                          <SourceLine name={doc.originalName || doc.title} date={formatShortDate(doc.createdAt, lang)} />
                        </footer>
                      </article>
                    ))}
                  </div>
                )
              )}
            </div>
          </main>
        </div>
      </div>

      {activeSummary && (
        <SummaryReader
          key={activeSummary.id}
          {...summaryProps(activeSummary)}
          onClose={() => setActiveSummary(null)}
        />
      )}

      {/* Delete Summary Confirmation */}
      <ConfirmModal
        isOpen={Boolean(confirmDeleteSummary)}
        title={t('documents.deleteSummaryTitle')}
        description={t('documents.deleteSummaryDesc', { title: confirmDeleteSummary?.title || '' })}
        confirmLabel={t('documents.deleteSummaryBtn')}
        variant="danger"
        isLoading={isDeleting}
        onCancel={() => !isDeleting && setConfirmDeleteSummary(null)}
        onConfirm={executeDeleteSummary}
      />
    </div>
  );
}

export default function SummariesPage() {
  return (
    <Suspense fallback={null}>
      <SummariesPageContent />
    </Suspense>
  );
}
