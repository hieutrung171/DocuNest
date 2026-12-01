'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  BookOpen,
  UploadCloud,
  Layers,
  Clock,
  ArrowRight,
  Search,
  Filter
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { EmptyState } from '@/components/common/EmptyState';
import type { Subject, Summary } from '@/types';
import { aiApi, subjectsApi } from '@/lib/api';

export default function SummariesPage() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('all');

  // Real subjects & summaries from Backend
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    subjectsApi.getAll().then(setSubjects).catch(() => {});
  }, []);

  useEffect(() => {
    setIsLoading(true);
    aiApi
      .listSummaries(selectedSubjectId)
      .then(setSummaries)
      .catch(() => setSummaries([]))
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
          pageTitle="Tóm tắt"
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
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
                  Tổng hợp và lưu trữ các bản trích xuất ý chính, khái niệm cốt lõi do AI tạo từ tài liệu bài giảng.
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
                    <div className="h-4 bg-border-subtle rounded w-1/3"></div>
                    <div className="h-5 bg-border-default rounded w-3/4"></div>
                    <div className="h-16 bg-border-subtle/50 rounded-lg"></div>
                    <div className="h-3 bg-border-subtle rounded w-1/2"></div>
                  </div>
                ))}
              </div>
            )}

            {/* Empty State when no summaries exist */}
            {!isLoading && summaries.length === 0 && (
              <EmptyState
                icon={Sparkles}
                title="Chưa có bản tóm tắt nào"
                description="Các bản tóm tắt thông minh do AI sinh ra từ tài liệu bài giảng sẽ tự động xuất hiện tại đây sau khi bạn tải tài liệu lên."
                actionLabel="Về trang chủ để Upload tài liệu"
                actionIcon={UploadCloud}
                onAction={() => (window.location.href = '/')}
              />
            )}

            {/* Summaries Grid (when data is returned by API) */}
            {!isLoading && summaries.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                {summaries.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 bg-surface border border-border-default rounded-xl shadow-xs hover:border-primary-400 hover:shadow-md transition-all duration-fast flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-text-muted mb-2">
                        <span className="file-badge badge-code">AI Summary</span>
                        <span className="flex items-center gap-1 font-mono text-[11px]">
                          <Clock size={12} /> ~{item.estimatedReadingMinutes}p đọc
                        </span>
                      </div>

                      <h3 className="font-bold text-sm text-text-primary mb-2 line-clamp-2 group-hover:text-primary transition-colors">
                        {item.title}
                      </h3>

                      <p className="text-xs text-text-secondary line-clamp-3 leading-relaxed mb-4">
                        {item.shortOverview}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-border-subtle flex items-center justify-between">
                      <div className="flex flex-wrap gap-1">
                        {item.keywords.slice(0, 2).map((kw, idx) => (
                          <span key={idx} className="text-[10px] text-text-muted font-mono">
                            #{kw}
                          </span>
                        ))}
                      </div>

                      <Link
                        href={`/documents/${item.documentId}`}
                        className="text-xs font-semibold text-primary hover:text-primary-hover inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Xem chi tiết</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>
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
