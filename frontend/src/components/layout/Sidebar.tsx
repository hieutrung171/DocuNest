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
  MoreHorizontal,
  Bot,
  Clock,
  NotebookPen,
  Shield,
  X,
} from 'lucide-react';
import type { Subject } from '@/types';
import { DocuNestLogo } from '@/components/common/DocuNestLogo';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { documentsApi } from '@/lib/api';
import { getSubjectColor } from '@/lib/subjectColors';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  subjects: Subject[];
  selectedSubjectId?: string;
  onSelectSubject?: (subjectId: string) => void;
  activeNavTab?: 'home' | 'all' | 'progress';
  onNavTabChange?: (tab: 'home' | 'all' | 'progress') => void;
  onEditSubject?: (subject: Subject) => void;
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
  onEditSubject,
  onOpenCreateSubject,
  onOpenUploadModal,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useLanguage();
  const uploadClass = `h-10 rounded-xl bg-gradient-to-b from-slate-800 to-slate-950 hover:from-slate-700 hover:to-slate-900 text-white border border-slate-800/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_8px_rgba(15,23,42,0.14)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 text-[13px] font-semibold tracking-tight group cursor-pointer dark:from-white dark:to-slate-100 dark:hover:from-slate-50 dark:hover:to-slate-200 dark:text-slate-950 dark:border-white/80 dark:shadow-sm ${isCollapsed ? 'w-10 mx-auto px-0' : 'w-full px-3.5'}`;
  const uploadLabel = (
    <>
      <UploadCloud aria-hidden="true" className="w-4 h-4 stroke-[2] shrink-0 group-hover:-translate-y-0.5 transition-transform" />
      <span className={isCollapsed ? 'sr-only' : undefined}>{t('nav.uploadDocument')}</span>
    </>
  );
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
                className={uploadClass}
                title={t('nav.uploadDocumentTitle')}
              >
                {uploadLabel}
              </button>
            ) : (
              <Link
                href="/dashboard"
                onClick={onCloseMobile}
                className={uploadClass}
                title={t('nav.uploadDocumentTitle')}
              >
                {uploadLabel}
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
                    isHomeOverview ? 'text-sky-700 dark:text-sky-300' : 'text-slate-400 dark:text-zinc-400 group-hover:text-text-primary'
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
                    pathname === '/dashboard' ? 'text-sky-700 dark:text-sky-300' : 'text-slate-400 dark:text-zinc-400 group-hover:text-text-primary'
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
                    isHomeAll ? 'text-sky-700 dark:text-sky-300' : 'text-slate-400 dark:text-zinc-400 group-hover:text-text-primary'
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
                    isShared ? 'text-sky-700 dark:text-sky-300' : 'text-slate-400 dark:text-zinc-400 group-hover:text-text-primary'
                  }`}
                />
                {isCollapsed && pendingShareCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-sky-500 ring-2 ring-surface" />
                )}
              </span>
              {!isCollapsed && (
                <>
                  <span className="truncate flex-1">{t('nav.shared')}</span>
                  {pendingShareCount > 0 && (
                    <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25 shrink-0 leading-none">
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
                  isSummaries ? 'text-sky-700 dark:text-sky-300' : 'text-slate-400 dark:text-zinc-400 group-hover:text-text-primary'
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
                  isMockExam ? 'text-sky-700 dark:text-sky-300' : 'text-slate-400 dark:text-zinc-400 group-hover:text-text-primary'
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
                  isChat ? 'text-sky-700 dark:text-sky-300' : 'text-slate-400 dark:text-zinc-400 group-hover:text-text-primary'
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
                  isStudy ? 'text-sky-700 dark:text-sky-300' : 'text-slate-400 dark:text-zinc-400 group-hover:text-text-primary'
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
                  isNotes ? 'text-sky-700 dark:text-sky-300' : 'text-slate-400 dark:text-zinc-400 group-hover:text-text-primary'
                }`}
              />
              {!isCollapsed && <span className="truncate">{t('nav.notes')}</span>}
            </Link>
          </nav>

          {/* Dynamic Subjects Section */}
          <div className="pt-2 px-2">
            {!isCollapsed && (
              <div className="flex items-center justify-between px-2 py-1.5">
                <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">
                  {t('nav.subjectsHeader', { count: subjects.length })}
                </span>
                {(
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenCreateSubject) onOpenCreateSubject();
                      else router.push('/dashboard?createSubject=1');
                      onCloseMobile?.();
                    }}
                    className="grid place-items-center size-6 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-100 rounded-md hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
                    title={t('nav.createSubjectTitle')}
                  >
                    <Plus size={14} />
                  </button>
                )}
              </div>
            )}

            <div className="space-y-0.5 mt-1 max-h-[35vh] overflow-y-auto thin-scrollbar">
              {subjects.map((sub) => {
                const color = getSubjectColor(sub);
                const isSelected = selectedSubjectId === sub.id && activeNavTab === 'all' && pathname === '/dashboard';
                return (
                  <div key={sub.id} className="group relative">
                  <button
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
                    className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-left transition-all group cursor-pointer ${isCollapsed ? 'justify-center' : ''} ${
                      isSelected ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 font-semibold' : 'text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100'
                    }`}
                    title={`${sub.code ? `[${sub.code}] ` : ''}${sub.title}`}
                  >
                    <span
                      className="size-2 rounded-full shrink-0"
                      style={{ backgroundColor: color, boxShadow: `0 0 0 2px ${color}22` }}
                    ></span>
                    {!isCollapsed && (
                      <>
                        <span className="truncate text-[13.5px] flex-1">
                          {sub.title}
                        </span>
                        <span
                          className={`text-xs font-medium tabular-nums rounded-md bg-slate-100/80 dark:bg-zinc-800/80 text-slate-400 dark:text-zinc-500 px-1.5 py-0.5 min-w-[22px] text-center ${sub.totalDocuments ? '' : 'opacity-60'}`}
                        >
                          {sub.totalDocuments ?? 0}
                        </span>
                      </>
                    )}
                  </button>
                  {onEditSubject && !isCollapsed && (
                    <button type="button" title={t('dashboard.editSubjectTitle')} aria-label={t('common.edit') + ' ' + sub.title}
                      onClick={() => onEditSubject(sub)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md bg-slate-100 dark:bg-zinc-800 p-1.5 opacity-0 pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100 transition">
                      <MoreHorizontal size={14} />
                    </button>
                  )}
                  </div>
                );
              })}
            </div>


          </div>
        </div>

        {/* Subtle Admin Console Entry at Bottom of User Sidebar (for Admins only) */}
        {user?.role === 'admin' && (
          <div className="p-2.5 border-t border-slate-200/70 dark:border-white/[0.06] shrink-0">
            <Link
              href="/admin"
              onClick={onCloseMobile}
              title={t('admin.adminPanelLink')}
              className={`w-full h-9 rounded-xl bg-slate-100/80 hover:bg-slate-200/70 dark:bg-zinc-800/70 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-medium inline-flex items-center transition-colors ${
                isCollapsed ? 'justify-center px-0' : 'justify-center gap-2 px-3'
              }`}
            >
              <Shield size={14} className="text-indigo-500 dark:text-indigo-400 shrink-0" />
              {!isCollapsed && <span className="truncate">{t('admin.adminPanelLink')}</span>}
            </Link>
          </div>
        )}
      </aside>
    </>
  );
};
