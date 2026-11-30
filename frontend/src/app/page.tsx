'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { Subject, Document, LearningProgress } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { subjectsApi, documentsApi } from '@/lib/api';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { ProgressOverview } from '@/components/dashboard/ProgressOverview';
import { DocumentFilters } from '@/components/dashboard/DocumentFilters';
import { DocumentList } from '@/components/dashboard/DocumentList';
import { UploadModal } from '@/components/modals/UploadModal';
import { CreateSubjectModal } from '@/components/modals/CreateSubjectModal';
import {
  Sparkles,
  HelpCircle,
  Bot,
  X,
  FileText
} from 'lucide-react';

// Default Clean Empty State (Zero Mock Data)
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

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();

  // 1. Data States: INITIALIZED EMPTY (No hardcoded mock data)
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [progress, setProgress] = useState<LearningProgress>(EMPTY_PROGRESS);
  const [isLoadingSubjects, setIsLoadingSubjects] = useState<boolean>(true);

  // Fetch subjects & documents from backend on mount or when user changes
  useEffect(() => {
    let isMounted = true;
    const fetchData = async () => {
      try {
        const [subjectsData, docsData] = await Promise.all([
          subjectsApi.getAll(),
          documentsApi.getAll(),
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
            }))
          );
          setDocuments(docsData);
        }
      } catch (err) {
        console.error('Không thể tải dữ liệu môn học và tài liệu:', err);
      } finally {
        if (isMounted) {
          setIsLoadingSubjects(false);
        }
      }
    };

    fetchData();
    return () => {
      isMounted = false;
    };
  }, [user]);

  // 2. Navigation & Filtering States
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [selectedFileType, setSelectedFileType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>(''); // Controlled exclusively by Header search bar
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [activeNavTab, setActiveNavTab] = useState<'all' | 'progress'>('all');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // 3. Modals & Detail States
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isCreateSubjectModalOpen, setIsCreateSubjectModalOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);

  // Compute filtered documents
  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      // Filter by subject
      if (selectedSubjectId !== 'all' && doc.subjectId !== selectedSubjectId) {
        return false;
      }
      // Filter by file type
      if (selectedFileType !== 'all' && doc.fileType !== selectedFileType) {
        return false;
      }
      // Filter by search query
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

  // Upload handler
  const handleUploadSuccess = (newDoc: Document) => {
    setDocuments((prev) => [newDoc, ...prev]);
    setSubjects((prev) =>
      prev.map((s) =>
        s.id === newDoc.subjectId ? { ...s, totalDocuments: (s.totalDocuments ?? 0) + 1 } : s
      )
    );
    setProgress((prev) => ({
      ...prev,
      documentsReadCount: prev.documentsReadCount + 1,
    }));
  };

  // Create subject handler
  const handleCreateSubject = (newSubject: Subject) => {
    setSubjects((prev) => [...prev, newSubject]);
    setSelectedSubjectId(newSubject.id);
  };

  return (
    <div className="dms-app-layout">
      {/* 1. COLLAPSIBLE SIDEBAR */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        subjects={subjects}
        selectedSubjectId={selectedSubjectId}
        onSelectSubject={(id) => {
          setSelectedSubjectId(id);
          setActiveNavTab('all');
        }}
        activeNavTab={activeNavTab}
        onNavTabChange={(tab) => setActiveNavTab(tab)}
        onOpenCreateSubject={() => setIsCreateSubjectModalOpen(true)}
        onOpenUploadModal={() => setIsUploadModalOpen(true)}
      />

      {/* 2. MAIN WORKSPACE */}
      <div className="dms-workspace">
        {/* Sticky Header: Breadcrumb + Single Search + Auth Area */}
        <Header
          activeSubject={activeSubject}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        {/* Content Area */}
        <div className="dms-content-wrapper">
          <main className="dms-main-view">
            {/* Subject Banner */}
            <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
              <div>
                <h1 className="text-xl font-bold text-text-primary flex items-center gap-2">
                  <span>{activeSubject ? activeSubject.title : 'Tất cả tài liệu'}</span>
                  {activeSubject?.code && (
                    <span className="text-xs px-2 py-0.5 rounded-md bg-primary-subtle text-primary border border-primary-200 font-mono">
                      {activeSubject.code}
                    </span>
                  )}
                </h1>
                <p className="text-xs text-text-muted mt-0.5">
                  {activeSubject?.description || 'Quản lý bài giảng và không gian học tập AI thông minh.'}
                </p>
              </div>

              {selectedSubjectId !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedSubjectId('all')}
                  className="text-xs text-primary hover:underline font-medium cursor-pointer"
                >
                  Xem tất cả môn học
                </button>
              )}
            </div>

            {/* SECTION 1: Progress Overview (KPIs + Clean Solid Bar Chart) */}
            <section aria-label="Tiến độ học tập">
              <ProgressOverview progress={progress} />
            </section>

            {/* SECTION 2: Document Filters (No duplicate search bar) */}
            {subjects.length > 0 && (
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

            {/* SECTION 3: Documents Display (Grid or Table with Empty State) */}
            <section aria-label="Danh sách tài liệu" className="pb-8">
              <DocumentList
                documents={filteredDocuments}
                subjects={subjects}
                viewMode={viewMode}
                hasSubjects={subjects.length > 0}
                onOpenUpload={() => setIsUploadModalOpen(true)}
                onOpenCreateSubject={() => setIsCreateSubjectModalOpen(true)}
                onSelectDocument={(doc) => setSelectedDocument(doc)}
                onStartQuiz={(doc) => router.push(`/documents/${doc.id}`)}
                onOpenSummary={(doc) => router.push(`/documents/${doc.id}`)}
              />
            </section>
          </main>

          {/* 3. OPTIONAL RIGHT INSPECTOR PANE (When document is selected) */}
          {selectedDocument && (
            <aside className="dms-inspector animate-in fade-in slide-in-from-right duration-fast">
              <div className="flex items-center justify-between pb-3 border-b border-border-default">
                <h3 className="font-bold text-sm text-text-primary">Chi tiết tài liệu</h3>
                <button
                  type="button"
                  onClick={() => setSelectedDocument(null)}
                  className="btn-icon p-1 text-text-muted hover:text-text-primary cursor-pointer"
                  title="Đóng bảng chi tiết"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="py-4 space-y-4">
                <div className="p-3 bg-canvas rounded-xl border border-border-default">
                  <div className="flex items-center gap-2 mb-2">
                    <FileText size={20} className="text-primary shrink-0" />
                    <span className="font-semibold text-xs text-text-primary line-clamp-1">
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
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* 4. MODALS */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        subjects={subjects}
        initialSubjectId={selectedSubjectId}
        onUploadSuccess={handleUploadSuccess}
      />

      <CreateSubjectModal
        isOpen={isCreateSubjectModalOpen}
        onClose={() => setIsCreateSubjectModalOpen(false)}
        onCreateSubject={handleCreateSubject}
      />
    </div>
  );
}
