'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Subject, Document, LearningProgress, UserStats, StudyStats } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { subjectsApi, documentsApi, usersApi, studyApi, aiApi } from '@/lib/api';
import { getSubjectColor } from '@/lib/subjectColors';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { FileTypeVisual } from '@/components/FileTypeVisual';
import { DashboardAnalyticsSection } from '@/components/dashboard/DashboardAnalyticsSection';
import { ProgressOverview } from '@/components/dashboard/ProgressOverview';
import { DocumentFilters } from '@/components/dashboard/DocumentFilters';
import { DocumentList } from '@/components/dashboard/DocumentList';
import { UploadModal } from '@/components/modals/UploadModal';
import { CreateSubjectModal } from '@/components/modals/CreateSubjectModal';
import { ShareDocumentModal } from '@/components/modals/ShareDocumentModal';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { CommandPalette } from '@/components/common/CommandPalette';
import {
  Sparkles,
  HelpCircle,
  ClipboardCheck,
  Bot,
  X,
  FileText,
  UploadCloud,
  FolderPlus,
  Trash2,
  Download,
  Pencil,
  ArrowRight,
  BookOpen,
  Share2,
} from 'lucide-react';

const EMPTY_PROGRESS: LearningProgress = {
  id: 'prog_0',
  userId: 'user_default',
  totalStudyMinutes: 0,
  documentsReadCount: 0,
  quizzesCompletedCount: 0,
  quizAverageScore: 0,
  currentStreakDays: 0,
  longestStreakDays: 0,
  activityHistory: [],
  lastActiveAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function getTimeGreetingKey(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'landing.greetingMorning';
  if (hour < 18) return 'landing.greetingAfternoon';
  return 'landing.greetingEvening';
}

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();

  // 1. Data States
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [studyStats, setStudyStats] = useState<StudyStats | null>(null);
  const [summariesCount, setSummariesCount] = useState<number>(0);
  const [progress, setProgress] = useState<LearningProgress>(EMPTY_PROGRESS);
  const [isLoadingSubjects, setIsLoadingSubjects] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    const fetchData = async () => {
      if (!user) {
        if (isMounted) setIsLoadingSubjects(false);
        return;
      }

      setIsLoadingSubjects(true);
      try {
        const [subjectsData, docsData, statsData, studyStatsData, summariesData] = await Promise.all([
          subjectsApi.getAll(),
          documentsApi.getAll(),
          usersApi.getStats().catch(() => null),
          studyApi.getStats().catch(() => null),
          aiApi.listSummaries().catch(() => []),
        ]);
        if (isMounted) {
          const docCountBySubject = docsData.reduce<Record<string, number>>((acc, d) => {
            acc[d.subjectId] = (acc[d.subjectId] || 0) + 1;
            return acc;
          }, {});
          setSubjects(
            subjectsData.map((s) => ({
              ...s,
              totalDocuments: docCountBySubject[s.id] || 0,
            })),
          );
          setDocuments(docsData);
          setSummariesCount(Array.isArray(summariesData) ? summariesData.length : 0);
          if (statsData) {
            setStats(statsData);
          }
          if (studyStatsData) {
            setStudyStats(studyStatsData);
          }
          setProgress((prev) => ({
            ...prev,
            documentsReadCount: docsData.length,
          }));
        }
      } catch (err) {
        console.error('Không thể tải dữ liệu môn học và tài liệu:', err);
        if (isMounted) {
          showToast('Không thể tải dữ liệu từ máy chủ.', 'error');
        }
      } finally {
        if (isMounted) {
          setIsLoadingSubjects(false);
        }
      }
    };

    void fetchData();
    return () => {
      isMounted = false;
    };
  }, [user, showToast]);

  // 2. Navigation, Mobile Drawer, Command Palette & Filtering States
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [selectedFileType, setSelectedFileType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [activeNavTab, setActiveNavTab] = useState<'home' | 'all' | 'progress'>('home');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Sync ?tab=all or ?subject=<id> when navigated from another page via Sidebar or Back button
  const hasHydratedUrlRef = useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('createSubject') === '1') setIsSubjectModalOpen(true);
    const subjectParam = params.get('subject');
    if (subjectParam) {
      setSelectedSubjectId(subjectParam);
      setActiveNavTab('all');
    } else if (params.get('tab') === 'all') {
      setActiveNavTab('all');
    }
    hasHydratedUrlRef.current = true;
  }, []);

  // Keep browser URL synced with current tab/subject so Back from /documents/[id] returns to exact view
  useEffect(() => {
    if (typeof window === 'undefined' || !hasHydratedUrlRef.current) return;
    const nextUrl =
      selectedSubjectId && selectedSubjectId !== 'all'
        ? `/dashboard?subject=${encodeURIComponent(selectedSubjectId)}`
        : activeNavTab === 'all'
          ? '/dashboard?tab=all'
          : '/dashboard';
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl !== nextUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [activeNavTab, selectedSubjectId]);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  // 3. Modals, Onboarding & Drag-Drop States
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [droppedFiles, setDroppedFiles] = useState<File[]>([]);
  const [isGlobalDragging, setIsGlobalDragging] = useState(false);
  const dragCounterRef = useRef(0);

  // Auto-poll document status while any uploaded document is still being processed (OCR/indexing)
  const hasProcessingDocs = useMemo(
    () =>
      documents.some(
        (d) =>
          d.aiStatus === 'extracting' ||
          d.aiStatus === 'summarizing' ||
          d.aiStatus === 'embedding'
      ),
    [documents]
  );

  useEffect(() => {
    if (!user || !hasProcessingDocs) return;
    let active = true;
    const timer = window.setInterval(() => {
      documentsApi
        .getAll()
        .then((freshDocs) => {
          if (active) setDocuments(freshDocs);
        })
        .catch(() => {});
    }, 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user, hasProcessingDocs]);

  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);

  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<Document | null>(null);
  const [sharingDoc, setSharingDoc] = useState<Document | null>(null);
  const [confirmDeleteSubject, setConfirmDeleteSubject] = useState<Subject | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      if (selectedSubjectId !== 'all' && doc.subjectId !== selectedSubjectId) {
        return false;
      }
      if (selectedFileType !== 'all' && doc.fileType !== selectedFileType) {
        return false;
      }
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchTitle = doc.title.toLowerCase().includes(q);
        const matchOriginal = doc.originalName.toLowerCase().includes(q);
        if (!matchTitle && !matchOriginal) return false;
      }
      return true;
    });
  }, [documents, selectedSubjectId, selectedFileType, searchQuery]);

  const activeSubject = useMemo(() => {
    return subjects.find((s) => s.id === selectedSubjectId);
  }, [subjects, selectedSubjectId]);

  const handleUploadSuccess = (newDoc: Document) => {
    setDocuments((prev) => [newDoc, ...prev]);
    setSubjects((prev) =>
      prev.map((s) =>
        s.id === newDoc.subjectId
          ? { ...s, totalDocuments: (s.totalDocuments ?? 0) + 1 }
          : s,
      ),
    );
    setStats((prev) =>
      prev
        ? { ...prev, total_documents: prev.total_documents + 1 }
        : {
            total_subjects: subjects.length,
            total_documents: documents.length + 1,
            total_quizzes: 0,
          },
    );
    setProgress((prev) => ({
      ...prev,
      documentsReadCount: prev.documentsReadCount + 1,
    }));
    showToast(`Đã tải lên "${newDoc.title}" thành công!`, 'success');
  };

  const handleCreateSubject = (newSubject: Subject) => {
    setSubjects((prev) => [...prev, newSubject]);
    setSelectedSubjectId(newSubject.id);
    setStats((prev) =>
      prev
        ? { ...prev, total_subjects: prev.total_subjects + 1 }
        : {
            total_subjects: subjects.length + 1,
            total_documents: documents.length,
            total_quizzes: 0,
          },
    );
    showToast(`Đã tạo môn học "${newSubject.title}"`, 'success');
  };

  const handleUpdateSubject = (updated: Subject) => {
    setSubjects((prev) =>
      prev.map((s) =>
        s.id === updated.id
          ? { ...updated, totalDocuments: s.totalDocuments ?? 0 }
          : s,
      ),
    );
    showToast(`Đã cập nhật môn học "${updated.title}"`, 'success');
  };

  const executeDeleteDocument = async () => {
    if (!confirmDeleteDoc) return;
    const doc = confirmDeleteDoc;
    setIsDeleting(true);
    try {
      await documentsApi.delete(doc.id);
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
      setSubjects((prev) =>
        prev.map((s) =>
          s.id === doc.subjectId
            ? { ...s, totalDocuments: Math.max(0, (s.totalDocuments ?? 1) - 1) }
            : s,
        ),
      );
      setStats((prev) =>
        prev
          ? { ...prev, total_documents: Math.max(0, prev.total_documents - 1) }
          : prev,
      );
      if (selectedDocument?.id === doc.id) {
        setSelectedDocument(null);
      }
      setConfirmDeleteDoc(null);
      showToast(`Đã xóa tài liệu "${doc.title}"`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể xóa tài liệu.',
        'error',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const executeDeleteSubject = async () => {
    if (!confirmDeleteSubject) return;
    const subject = confirmDeleteSubject;
    setIsDeleting(true);
    try {
      await subjectsApi.delete(subject.id);
      setSubjects((prev) => prev.filter((s) => s.id !== subject.id));
      setSelectedSubjectId('all');
      setStats((prev) =>
        prev
          ? { ...prev, total_subjects: Math.max(0, prev.total_subjects - 1) }
          : prev,
      );
      setConfirmDeleteSubject(null);
      showToast(`Đã xóa môn học "${subject.title}"`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể xóa môn học này.',
        'error',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  // Global Drag & Drop handlers on Dashboard
  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    dragCounterRef.current += 1;
    setIsGlobalDragging(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsGlobalDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
    e.preventDefault();
    dragCounterRef.current = 0;
    setIsGlobalDragging(false);

    const files = Array.from(e.dataTransfer.files);
    if (subjects.length === 0) {
      showToast('Hãy tạo môn học đầu tiên trước khi tải tài liệu lên.', 'info');
      setEditingSubject(null);
      setIsSubjectModalOpen(true);
      return;
    }
    setDroppedFile(files.length === 1 ? files[0] : null);
    setDroppedFiles(files);
    setIsUploadModalOpen(true);
  };

  return (
    <div
      className="dms-app-layout relative"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Global Drag & Drop Overlay */}
      {isGlobalDragging && (
        <div className="fixed inset-0 z-[700] bg-primary-950/55 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none animate-in fade-in duration-fast">
          <div className="max-w-md w-full p-8 rounded-3xl bg-surface border-2 border-dashed border-primary shadow-floating text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-primary-subtle text-primary flex items-center justify-center">
              <UploadCloud size={32} />
            </div>
            <h2 className="text-lg font-bold text-text-primary">
              Thả tệp vào đây để tải lên DocuNest
            </h2>
            <p className="text-xs text-text-muted">
              Hỗ trợ PDF, DOCX, PPTX, TXT và Markdown (tối đa 50MB)
            </p>
          </div>
        </div>
      )}

      {/* 1. COLLAPSIBLE SIDEBAR */}
      <Sidebar
        onEditSubject={(subject) => { setEditingSubject(subject); setIsSubjectModalOpen(true); }}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        subjects={subjects}
        selectedSubjectId={selectedSubjectId}
        onSelectSubject={(id) => {
          setSelectedSubjectId(id);
          if (id !== 'all') {
            setActiveNavTab('all');
          }
        }}
        activeNavTab={activeNavTab}
        onNavTabChange={(tab) => {
          setActiveNavTab(tab);
          if (tab === 'home') {
            setSelectedSubjectId('all');
          }
        }}
        onOpenCreateSubject={() => {
          setEditingSubject(null);
          setIsSubjectModalOpen(true);
        }}
        onOpenUploadModal={() => {
          setDroppedFile(null);
          setIsUploadModalOpen(true);
        }}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* 2. MAIN WORKSPACE */}
      <div className="dms-workspace">
        <Header
          activeSubject={activeSubject}
          pageTitle={
            activeSubject
              ? undefined
              : activeNavTab === 'home'
                ? t('nav.home')
                : t('nav.allDocuments')
          }
          onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
          onBackToAllDocuments={() => {
            setSelectedSubjectId('all');
            setActiveNavTab('all');
          }}
        />

        <div className="dms-content-wrapper bg-[#F4F7FB] dark:bg-zinc-950">
          <main className="dms-main-view bg-[#F4F7FB] dark:bg-zinc-950">
            {/* Subject Context Banner (when inside a specific subject) or All Documents Header */}
            {activeSubject ? (
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden">
                <div
                  className="absolute left-0 top-0 bottom-0 w-1.5"
                  style={{ backgroundColor: getSubjectColor(activeSubject) }}
                />
                <div className="pl-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg sm:text-xl font-bold text-text-primary truncate">
                      {activeSubject.title}
                    </h1>
                    {activeSubject.code && (
                      <span className="text-xs px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 font-mono font-semibold">
                        {activeSubject.code}
                      </span>
                    )}
                    {activeSubject.semester && (
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-canvas text-text-muted border border-border-default">
                        {activeSubject.semester}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-muted mt-1">
                    {activeSubject.description ||
                      `${t('common.documentsCount', { count: activeSubject.totalDocuments ?? 0 })} • ${t('common.creditsCount', { count: activeSubject.creditHours ?? 3 })}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 pl-2 sm:pl-0">
                  <button
                    type="button"
                    onClick={() => {
                      setDroppedFile(null);
                      setIsUploadModalOpen(true);
                    }}
                    className="btn btn-cta py-1.5 px-3 text-xs cursor-pointer"
                  >
                    <UploadCloud size={14} />
                    <span>{t('dashboard.uploadToSubject')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSubject(activeSubject);
                      setIsSubjectModalOpen(true);
                    }}
                    className="btn btn-secondary py-1.5 px-3 text-xs cursor-pointer"
                    title={t('dashboard.editSubjectTitle')}
                  >
                    <Pencil size={13} />
                    <span>{t('common.edit')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSubjectId('all')}
                    className="btn btn-secondary py-1.5 px-3 text-xs cursor-pointer"
                  >
                    {t('dashboard.allSubjects')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSubject(activeSubject)}
                    className="btn btn-secondary py-1.5 px-2.5 text-xs text-status-danger border-red-200 hover:bg-status-danger-bg cursor-pointer"
                    title={t('dashboard.deleteSubjectTitle')}
                    aria-label={t('dashboard.deleteSubjectTitle')}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ) : activeNavTab !== 'home' ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] px-6 py-4 shadow-sm">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
                    {t('dashboard.allDocumentsTitle')}
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
                    {t('common.subjectsCount', { count: subjects.length })} ·{' '}
                    {t('common.documentsCount', { count: documents.length })}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => router.push('/chat')}
                    className="h-9 px-3.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-zinc-800/80 hover:bg-slate-100 dark:hover:bg-zinc-800 text-sm font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Bot size={15} className="text-sky-600 dark:text-sky-400" />
                    <span>{t('landing.aiChatCta')}</span>
                  </button>
                </div>
              </div>
            ) : null}

            {/* SECTION 1: Home Overview — Greeting Banner, 4 Pastel KPIs, 2 Charts, Subjects & Recent Documents */}
            {activeNavTab === 'home' && !activeSubject && (
              <>
                <DashboardAnalyticsSection
                  userName={user?.name}
                  subjects={subjects}
                  documents={documents}
                  summariesCount={summariesCount}
                  quizzesCount={stats?.total_quizzes ?? 0}
                  studyStats={studyStats}
                  isLoading={isLoadingSubjects}
                  onViewAllDocuments={() => {
                    setSelectedSubjectId('all');
                    setActiveNavTab('all');
                  }}
                  onSelectSubject={(subjectId) => {
                    setSelectedSubjectId(subjectId);
                    setActiveNavTab('all');
                  }}
                  onOpenCreateSubject={() => {
                    setEditingSubject(null);
                    setIsSubjectModalOpen(true);
                  }}
                />

                {/* Your Subjects Grid */}
                {subjects.length > 0 && (
                  <section
                    id="dashboard-subjects-section"
                    aria-label="Your subjects"
                    className="space-y-3 pt-1"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                        <BookOpen size={13} className="text-sky-600 dark:text-sky-400" />
                        <span>{t('dashboard.yourSubjects', { count: subjects.length })}</span>
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                      {subjects.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            setSelectedSubjectId(sub.id);
                            setActiveNavTab('all');
                          }}
                          className="text-left p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06] shadow-sm hover:shadow-md hover:border-sky-200/80 dark:hover:border-sky-500/30 hover:-translate-y-0.5 transition-all cursor-pointer flex items-center justify-between gap-3 group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: getSubjectColor(sub) }}
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate group-hover:text-sky-700 dark:group-hover:text-sky-300 transition-colors">
                                {sub.title}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                                {sub.code ? `${sub.code} • ` : ''}
                                {t('common.documentsCount', { count: sub.totalDocuments ?? 0 })}
                              </div>
                            </div>
                          </div>
                          <ArrowRight size={15} className="text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors shrink-0" />
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Recent Documents Header */}
                <div className="flex items-center justify-between pt-1">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <FileText size={13} className="text-sky-600 dark:text-sky-400" />
                    <span>{t('dashboard.recentDocuments')}</span>
                  </h2>
                  {documents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubjectId('all');
                        setActiveNavTab('all');
                      }}
                      className="text-xs font-semibold text-sky-700 hover:text-sky-800 dark:text-sky-400 dark:hover:text-sky-300 inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <span>{t('common.viewAll')} ({documents.length})</span>
                      <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              </>
            )}

            {/* SECTION 2: Document Filters (shown on "Tất cả tài liệu" or inside a Subject) */}
            {(activeNavTab !== 'home' || Boolean(activeSubject)) && subjects.length > 0 && (
              <section aria-label="Bộ lọc tài liệu" className="pt-1">
                <DocumentFilters
                  selectedSubjectId={selectedSubjectId}
                  onSubjectChange={setSelectedSubjectId}
                  selectedFileType={selectedFileType}
                  onFileTypeChange={setSelectedFileType}
                  subjects={subjects}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  totalCount={filteredDocuments.length}
                />
              </section>
            )}

            {/* SECTION 3: Documents Display */}
            <section aria-label="Danh sách tài liệu" className="pb-8">
              {isLoadingSubjects ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 animate-pulse pt-2">
                  {[1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className="h-56 rounded-xl bg-surface border border-border-default p-4 space-y-3"
                    >
                      <div className="h-28 rounded-lg bg-border-subtle" />
                      <div className="h-4 w-2/3 rounded bg-border-default" />
                      <div className="h-3 w-1/3 rounded bg-border-subtle" />
                    </div>
                  ))}
                </div>
              ) : (
                <DocumentList
                  documents={
                    activeNavTab === 'home' && !activeSubject
                      ? filteredDocuments.slice(0, 6)
                      : filteredDocuments
                  }
                  subjects={subjects}
                  viewMode={viewMode}
                  selectedDocumentId={selectedDocument?.id}
                  hasSubjects={subjects.length > 0}
                  onOpenUpload={() => {
                    setDroppedFile(null);
                    setIsUploadModalOpen(true);
                  }}
                  onOpenCreateSubject={() => {
                    setEditingSubject(null);
                    setIsSubjectModalOpen(true);
                  }}
                  onSelectDocument={(doc) => setSelectedDocument(doc)}
                  onOpenWorkspace={(doc) => router.push(`/documents/${doc.id}`)}
                  onStartQuiz={(doc) =>
                    router.push(
                      `/mock-exam?subjectId=${encodeURIComponent(doc.subjectId)}&docId=${encodeURIComponent(doc.id)}`
                    )
                  }
                  onOpenSummary={(doc) =>
                    router.push(`/summaries?docId=${encodeURIComponent(doc.id)}`)
                  }
                  onShareDocument={(doc) => setSharingDoc(doc)}
                  onDeleteDocument={(doc) => setConfirmDeleteDoc(doc)}
                />
              )}
            </section>
          </main>

          {/* 3. RIGHT INSPECTOR PANE */}
          {selectedDocument && (
            <aside className="dms-inspector animate-in fade-in slide-in-from-right duration-fast">
              <div className="flex items-center justify-between pb-3 border-b border-border-default">
                <h3 className="font-bold text-sm text-text-primary">Chi tiết tài liệu</h3>
                <button
                  type="button"
                  onClick={() => setSelectedDocument(null)}
                  className="btn-icon p-1 text-text-muted hover:text-text-primary cursor-pointer"
                  title="Đóng bảng chi tiết"
                  aria-label="Đóng bảng chi tiết"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="py-4 space-y-4">
                <div className="p-3.5 bg-canvas rounded-xl border border-border-default space-y-2">
                  <div className="flex items-center gap-3">
                    <FileTypeVisual fileType={selectedDocument.fileType} size="sm" />
                    <span className="font-semibold text-xs text-text-primary line-clamp-2">
                      {selectedDocument.title}
                    </span>
                  </div>
                  <div className="text-[11px] text-text-muted space-y-1">
                    <div>
                      <strong>Tệp gốc:</strong> {selectedDocument.originalName}
                    </div>
                    <div>
                      <strong>Dung lượng:</strong> {(selectedDocument.fileSize / (1024 * 1024)).toFixed(2)} MB
                    </div>
                    {selectedDocument.metadata?.pageCount && (
                      <div>
                        <strong>Số trang:</strong> {selectedDocument.metadata.pageCount} trang
                      </div>
                    )}
                    {selectedDocument.metadata?.wordCount && (
                      <div>
                        <strong>Số từ:</strong> {selectedDocument.metadata.wordCount.toLocaleString('vi-VN')} từ
                      </div>
                    )}
                    <div>
                      <strong>Ngày tải lên:</strong> {new Date(selectedDocument.createdAt).toLocaleDateString('vi-VN')}
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-medium uppercase tracking-wider text-text-muted mb-2">
                    Thao tác nhanh
                  </h4>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => router.push(`/documents/${selectedDocument.id}`)}
                      className="w-full h-9 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <BookOpen size={14} />
                      <span>Mở tài liệu</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        router.push(
                          `/summaries?docId=${encodeURIComponent(selectedDocument.id)}`
                        )
                      }
                      className="btn btn-secondary w-full justify-start text-xs cursor-pointer py-2"
                    >
                      <FileText size={14} className="text-zinc-400" />
                      <span>Xem tóm tắt</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        router.push(
                          `/mock-exam?subjectId=${encodeURIComponent(selectedDocument.subjectId)}&docId=${encodeURIComponent(selectedDocument.id)}`
                        )
                      }
                      className="btn btn-secondary w-full justify-start text-xs cursor-pointer py-2"
                    >
                      <HelpCircle size={14} className="text-zinc-400" />
                      <span>Làm bài trắc nghiệm</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        router.push(
                          `/chat?docId=${encodeURIComponent(selectedDocument.id)}&subjectId=${encodeURIComponent(selectedDocument.subjectId)}`
                        )
                      }
                      className="btn btn-secondary w-full justify-start text-xs cursor-pointer py-2"
                    >
                      <Bot size={14} className="text-zinc-400" />
                      <span>Hỏi đáp với tài liệu</span>
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-border-subtle space-y-2">
                  {selectedDocument.fileUrl && (
                    <a
                      href={selectedDocument.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={selectedDocument.originalName}
                      className="btn btn-secondary w-full justify-start text-xs cursor-pointer py-2"
                    >
                      <Download size={14} className="text-text-secondary" />
                      <span>Tải tệp gốc về máy</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => setSharingDoc(selectedDocument)}
                    className="btn btn-secondary w-full justify-start text-xs cursor-pointer py-2"
                  >
                    <Share2 size={14} />
                    <span>{t('share.buttonLabel')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmDeleteDoc(selectedDocument)}
                    className="btn btn-secondary w-full justify-start text-xs cursor-pointer py-2 text-status-danger border-red-200 hover:bg-status-danger-bg"
                  >
                    <Trash2 size={14} />
                    <span>Xóa tài liệu</span>
                  </button>
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* 4. MODALS & COMMAND PALETTE */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => {
          setIsUploadModalOpen(false);
          setDroppedFile(null);
          setDroppedFiles([]);
        }}
        subjects={subjects}
        initialSubjectId={selectedSubjectId}
        initialFile={droppedFile}
        initialFiles={droppedFiles}
        onUploadSuccess={handleUploadSuccess}
        onSubjectCreated={(newSub) => {
          setSubjects((prev) =>
            prev.some((s) => s.id === newSub.id) ? prev : [newSub, ...prev]
          );
          showToast(t('subjects.createSuccess', { title: newSub.title }), 'success');
        }}
      />

      <CreateSubjectModal
        isOpen={isSubjectModalOpen}
        onClose={() => {
          setIsSubjectModalOpen(false);
          setEditingSubject(null);
        }}
        onCreateSubject={handleCreateSubject}
        editingSubject={editingSubject}
        onUpdateSubject={handleUpdateSubject}
      />

      <ShareDocumentModal
        isOpen={Boolean(sharingDoc)}
        document={sharingDoc ? { id: sharingDoc.id, title: sharingDoc.title } : null}
        onClose={() => setSharingDoc(null)}
      />

      <ConfirmModal
        isOpen={Boolean(confirmDeleteDoc)}
        title="Xóa tài liệu"
        description={
          confirmDeleteDoc
            ? `Bạn có chắc muốn xóa tài liệu "${confirmDeleteDoc.title}" cùng toàn bộ tóm tắt, ghi chú và dữ liệu liên quan? Hành động này không thể hoàn tác.`
            : ''
        }
        confirmLabel="Xóa tài liệu"
        isLoading={isDeleting}
        onConfirm={() => void executeDeleteDocument()}
        onCancel={() => setConfirmDeleteDoc(null)}
      />

      <ConfirmModal
        isOpen={Boolean(confirmDeleteSubject)}
        title="Xóa môn học"
        description={
          confirmDeleteSubject
            ? `Bạn có chắc muốn xóa môn học "${confirmDeleteSubject.title}"? (Lưu ý: Bạn cần xóa toàn bộ tài liệu trong môn học trước khi xóa môn học.)`
            : ''
        }
        confirmLabel="Xóa môn học"
        isLoading={isDeleting}
        onConfirm={() => void executeDeleteSubject()}
        onCancel={() => setConfirmDeleteSubject(null)}
      />

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        subjects={subjects}
        documents={documents}
        onSelectSubject={(id) => {
          setSelectedSubjectId(id);
          setActiveNavTab('all');
        }}
        onOpenUpload={() => {
          if (subjects.length > 0) {
            setDroppedFile(null);
            setIsUploadModalOpen(true);
          } else {
            showToast('Hãy tạo môn học đầu tiên trước khi tải tài liệu.', 'info');
            setEditingSubject(null);
            setIsSubjectModalOpen(true);
          }
        }}
        onOpenCreateSubject={() => {
          setEditingSubject(null);
          setIsSubjectModalOpen(true);
        }}
      />
    </div>
  );
}
