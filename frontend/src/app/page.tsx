'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Subject, Document, LearningProgress, UserStats } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { subjectsApi, documentsApi, usersApi } from '@/lib/api';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { ProgressOverview } from '@/components/dashboard/ProgressOverview';
import { DocumentFilters } from '@/components/dashboard/DocumentFilters';
import { DocumentList } from '@/components/dashboard/DocumentList';
import { UploadModal } from '@/components/modals/UploadModal';
import { CreateSubjectModal } from '@/components/modals/CreateSubjectModal';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { CommandPalette } from '@/components/common/CommandPalette';
import {
  Sparkles,
  HelpCircle,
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
} from 'lucide-react';

const EMPTY_PROGRESS: LearningProgress = {
  id: 'prog_0',
  userId: 'user_default',
  totalStudyMinutes: 0,
  documentsReadCount: 0,
  quizzesCompletedCount: 0,
  quizAverageScore: 0,
  flashcardsMasteredCount: 0,
  currentStreakDays: 0,
  longestStreakDays: 0,
  activityHistory: [],
  lastActiveAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  // 1. Data States
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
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
        const [subjectsData, docsData, statsData] = await Promise.all([
          subjectsApi.getAll(),
          documentsApi.getAll(),
          usersApi.getStats().catch(() => null),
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
          if (statsData) {
            setStats(statsData);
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

  // Sync ?tab=all or ?subject=<id> when navigated from another page via Sidebar
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const subjectParam = params.get('subject');
    if (subjectParam) {
      setSelectedSubjectId(subjectParam);
      setActiveNavTab('all');
    } else if (params.get('tab') === 'all') {
      setActiveNavTab('all');
    }
  }, []);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  // 3. Modals, Onboarding & Drag-Drop States
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [isGlobalDragging, setIsGlobalDragging] = useState(false);
  const dragCounterRef = useRef(0);

  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);

  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<Document | null>(null);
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
            total_flashcards: 0,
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
            total_flashcards: 0,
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

    const file = e.dataTransfer.files[0];
    if (subjects.length === 0) {
      showToast('Hãy tạo môn học đầu tiên trước khi tải tài liệu lên.', 'info');
      setEditingSubject(null);
      setIsSubjectModalOpen(true);
      return;
    }
    setDroppedFile(file);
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
            if (typeof window !== 'undefined' && window.location.search) {
              window.history.replaceState(null, '', '/');
            }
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
                ? 'Trang chủ'
                : 'Tất cả tài liệu'
          }
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q);
            if (q.trim() && activeNavTab === 'home') {
              setActiveNavTab('all');
            }
          }}
          onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          onBackToAllDocuments={() => {
            setSelectedSubjectId('all');
            setActiveNavTab('all');
          }}
        />

        <div className="dms-content-wrapper">
          <main className="dms-main-view">
            {/* Hero / Subject Context Banner */}
            {activeSubject ? (
              <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-border-default shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden">
                <div
                  className="absolute left-0 top-0 bottom-0 w-1.5"
                  style={{ backgroundColor: activeSubject.colorHex || '#0D9488' }}
                />
                <div className="pl-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg sm:text-xl font-bold text-text-primary truncate">
                      {activeSubject.title}
                    </h1>
                    {activeSubject.code && (
                      <span className="text-xs px-2 py-0.5 rounded-md bg-primary-subtle text-primary border border-primary-200 font-mono font-semibold">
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
                      `${activeSubject.totalDocuments ?? 0} tài liệu • ${activeSubject.creditHours ?? 3} tín chỉ`}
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
                    <span>Tải lên môn này</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSubject(activeSubject);
                      setIsSubjectModalOpen(true);
                    }}
                    className="btn btn-secondary py-1.5 px-3 text-xs cursor-pointer"
                    title="Chỉnh sửa thông tin môn học"
                  >
                    <Pencil size={13} />
                    <span>Sửa</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSubjectId('all')}
                    className="btn btn-secondary py-1.5 px-3 text-xs cursor-pointer"
                  >
                    Tất cả môn
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSubject(activeSubject)}
                    className="btn btn-secondary py-1.5 px-2.5 text-xs text-status-danger border-red-200 hover:bg-status-danger-bg cursor-pointer"
                    title="Xóa môn học"
                    aria-label="Xóa môn học"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-primary-50/90 via-surface to-orange-50/70 dark:from-primary-950/30 dark:via-surface dark:to-orange-950/20 border border-border-default shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary mb-1">
                    <Sparkles size={13} className="text-cta" />
                    <span>Không gian học tập AI DocuNest</span>
                  </div>
                  <h1 className="text-lg sm:text-xl font-bold text-text-primary">
                    {getTimeGreeting()}
                    {user?.name ? `, ${user.name}` : ''}!
                  </h1>
                  <p className="text-xs text-text-secondary mt-0.5">
                    Hiện có <strong>{subjects.length}</strong> môn học và{' '}
                    <strong>{documents.length}</strong> tài liệu sẵn sàng ôn tập cùng AI. Kéo thả file vào đây để tải lên nhanh.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSubject(null);
                      setIsSubjectModalOpen(true);
                    }}
                    className="btn btn-secondary py-2 px-3.5 text-xs cursor-pointer"
                  >
                    <FolderPlus size={15} className="text-primary" />
                    <span>Tạo môn học</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push('/chat')}
                    className="btn btn-secondary py-2 px-3.5 text-xs cursor-pointer"
                  >
                    <Bot size={15} className="text-primary" />
                    <span>Hỏi đáp AI</span>
                  </button>
                </div>
              </div>
            )}

            {/* SECTION 1: Home Overview */}
            {activeNavTab === 'home' && !activeSubject && (
              <>
                <section aria-label="Tiến độ học tập">
                  <ProgressOverview
                    progress={progress}
                    stats={stats}
                    subjects={subjects}
                  />
                </section>

                {/* AI Tools Quick Shortcuts */}
                <section aria-label="Lối tắt AI" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Link
                    href="/summaries"
                    className="group p-4 rounded-xl bg-surface border border-border-default hover:border-primary/50 hover:shadow-xs transition-all flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="w-8 h-8 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-cta flex items-center justify-center mb-2">
                        <Sparkles size={16} />
                      </div>
                      <h3 className="text-xs font-semibold text-text-primary group-hover:text-primary transition-colors">
                        Tóm tắt tài liệu AI
                      </h3>
                      <p className="text-[11px] text-text-muted leading-relaxed">
                        Xem lại các bản tóm tắt ý chính và khái niệm trọng tâm.
                      </p>
                    </div>
                    <ArrowRight size={14} className="text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                  </Link>

                  <Link
                    href="/quizzes"
                    className="group p-4 rounded-xl bg-surface border border-border-default hover:border-primary/50 hover:shadow-xs transition-all flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="w-8 h-8 rounded-lg bg-primary-subtle text-primary flex items-center justify-center mb-2">
                        <HelpCircle size={16} />
                      </div>
                      <h3 className="text-xs font-semibold text-text-primary group-hover:text-primary transition-colors">
                        Ngân hàng Quiz
                      </h3>
                      <p className="text-[11px] text-text-muted leading-relaxed">
                        Luyện tập bộ câu hỏi trắc nghiệm sinh ra từ bài giảng.
                      </p>
                    </div>
                    <ArrowRight size={14} className="text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                  </Link>

                  <Link
                    href="/chat"
                    className="group p-4 rounded-xl bg-surface border border-border-default hover:border-primary/50 hover:shadow-xs transition-all flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="w-8 h-8 rounded-lg bg-primary-subtle text-primary flex items-center justify-center mb-2">
                        <Bot size={16} />
                      </div>
                      <h3 className="text-xs font-semibold text-text-primary group-hover:text-primary transition-colors">
                        Hỏi đáp RAG
                      </h3>
                      <p className="text-[11px] text-text-muted leading-relaxed">
                        Đặt câu hỏi trực tiếp trên toàn bộ tài liệu môn học của bạn.
                      </p>
                    </div>
                    <ArrowRight size={14} className="text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                  </Link>
                </section>

                {/* Your Subjects Grid */}
                {subjects.length > 0 && (
                  <section aria-label="Môn học của bạn" className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                        <BookOpen size={14} className="text-primary" />
                        <span>Môn học của bạn ({subjects.length})</span>
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubject(null);
                          setIsSubjectModalOpen(true);
                        }}
                        className="text-xs font-medium text-primary hover:underline cursor-pointer"
                      >
                        + Tạo môn học
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {subjects.map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            setSelectedSubjectId(sub.id);
                            setActiveNavTab('all');
                          }}
                          className="text-left p-3.5 rounded-xl bg-surface border border-border-default hover:border-primary/50 hover:shadow-xs transition-all cursor-pointer flex items-center justify-between gap-3 group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: sub.colorHex || '#0D9488' }}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-text-primary truncate group-hover:text-primary transition-colors">
                                {sub.title}
                              </div>
                              <div className="text-[11px] text-text-muted truncate">
                                {sub.code ? `${sub.code} • ` : ''}
                                {sub.totalDocuments ?? 0} tài liệu
                              </div>
                            </div>
                          </div>
                          <ArrowRight size={14} className="text-text-muted group-hover:text-primary shrink-0" />
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Recent Documents Header */}
                <div className="flex items-center justify-between pt-1">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                    <FileText size={14} className="text-primary" />
                    <span>Tài liệu gần đây</span>
                  </h2>
                  {documents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubjectId('all');
                        setActiveNavTab('all');
                      }}
                      className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Xem tất cả ({documents.length})</span>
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse pt-2">
                  {[1, 2, 3].map((idx) => (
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
                  onStartQuiz={(doc) => router.push(`/documents/${doc.id}?tab=quiz`)}
                  onOpenSummary={(doc) => router.push(`/documents/${doc.id}?tab=summary`)}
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
                  <div className="flex items-center gap-2">
                    <FileText size={20} className="text-primary shrink-0" />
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
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-2">
                    Tương tác AI
                  </h4>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => router.push(`/documents/${selectedDocument.id}`)}
                      className="btn btn-cta w-full justify-center text-xs cursor-pointer py-2 font-semibold shadow-xs"
                    >
                      <Sparkles size={14} />
                      <span>Mở Không gian học tập AI</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => router.push(`/documents/${selectedDocument.id}?tab=summary`)}
                      className="btn btn-secondary w-full justify-start text-xs cursor-pointer py-2"
                    >
                      <FileText size={14} className="text-primary" />
                      <span>Xem tóm tắt nội dung</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => router.push(`/documents/${selectedDocument.id}?tab=quiz`)}
                      className="btn btn-secondary w-full justify-start text-xs cursor-pointer py-2"
                    >
                      <HelpCircle size={14} className="text-cta" />
                      <span>Làm bài trắc nghiệm ôn tập</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => router.push(`/documents/${selectedDocument.id}?tab=chat`)}
                      className="btn btn-secondary w-full justify-start text-xs cursor-pointer py-2"
                    >
                      <Bot size={14} className="text-primary" />
                      <span>Hỏi đáp RAG với tài liệu</span>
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
        }}
        subjects={subjects}
        initialSubjectId={selectedSubjectId}
        initialFile={droppedFile}
        onUploadSuccess={handleUploadSuccess}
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

      <ConfirmModal
        isOpen={Boolean(confirmDeleteDoc)}
        title="Xóa tài liệu"
        description={
          confirmDeleteDoc
            ? `Bạn có chắc muốn xóa tài liệu "${confirmDeleteDoc.title}" cùng toàn bộ tóm tắt, câu hỏi Quiz và Flashcard liên quan? Hành động này không thể hoàn tác.`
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
