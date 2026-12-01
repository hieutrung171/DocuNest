'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  UploadCloud,
  Clock,
  ArrowRight,
  Filter,
  FileText,
  Copy,
  Check,
  RotateCw,
  Trash2,
  X,
  BookOpen,
  Layers,
  Loader2,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { SummaryTab } from '@/components/document-workspace/SummaryTab';
import { useToast } from '@/context/ToastContext';
import type { Document, Subject, Summary } from '@/types';
import { aiApi, documentsApi, subjectsApi } from '@/lib/api';

export default function SummariesPage() {
  const { showToast } = useToast();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('all');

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

  // Documents in current filter that don't have a summary yet
  const unsummarizedDocs = useMemo(
    () => documents.filter((d) => !summarizedDocIds.has(d.id)),
    [documents, summarizedDocIds]
  );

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
        (sub?.title.toLowerCase().includes(q) ?? false)
      );
    });
  }, [summaries, searchQuery, docMap, subjectMap]);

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
          pageTitle="Tóm tắt"
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
        />

        <div className="dms-content-wrapper">
          <main className="dms-main-view">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
              <div>
                <h1 className="text-xl font-bold text-text-primary flex items-center gap-2">
                  <Sparkles size={20} className="text-cta" />
                  <span>Tóm tắt tài liệu thông minh</span>
                </h1>
                <p className="text-xs text-text-muted mt-0.5">
                  Tổng hợp và tạo nhanh các bản trích xuất ý chính, khái niệm cốt lõi từ tài liệu bài giảng.
                </p>
              </div>

              {/* Subject Filter Dropdown */}
              <div className="flex items-center gap-2 shrink-0">
                <Filter size={15} className="text-text-muted shrink-0" />
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="h-9 px-3 rounded-lg text-xs bg-canvas text-text-primary border border-border-default cursor-pointer font-medium max-w-[220px] focus:outline-none focus:border-primary"
                >
                  <option value="all">Tất cả môn học ({subjects.length})</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code ? `[${sub.code}] ` : ''}
                      {sub.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Skeleton Loading State */}
            {isLoading && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse pt-2">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="p-5 bg-surface border border-border-default rounded-xl space-y-3"
                  >
                    <div className="h-4 bg-border-subtle rounded w-1/3" />
                    <div className="h-5 bg-border-default rounded w-3/4" />
                    <div className="h-16 bg-border-subtle/50 rounded-lg" />
                    <div className="h-3 bg-border-subtle rounded w-1/2" />
                  </div>
                ))}
              </div>
            )}

            {/* 1. Documents Ready to Summarize (1-click generate right here!) */}
            {!isLoading && unsummarizedDocs.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                    <FileText size={14} className="text-primary" />
                    <span>Tài liệu chưa có tóm tắt ({unsummarizedDocs.length})</span>
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {unsummarizedDocs.map((doc) => {
                    const sub = subjectMap.get(doc.subjectId);
                    const isGenerating = generatingDocId === doc.id;
                    return (
                      <div
                        key={doc.id}
                        className="p-3.5 bg-surface border border-border-default rounded-xl flex items-center justify-between gap-3 hover:border-primary-300 transition-colors"
                      >
                        <div className="min-w-0 flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-canvas border border-border-subtle flex items-center justify-center text-primary shrink-0">
                            <FileText size={16} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-text-primary truncate">
                              {doc.title}
                            </div>
                            <div className="text-[11px] text-text-muted truncate">
                              {sub ? sub.title : 'Tài liệu'}
                              {doc.metadata?.pageCount ? ` • ${doc.metadata.pageCount} trang` : ''}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={generatingDocId !== null}
                          onClick={() => handleGenerateForDoc(doc)}
                          className="btn btn-primary py-1.5 px-3 text-xs shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {isGenerating ? (
                            <>
                              <Loader2 size={13} className="animate-spin" />
                              <span>Đang tạo...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles size={13} />
                              <span>Tạo tóm tắt</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 2. Empty State (only when NO summaries AND NO documents) */}
            {!isLoading && summaries.length === 0 && unsummarizedDocs.length === 0 && (
              <EmptyState
                icon={Sparkles}
                title="Chưa có bản tóm tắt nào"
                description="Hãy tải tài liệu bài giảng lên trước, sau đó bạn có thể tạo tóm tắt thông minh ngay tại đây."
                actionLabel="Về trang chủ để tải tài liệu"
                actionIcon={UploadCloud}
                onAction={() => (window.location.href = '/')}
              />
            )}

            {/* 3. Summaries Grid */}
            {!isLoading && summaries.length > 0 && (
              <section className="space-y-2.5 pb-8">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Sparkles size={14} className="text-cta" />
                  <span>Bản tóm tắt đã tạo ({filteredSummaries.length})</span>
                </h2>

                {filteredSummaries.length === 0 ? (
                  <div className="p-8 text-center bg-surface border border-border-default rounded-xl text-xs text-text-muted">
                    Không tìm thấy bản tóm tắt nào khớp với từ khóa &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredSummaries.map((item) => {
                      const doc = docMap.get(item.documentId);
                      const sub = doc ? subjectMap.get(doc.subjectId) : undefined;
                      return (
                        <div
                          key={item.id}
                          onClick={() => setActiveSummary(item)}
                          className="p-5 bg-surface border border-border-default rounded-xl shadow-xs hover:border-primary-400 hover:shadow-md transition-all duration-fast flex flex-col justify-between group cursor-pointer"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 text-xs text-text-muted mb-2">
                              {sub ? (
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-text-secondary truncate">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: sub.colorHex || '#0D9488' }}
                                  />
                                  <span className="truncate">{sub.title}</span>
                                </span>
                              ) : (
                                <span className="file-badge badge-code">Tóm tắt</span>
                              )}
                            </div>

                            <h3 className="font-bold text-sm text-text-primary mb-2 line-clamp-2 group-hover:text-primary transition-colors">
                              {item.title}
                            </h3>

                            <p className="text-xs text-text-secondary line-clamp-3 leading-relaxed mb-4">
                              {item.shortOverview}
                            </p>
                          </div>

                          <div
                            className="pt-3 border-t border-border-subtle flex items-center justify-between gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleCopySummary(item)}
                                title="Sao chép tóm tắt"
                                className="btn-icon p-1.5 text-text-muted hover:text-primary hover:bg-primary-subtle rounded-md"
                              >
                                {copiedId === item.id ? (
                                  <Check size={14} className="text-emerald-600" />
                                ) : (
                                  <Copy size={14} />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSummary(item)}
                                title="Xóa bản tóm tắt"
                                className="btn-icon p-1.5 text-text-muted hover:text-status-danger hover:bg-status-danger-bg rounded-md"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => setActiveSummary(item)}
                              className="text-xs font-semibold text-primary hover:text-primary-hover inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span>Đọc đầy đủ</span>
                              <ArrowRight size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </main>
        </div>
      </div>

      {/* Full Summary Reader Modal (wide comfortable reading view) */}
      {activeSummary && (
        <div
          className="dms-modal-backdrop p-3 sm:p-6"
          onClick={() => !isRegenerating && setActiveSummary(null)}
        >
          <div
            className="w-[94vw] max-w-5xl h-[90vh] bg-surface border border-border-default rounded-2xl shadow-xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header (single clean bar with all actions) */}
            <div className="dms-modal-header shrink-0">
              <div className="min-w-0 pr-2">
                <h3 className="font-bold text-base text-text-primary truncate">
                  {activeSummary.title}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopySummary(activeSummary)}
                  className="btn btn-secondary py-1.5 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  title="Sao chép toàn bộ tóm tắt"
                >
                  {copiedId === activeSummary.id ? (
                    <Check size={13} className="text-emerald-600" />
                  ) : (
                    <Copy size={13} />
                  )}
                  <span className="hidden sm:inline">Sao chép</span>
                </button>
                <button
                  type="button"
                  disabled={isRegenerating}
                  onClick={() => void handleRegenerateActive()}
                  className="btn btn-secondary py-1.5 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Tạo lại bản tóm tắt"
                >
                  <RotateCw size={13} className={isRegenerating ? 'animate-spin' : ''} />
                  <span className="hidden sm:inline">Tạo lại</span>
                </button>
                <Link
                  href={`/documents/${activeSummary.documentId}?tab=summary`}
                  className="btn btn-primary py-1.5 px-3 text-xs inline-flex items-center gap-1.5"
                >
                  <BookOpen size={13} />
                  <span>Mở tài liệu gốc</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveSummary(null)}
                  className="btn-icon p-1.5 text-text-muted hover:text-text-primary"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Interactive SummaryTab Body */}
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
        title="Xóa bản tóm tắt?"
        description={`Bạn có chắc muốn xóa bản tóm tắt "${confirmDeleteSummary?.title || ''}"? Tài liệu gốc vẫn được giữ nguyên và bạn có thể tạo lại bất cứ lúc nào.`}
        confirmLabel="Xóa tóm tắt"
        variant="danger"
        isLoading={isDeleting}
        onCancel={() => !isDeleting && setConfirmDeleteSummary(null)}
        onConfirm={executeDeleteSummary}
      />
    </div>
  );
}
