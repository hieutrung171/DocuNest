'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  GraduationCap,
  UploadCloud,
  Folder,
  Plus,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Sparkles,
  HelpCircle,
  Bot
} from 'lucide-react';
import type { Subject } from '@/types';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  subjects: Subject[];
  selectedSubjectId?: string;
  onSelectSubject?: (subjectId: string) => void;
  activeNavTab?: 'all' | 'progress';
  onNavTabChange?: (tab: 'all' | 'progress') => void;
  onOpenCreateSubject?: () => void;
  onOpenUploadModal?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  subjects,
  selectedSubjectId = 'all',
  onSelectSubject,
  activeNavTab = 'all',
  onNavTabChange,
  onOpenCreateSubject,
  onOpenUploadModal,
}) => {
  const pathname = usePathname();

  const isHomeAll = pathname === '/' && activeNavTab === 'all' && selectedSubjectId === 'all';
  const isHomeProgress = pathname === '/' && activeNavTab === 'progress';
  const isSummaries = pathname === '/summaries';
  const isQuizzes = pathname === '/quizzes';
  const isChat = pathname === '/chat';

  return (
    <aside className={`dms-sidebar ${isCollapsed ? 'collapsed' : ''} select-none transition-all duration-normal flex flex-col justify-between shrink-0`}>
      {/* Top Section */}
      <div>
        {/* Header with App Logo & Collapse Toggle */}
        <div className="dms-sidebar-header">
          {!isCollapsed && (
            <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-white shadow-xs font-bold shrink-0">
                <GraduationCap size={20} />
              </div>
              <div className="truncate">
                <span className="font-bold text-sm text-text-primary tracking-tight block">DocuNest</span>
                <span className="text-[10px] font-semibold text-primary uppercase tracking-wider block">AI Workspace</span>
              </div>
            </Link>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            title={isCollapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
            className="btn-icon p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface mx-auto cursor-pointer"
          >
            {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        {/* The ONLY Prominent Upload Button */}
        <div className="p-3 pb-2">
          {onOpenUploadModal ? (
            <button
              type="button"
              onClick={onOpenUploadModal}
              className={`btn btn-cta w-full shadow-sm cursor-pointer justify-center ${
                isCollapsed ? 'p-2' : 'py-2 px-3 text-xs font-semibold'
              }`}
              title="Tải lên tài liệu mới"
            >
              <UploadCloud size={16} />
              {!isCollapsed && <span>+ Upload tài liệu</span>}
            </button>
          ) : (
            <Link
              href="/"
              className={`btn btn-cta w-full shadow-sm cursor-pointer justify-center ${
                isCollapsed ? 'p-2' : 'py-2 px-3 text-xs font-semibold'
              }`}
              title="Tải lên tài liệu mới"
            >
              <UploadCloud size={16} />
              {!isCollapsed && <span>+ Upload tài liệu</span>}
            </Link>
          )}
        </div>

        {/* Navigation Menu */}
        <nav className="p-2 space-y-1">
          {/* 1. Tất cả tài liệu */}
          {pathname === '/' && onNavTabChange ? (
            <button
              type="button"
              onClick={() => {
                onNavTabChange('all');
                onSelectSubject?.('all');
              }}
              className={`nav-item w-full text-left cursor-pointer ${isHomeAll ? 'active' : ''}`}
              title="Tất cả tài liệu"
            >
              <Folder size={17} className="shrink-0" />
              {!isCollapsed && <span className="truncate">Tất cả tài liệu</span>}
            </button>
          ) : (
            <Link
              href="/"
              className={`nav-item w-full text-left cursor-pointer ${pathname === '/' ? 'active' : ''}`}
              title="Tất cả tài liệu"
            >
              <Folder size={17} className="shrink-0" />
              {!isCollapsed && <span className="truncate">Tất cả tài liệu</span>}
            </Link>
          )}

          {/* 2. Tiến độ học tập */}
          {pathname === '/' && onNavTabChange ? (
            <button
              type="button"
              onClick={() => onNavTabChange('progress')}
              className={`nav-item w-full text-left cursor-pointer ${isHomeProgress ? 'active' : ''}`}
              title="Tiến độ học tập"
            >
              <TrendingUp size={17} className="shrink-0 text-primary" />
              {!isCollapsed && <span className="truncate">Tiến độ học tập</span>}
            </button>
          ) : (
            <Link
              href="/"
              className="nav-item w-full text-left cursor-pointer"
              title="Tiến độ học tập"
            >
              <TrendingUp size={17} className="shrink-0 text-primary" />
              {!isCollapsed && <span className="truncate">Tiến độ học tập</span>}
            </Link>
          )}

          {/* =========================================================================
              3 MỤC TÍNH NĂNG AI MỚI: Tóm tắt, Ngân hàng Quiz, Hỏi đáp
             ========================================================================= */}

          {/* 3. Tóm tắt (/summaries) */}
          <Link
            href="/summaries"
            className={`nav-item w-full text-left cursor-pointer ${isSummaries ? 'active' : ''}`}
            title="Tóm tắt tài liệu AI"
          >
            <Sparkles size={17} className="shrink-0 text-cta" />
            {!isCollapsed && <span className="truncate">Tóm tắt</span>}
          </Link>

          {/* 4. Ngân hàng Quiz (/quizzes) */}
          <Link
            href="/quizzes"
            className={`nav-item w-full text-left cursor-pointer ${isQuizzes ? 'active' : ''}`}
            title="Ngân hàng Quiz ôn tập"
          >
            <HelpCircle size={17} className="shrink-0 text-secondary" />
            {!isCollapsed && <span className="truncate">Ngân hàng Quiz</span>}
          </Link>

          {/* 5. Hỏi đáp RAG (/chat) */}
          <Link
            href="/chat"
            className={`nav-item w-full text-left cursor-pointer ${isChat ? 'active' : ''}`}
            title="Hỏi đáp AI với tài liệu"
          >
            <Bot size={17} className="shrink-0 text-primary" />
            {!isCollapsed && <span className="truncate">Hỏi đáp</span>}
          </Link>
        </nav>

        {/* Dynamic Subjects Section */}
        <div className="pt-2 px-2">
          {!isCollapsed && (
            <div className="flex items-center justify-between px-2 py-1.5">
              <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
                Môn học ({subjects.length})
              </span>
              {onOpenCreateSubject && (
                <button
                  type="button"
                  onClick={onOpenCreateSubject}
                  className="text-primary hover:text-primary-hover p-1 rounded-md hover:bg-surface cursor-pointer"
                  title="Tạo môn học mới"
                >
                  <Plus size={14} />
                </button>
              )}
            </div>
          )}

          {/* Subject items */}
          <div className="space-y-0.5 mt-1 max-h-[35vh] overflow-y-auto">
            {subjects.map((sub) => {
              const isSelected = selectedSubjectId === sub.id && activeNavTab === 'all' && pathname === '/';
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    if (onSelectSubject && onNavTabChange) {
                      onSelectSubject(sub.id);
                      onNavTabChange('all');
                    }
                  }}
                  className={`nav-item w-full text-left cursor-pointer ${
                    isSelected ? 'active' : ''
                  }`}
                  title={`${sub.code ? `[${sub.code}] ` : ''}${sub.title}`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: sub.colorHex || '#0D9488' }}
                  ></span>
                  {!isCollapsed && (
                    <span className="truncate text-xs font-medium">
                      {sub.code ? `${sub.code} - ` : ''}{sub.title}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {!isCollapsed && onOpenCreateSubject && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenCreateSubject}
                className="w-full py-2 px-3 rounded-lg border border-dashed border-border-default hover:border-primary-400 hover:bg-primary-subtle/50 text-xs text-text-secondary hover:text-primary flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-medium"
              >
                <Plus size={14} />
                <span>+ Tạo môn học mới</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
