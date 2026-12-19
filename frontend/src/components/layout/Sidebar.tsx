'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  UploadCloud,
  Folder,
  Users,
  Plus,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ClipboardCheck,
  Shield,
  Bot,
  Clock,
  NotebookPen,
  X,
} from 'lucide-react';
import type { Subject } from '@/types';
import { DocuNestLogo } from '@/components/common/DocuNestLogo';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { documentsApi } from '@/lib/api';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  subjects: Subject[];
  selectedSubjectId?: string;
  onSelectSubject?: (subjectId: string) => void;
  activeNavTab?: 'home' | 'all' | 'progress';
  onNavTabChange?: (tab: 'home' | 'all' | 'progress') => void;
  onOpenCreateSubject?: () => void;
  onOpenUploadModal?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  subjects,
  selectedSubjectId = 'all',
  onSelectSubject,
  activeNavTab = 'home',
  onNavTabChange,
  onOpenCreateSubject,
  onOpenUploadModal,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [pendingShareCount, setPendingShareCount] = useState(0);

  useEffect(() => {
    if (!user || user.role !== 'user') {
      setPendingShareCount(0);
      return;
    }
    let active = true;
    const fetchPendingCount = () => {
      documentsApi
        .listSharedWithMe('pending')
        .then((list) => {
          if (active) setPendingShareCount(list.length);
        })
        .catch(() => {});
    };

    fetchPendingCount();
    const handleUpdated = () => fetchPendingCount();
    window.addEventListener('docunest:shares-updated', handleUpdated);
    return () => {
      active = false;
      window.removeEventListener('docunest:shares-updated', handleUpdated);
    };
  }, [user, pathname]);

  const isHomeOverview = pathname === '/dashboard' && activeNavTab === 'home' && selectedSubjectId === 'all';
  const isHomeAll = pathname === '/dashboard' && activeNavTab === 'all' && selectedSubjectId === 'all';
  const isShared = pathname === '/shared';
  const isSummaries = pathname === '/summaries';
  const isMockExam = pathname === '/mock-exam';
  const isChat = pathname === '/chat';
  const isStudy = pathname === '/study';
  const isNotes = pathname === '/notes';

  return (
    <>
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-[190] md:hidden animate-in fade-in duration-fast"
          aria-hidden="true"
        />
      )}

      <aside
        className={`dms-sidebar ${isCollapsed ? 'collapsed' : ''} ${
          isMobileOpen ? 'open' : ''
        } select-none transition-all duration-normal flex flex-col justify-between shrink-0`}
      >
        {/* Top Section */}
        <div>
          {/* Header with App Logo & Collapse Toggle */}
          <div className="dms-sidebar-header">
            {!isCollapsed && (
              <Link
                href="/dashboard"
                onClick={() => {
                  if (pathname === '/dashboard') {
                    onSelectSubject?.('all');
                    onNavTabChange?.('home');
                  }
                  onCloseMobile?.();
                }}
                className="flex items-center overflow-hidden"
              >
                <DocuNestLogo variant="full" size="md" />
              </Link>
            )}

            <div className={`flex items-center gap-1 ${isCollapsed ? 'mx-auto' : 'ml-auto'}`}>
              {onCloseMobile && isMobileOpen && (
                <button
                  type="button"
                  onClick={onCloseMobile}
                  title={t('common.closeMenu')}
                  aria-label={t('common.closeMenu')}
                  className="md:hidden inline-flex items-center justify-center p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface cursor-pointer transition-colors"
                >
                  <X size={18} />
                </button>
              )}

              <button
                type="button"
                onClick={onToggleCollapse}
                title={isCollapsed ? t('common.expandSidebar') : t('common.collapseSidebar')}
                className="hidden md:inline-flex items-center justify-center p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface cursor-pointer transition-colors"
              >
                {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
              </button>
            </div>
          </div>

          {/* Restrained Minimalist Upload Button */}
          <div className="p-3 pb-2">
            {onOpenUploadModal ? (
              <button
                type="button"
                onClick={() => {
                  onOpenUploadModal();
                  onCloseMobile?.();
                }}
                className={`w-full rounded-md bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 font-medium transition-colors inline-flex items-center justify-center gap-2 cursor-pointer ${
                  isCollapsed ? 'h-9 px-2' : 'h-9 px-3 text-xs'
                }`}
                title={t('nav.uploadDocumentTitle')}
              >
                <UploadCloud size={15} />
                {!isCollapsed && <span>{t('nav.uploadDocument')}</span>}
              </button>
            ) : (
              <Link
                href="/dashboard"
                onClick={onCloseMobile}
                className={`w-full rounded-md bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 font-medium transition-colors inline-flex items-center justify-center gap-2 cursor-pointer ${
                  isCollapsed ? 'h-9 px-2' : 'h-9 px-3 text-xs'
                }`}
                title={t('nav.uploadDocumentTitle')}
              >
                <UploadCloud size={15} />
                {!isCollapsed && <span>{t('nav.uploadDocument')}</span>}
              </Link>
            )}
          </div>

          {/* Navigation Menu — Monochrome Neutral Icons, Muted Teal Active */}
          <nav className="p-2 space-y-0.5">
            {/* 1. Trang chủ */}
            {pathname === '/dashboard' && onNavTabChange ? (
              <button
                type="button"
                onClick={() => {
                  onSelectSubject?.('all');
                  onNavTabChange('home');
                  onCloseMobile?.();
                }}
                className={`nav-item group w-full text-left cursor-pointer ${isHomeOverview ? 'active' : ''}`}
                title={t('nav.home')}
              >
                <Home
                  size={16}
                  className={`shrink-0 transition-colors ${
                    isHomeOverview ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 group-hover:text-text-primary'
                  }`}
                />
                {!isCollapsed && <span className="truncate">{t('nav.home')}</span>}
              </button>
            ) : (
              <Link
                href="/dashboard"
                onClick={onCloseMobile}
                className={`nav-item group w-full text-left cursor-pointer ${pathname === '/dashboard' ? 'active' : ''}`}
                title={t('nav.home')}
              >
                <Home
                  size={16}
                  className={`shrink-0 transition-colors ${
                    pathname === '/dashboard' ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 group-hover:text-text-primary'
                  }`}
                />
                {!isCollapsed && <span className="truncate">{t('nav.home')}</span>}
              </Link>
            )}

            {/* 2. Tất cả tài liệu */}
            {pathname === '/dashboard' && onNavTabChange ? (
              <button
                type="button"
                onClick={() => {
                  onNavTabChange('all');
                  onSelectSubject?.('all');
                  onCloseMobile?.();
                }}
                className={`nav-item group w-full text-left cursor-pointer ${isHomeAll ? 'active' : ''}`}
                title={t('nav.allDocuments')}
              >
                <Folder
                  size={16}
                  className={`shrink-0 transition-colors ${
                    isHomeAll ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 group-hover:text-text-primary'
                  }`}
                />
                {!isCollapsed && <span className="truncate">{t('nav.allDocuments')}</span>}
              </button>
            ) : (
              <Link
                href="/dashboard?tab=all"
                onClick={onCloseMobile}
                className="nav-item group w-full text-left cursor-pointer"
                title={t('nav.allDocuments')}
              >
                <Folder size={16} className="shrink-0 text-zinc-400 group-hover:text-text-primary transition-colors" />
                {!isCollapsed && <span className="truncate">{t('nav.allDocuments')}</span>}
              </Link>
            )}

            <Link
              href="/shared"
              onClick={onCloseMobile}
              className={`nav-item group w-full text-left cursor-pointer relative ${isShared ? 'active' : ''}`}
              title={t('nav.sharedTooltip')}
            >
              <span className="relative shrink-0">
                <Users
                  size={16}
                  className={`transition-colors ${
                    isShared ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 group-hover:text-text-primary'
                  }`}
                />
                {isCollapsed && pendingShareCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-teal-500 ring-2 ring-surface" />
                )}
              </span>
              {!isCollapsed && (
                <>
                  <span className="truncate flex-1">{t('nav.shared')}</span>
                  {pendingShareCount > 0 && (
                    <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/25 shrink-0 leading-none">
                      {pendingShareCount}
                    </span>
                  )}
                </>
              )}
            </Link>

            <Link
              href="/summaries"
              onClick={onCloseMobile}
              className={`nav-item group w-full text-left cursor-pointer ${isSummaries ? 'active' : ''}`}
              title={t('nav.summariesTooltip')}
            >
              <Sparkles
                size={16}
                className={`shrink-0 transition-colors ${
                  isSummaries ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 group-hover:text-text-primary'
                }`}
              />
              {!isCollapsed && <span className="truncate">{t('nav.summaries')}</span>}
            </Link>

            <Link
              href="/mock-exam"
              onClick={onCloseMobile}
              className={`nav-item group w-full text-left cursor-pointer ${isMockExam ? 'active' : ''}`}
              title={t('nav.mockExamTooltip')}
            >
              <ClipboardCheck
                size={16}
                className={`shrink-0 transition-colors ${
                  isMockExam ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 group-hover:text-text-primary'
                }`}
              />
              {!isCollapsed && <span className="truncate">{t('nav.mockExam')}</span>}
            </Link>

            <Link
              href="/chat"
              onClick={onCloseMobile}
              className={`nav-item group w-full text-left cursor-pointer ${isChat ? 'active' : ''}`}
              title={t('nav.chatTooltip')}
            >
              <Bot
                size={16}
                className={`shrink-0 transition-colors ${
                  isChat ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 group-hover:text-text-primary'
                }`}
              />
              {!isCollapsed && <span className="truncate">{t('nav.chat')}</span>}
            </Link>

            <Link
              href="/study"
              onClick={onCloseMobile}
              className={`nav-item group w-full text-left cursor-pointer ${isStudy ? 'active' : ''}`}
              title={t('nav.studyTooltip')}
            >
              <Clock
                size={16}
                className={`shrink-0 transition-colors ${
                  isStudy ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 group-hover:text-text-primary'
                }`}
              />
              {!isCollapsed && <span className="truncate">{t('nav.study')}</span>}
            </Link>

            <Link
              href="/notes"
              onClick={onCloseMobile}
              className={`nav-item group w-full text-left cursor-pointer ${isNotes ? 'active' : ''}`}
              title={t('nav.notesTooltip')}
            >
              <NotebookPen
                size={16}
                className={`shrink-0 transition-colors ${
                  isNotes ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 group-hover:text-text-primary'
                }`}
              />
              {!isCollapsed && <span className="truncate">{t('nav.notes')}</span>}
            </Link>
          </nav>

          {/* Dynamic Subjects Section */}
          <div className="pt-2 px-2">
            {!isCollapsed && (
              <div className="flex items-center justify-between px-2 py-1.5">
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
                  {t('nav.subjectsHeader', { count: subjects.length })}
                </span>
                {onOpenCreateSubject && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenCreateSubject();
                      onCloseMobile?.();
                    }}
                    className="text-text-muted hover:text-text-primary p-1 rounded-md hover:bg-surface-hover cursor-pointer transition-colors"
                    title={t('nav.createSubjectTitle')}
                  >
                    <Plus size={14} />
                  </button>
                )}
              </div>
            )}

            <div className="space-y-0.5 mt-1 max-h-[35vh] overflow-y-auto">
              {subjects.map((sub) => {
                const isSelected = selectedSubjectId === sub.id && activeNavTab === 'all' && pathname === '/dashboard';
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      if (pathname === '/dashboard' && onSelectSubject && onNavTabChange) {
                        onSelectSubject(sub.id);
                        onNavTabChange('all');
                      } else {
                        router.push(`/dashboard?subject=${encodeURIComponent(sub.id)}`);
                      }
                      onCloseMobile?.();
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
                      <>
                        <span className="truncate text-xs font-medium flex-1">
                          {sub.code ? `${sub.code} - ` : ''}{sub.title}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full shrink-0 ${
                            isSelected
                              ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-semibold'
                              : 'bg-canvas text-text-muted border border-border-subtle'
                          }`}
                        >
                          {sub.totalDocuments ?? 0}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            {!isCollapsed && onOpenCreateSubject && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenCreateSubject();
                    onCloseMobile?.();
                  }}
                  className="w-full py-2 px-3 rounded-lg border border-dashed border-border-default dark:border-zinc-700/80 hover:border-primary-400 dark:hover:border-zinc-600 hover:bg-primary-subtle/50 dark:hover:bg-zinc-800/50 text-xs text-text-secondary dark:text-zinc-400 hover:text-primary dark:hover:text-zinc-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-medium"
                >
                  <Plus size={14} />
                  <span>Tạo môn học mới</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
