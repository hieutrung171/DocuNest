'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  HelpCircle,
  FolderOpen,
  UploadCloud,
  CheckCircle2,
  Award,
  Filter,
  Play,
  RotateCcw
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { EmptyState } from '@/components/common/EmptyState';
import type { Subject, QuizQuestion } from '@/types';
import { aiApi, subjectsApi } from '@/lib/api';

export default function QuizzesPage() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('all');

  // Real subjects & quizzes from Backend
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [quizzes, setQuizzes] = useState<QuizQuestion[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    subjectsApi.getAll().then(setSubjects).catch(() => {});
  }, []);

  useEffect(() => {
    setIsLoading(true);
    aiApi
      .listQuizzes({ subjectId: selectedSubjectId })
      .then(setQuizzes)
      .catch(() => setQuizzes([]))
      .finally(() => setIsLoading(false));
  }, [selectedSubjectId]);

  return (
    <div className="dms-app-layout">
      {/* Sidebar */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        subjects={subjects}
      />

      {/* Main Workspace */}
      <div className="dms-workspace">
        <Header
          pageTitle="Ngân hàng Quiz"
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <div className="dms-content-wrapper">
          <main className="dms-main-view">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
              <div>
                <h1 className="text-xl font-bold text-text-primary flex items-center gap-2">
                  <HelpCircle size={20} className="text-secondary" />
                  <span>Ngân hàng câu hỏi Quiz</span>
                </h1>
                <p className="text-xs text-text-muted mt-0.5">
                  Luyện tập và kiểm tra kiến thức qua các bộ câu hỏi trắc nghiệm tự động sinh từ tài liệu học phần.
                </p>
              </div>

              {/* Subject Filter Dropdown */}
              <div className="flex items-center gap-2">
                <Filter size={15} className="text-text-muted shrink-0" />
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="form-input text-xs py-1.5 px-3 bg-canvas border-border-default cursor-pointer font-medium"
                >
                  <option value="all">Tất cả môn học ({subjects.length})</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code ? `[${sub.code}] ` : ''}{sub.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Skeleton Loading State */}
            {isLoading && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse pt-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-5 bg-surface border border-border-default rounded-xl space-y-3">
                    <div className="h-4 bg-border-subtle rounded w-1/4"></div>
                    <div className="h-5 bg-border-default rounded w-2/3"></div>
                    <div className="h-10 bg-border-subtle/50 rounded-lg"></div>
                    <div className="h-8 bg-border-default rounded-lg w-full"></div>
                  </div>
                ))}
              </div>
            )}

            {/* Empty State when no quizzes exist */}
            {!isLoading && quizzes.length === 0 && (
              <EmptyState
                icon={HelpCircle}
                title="Chưa có bộ câu hỏi trắc nghiệm nào"
                description="AI sẽ tự động bóc tách kiến thức trọng tâm từ các tài liệu bài giảng để tạo bộ đề trắc nghiệm chuẩn bám sát môn học."
                actionLabel="Tải tài liệu lên để tạo Quiz"
                actionIcon={UploadCloud}
                onAction={() => (window.location.href = '/')}
              />
            )}

            {/* Quizzes List (when data is returned by API) */}
            {!isLoading && quizzes.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                {quizzes.map((q) => (
                  <div
                    key={q.id}
                    className="p-5 bg-surface border border-border-default rounded-xl shadow-xs hover:border-primary-400 hover:shadow-md transition-all duration-fast flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-text-muted mb-2">
                        <span className="file-badge badge-code uppercase">
                          {q.difficulty}
                        </span>
                        {q.referencePage && (
                          <span className="font-mono text-[11px]">Trang {q.referencePage}</span>
                        )}
                      </div>

                      <h3 className="font-semibold text-sm text-text-primary mb-3 line-clamp-2">
                        {q.question}
                      </h3>

                      <div className="text-xs text-text-muted mb-4">
                        {q.options.length} lựa chọn đáp án (A, B, C, D)
                      </div>
                    </div>

                    <Link
                      href={q.documentId ? `/documents/${q.documentId}` : '/'}
                      className="btn btn-secondary w-full justify-center py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-primary hover:text-white hover:border-primary transition-colors"
                    >
                      <Play size={13} />
                      <span>Luyện tập ngay</span>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
