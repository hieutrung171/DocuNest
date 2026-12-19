'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  UploadCloud,
  FileText,
  Copy,
  Check,
  RotateCw,
  Trash2,
  X,
  BookOpen,
  Search,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { SummaryTab } from '@/components/document-workspace/SummaryTab';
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
  const [isRegenerating, setIsRegenerating] = useState(false);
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
      showToast(`Đã tạo tóm tắt cho "${doc.title}"`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể tạo tóm tắt cho tài liệu này.',
        'error'
      );
    } finally {
      setGeneratingDocId(null);
    }
  };

  const handleRegenerateActive = async () => {
    if (!activeSummary) return;
    try {
      setIsRegenerating(true);
      const updated = await aiApi.generateSummary(activeSummary.documentId);
      setSummaries((prev) =>
        prev.map((s) => (s.documentId === updated.documentId ? updated : s))
      );
      setActiveSummary(updated);
      showToast('Đã tạo lại bản tóm tắt mới nhất.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể tạo lại tóm tắt.',
        'error'
      );
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleCopySummary = (item: Summary) => {
    const md = [
      `# ${item.title}`,
      '',
      item.shortOverview,
      '',
      '## Các ý chính',
      ...item.bulletPoints.map((b) => `- ${b}`),
      ...(item.keyConcepts.length > 0
        ? [
            '',
            '## Khái niệm cốt lõi',
            ...item.keyConcepts.map((c) => `- **${c.term}**: ${c.definition}`),
          ]
        : []),
    ].join('\n');
    navigator.clipboard.writeText(md).then(() => {
      setCopiedId(item.id);
      showToast('Đã sao chép nội dung tóm tắt.', 'success');
      setTimeout(() => setCopiedId(null), 2000);
    });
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
      showToast('Đã xóa bản tóm tắt.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể xóa bản tóm tắt.',
        'error'
      );
    } finally {
      setIsDeleting(false);
    }
  };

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

        <div className="dms-content-wrapper">
          <main className="dms-main-view bg-zinc-50/70 dark:bg-zinc-950">
            <div className="w-full max-w-[1400px] mx-auto px-2 sm:px-4 py-1 sm:py-2 space-y-6 pb-12">
              {/* Clean Page Heading (No Sparkles / No AI Buzzwords) */}
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                  {t('documents.summaryPageTitle')}
                </h1>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  {t('documents.summaryPageSubtitle')}
                </p>
              </div>

              {/* Single Unified Toolbar: 2 Tabs + Quick Search + Subject Filter */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* 2 Minimalist Tabs with Live Counts */}
                <div className="inline-flex items-center p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/[0.06] self-start">
                  <button
                    type="button"
                    onClick={() => setActiveTab('summarized')}
                    className={`h-8 px-3 rounded-md text-xs sm:text-sm inline-flex items-center gap-2 transition-all cursor-pointer ${
                      activeTab === 'summarized'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium shadow-sm'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    <span>{t('documents.summaryTabDone')}</span>
                    <span
                      className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                        activeTab === 'summarized'
                          ? 'bg-zinc-100 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200'
                          : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {summaries.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('unsummarized')}
                    className={`h-8 px-3 rounded-md text-xs sm:text-sm inline-flex items-center gap-2 transition-all cursor-pointer ${
                      activeTab === 'unsummarized'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-medium shadow-sm'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    <span>{t('documents.summaryTabPending')}</span>
                    <span
                      className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                        activeTab === 'unsummarized'
                          ? 'bg-zinc-100 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200'
                          : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {unsummarizedDocs.length}
                    </span>
                  </button>
                </div>

                {/* Right Controls: Search + Subject Filter */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1 sm:w-64">
                    <Search
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t('documents.summarySearchPlaceholder')}
                      className="w-full h-9 pl-9 pr-8 rounded-lg border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-zinc-900/70 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors"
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
                    className="h-9 px-3 rounded-lg border border-zinc-200/90 dark:border-white/[0.08] bg-white dark:bg-zinc-900/70 text-xs sm:text-sm text-zinc-700 dark:text-zinc-200 font-medium cursor-pointer sm:min-w-[190px] focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors"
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
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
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
                /* TAB 1: SUMMARIZED — Clean 3-Column Scannable Grid */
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
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredSummaries.map((item) => {
                      const doc = docMap.get(item.documentId);
                      const sub = doc ? subjectMap.get(doc.subjectId) : undefined;
                      const dateLabel = formatShortDate(item.updatedAt || item.createdAt, lang);
                      return (
                        <article
                          key={item.id}
                          onClick={() => setActiveSummary(item)}
                          className="bg-white dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-white/[0.06] rounded-xl p-5 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer flex flex-col justify-between group"
                        >
                          <div>
                            {/* Top Row: Subject Dot + Name (Left), Hover Quick Actions (Right) */}
                            <div className="flex items-center justify-between gap-2 min-h-[24px]">
                              <div className="flex items-center gap-1.5 min-w-0 text-xs text-zinc-500 dark:text-zinc-400">
                                {sub ? (
                                  <>
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: sub.colorHex || '#71717A' }}
                                    />
                                    <span className="truncate">{sub.title}</span>
                                  </>
                                ) : (
                                  <span className="truncate">{t('documents.documentFallback')}</span>
                                )}
                              </div>

                              <div
                                className="flex items-center gap-0.5 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleCopySummary(item)}
                                  title={t('documents.copySummaryTooltip')}
                                  aria-label={t('documents.copySummaryTooltip')}
                                  className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                                >
                                  {copiedId === item.id ? (
                                    <Check size={14} className="text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <Copy size={14} />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSummary(item)}
                                  title={t('documents.deleteSummaryTooltip')}
                                  aria-label={t('documents.deleteSummaryTooltip')}
                                  className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>

                            {/* Clean 2-Line Title */}
                            <h3 className="mt-2.5 text-base font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-2 leading-snug">
                              {item.title}
                            </h3>

                            {/* Scannable 2-Line Excerpt */}
                            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                              {item.shortOverview}
                            </p>
                          </div>

                          {/* Minimalist Footer: Original File Name & Updated Date */}
                          <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-white/[0.05] flex items-center justify-between gap-3 text-xs text-zinc-400 dark:text-zinc-500">
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <FileText size={12} className="shrink-0" />
                              <span className="truncate">
                                {doc?.originalName || doc?.title || t('documents.documentFallback')}
                              </span>
                            </span>
                            {dateLabel && (
                              <span className="tabular-nums shrink-0">{dateLabel}</span>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )
              ) : (
                /* TAB 2: UNSUMMARIZED — Clean List View Inside Single Rounded Container */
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
                  <div className="bg-white dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-white/[0.06] rounded-xl overflow-hidden divide-y divide-zinc-100 dark:divide-white/[0.06]">
                    {filteredUnsummarizedDocs.map((doc) => {
                      const sub = subjectMap.get(doc.subjectId);
                      const isGenerating = generatingDocId === doc.id;
                      const isHighlighted = highlightedDocId === doc.id;
                      return (
                        <div
                          key={doc.id}
                          id={`unsummarized-doc-${doc.id}`}
                          className={`px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 transition-colors ${
                            isHighlighted
                              ? 'bg-zinc-100/90 dark:bg-zinc-800/80 ring-1 ring-inset ring-zinc-900/20 dark:ring-zinc-100/25'
                              : 'hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40'
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-zinc-100/80 dark:bg-zinc-800/70 border border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-center text-zinc-400 shrink-0">
                              <FileText size={16} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                                {doc.title}
                              </div>
                              <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5 flex items-center gap-1.5">
                                {sub && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: sub.colorHex || '#71717A' }}
                                  />
                                )}
                                <span className="truncate">
                                  {sub ? sub.title : t('documents.documentFallback')}
                                </span>
                                {doc.metadata?.pageCount ? (
                                  <span className="shrink-0 tabular-nums">
                                    · {doc.metadata.pageCount} {t('common.pages')}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={generatingDocId !== null}
                            onClick={() => void handleGenerateForDoc(doc)}
                            className="bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-100 hover:text-zinc-900 hover:border-zinc-300 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 text-xs font-medium px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            {isGenerating && <Loader2 size={13} className="animate-spin" />}
                            <span>
                              {isGenerating
                                ? t('documents.generatingSummary')
                                : t('documents.generateSummary')}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Full Summary Reader Modal */}
      {activeSummary && (
        <div
          className="dms-modal-backdrop p-3 sm:p-6"
          onClick={() => !isRegenerating && setActiveSummary(null)}
        >
          <div
            className="w-[94vw] max-w-5xl h-[90vh] bg-surface border border-border-default rounded-2xl shadow-xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="dms-modal-header shrink-0">
              <div className="min-w-0 pr-2">
                <h3 className="font-semibold text-base text-text-primary truncate">
                  {activeSummary.title}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopySummary(activeSummary)}
                  className="h-8 px-2.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  title={t('documents.copySummaryTooltip')}
                >
                  {copiedId === activeSummary.id ? (
                    <Check size={13} className="text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy size={13} />
                  )}
                  <span className="hidden sm:inline">{t('common.copy')}</span>
                </button>
                <button
                  type="button"
                  disabled={isRegenerating}
                  onClick={() => void handleRegenerateActive()}
                  className="h-8 px-2.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  title={t('documents.regenerate')}
                >
                  <RotateCw size={13} className={isRegenerating ? 'animate-spin' : ''} />
                  <span className="hidden sm:inline">{t('documents.regenerate')}</span>
                </button>
                <Link
                  href={`/documents/${activeSummary.documentId}?tab=summary`}
                  className="h-8 px-3 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-900 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                >
                  <BookOpen size={13} />
                  <span>{t('documents.openOriginal')}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveSummary(null)}
                  className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-hidden">
              <SummaryTab
                summary={activeSummary}
                isLoading={isRegenerating}
                hideToolbarAndTitle
                onRegenerate={() => void handleRegenerateActive()}
                onJumpToPage={() => {
                  window.location.href = `/documents/${activeSummary.documentId}?tab=summary`;
                }}
              />
            </div>
          </div>
        </div>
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
