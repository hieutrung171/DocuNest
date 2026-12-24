'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  ChevronRight,
  User as UserIcon,
  Settings,
  LogOut,
  ChevronDown,
  Sun,
  Moon,
  Menu,
  Shield,
} from 'lucide-react';
import type { Subject } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { LanguageToggle } from '@/components/common/LanguageToggle';
import { resolveMediaUrl } from '@/lib/api';

const ROUTE_TITLE_KEYS: Record<string, string> = {
  '/dashboard': 'nav.home',
  '/shared': 'nav.shared',
  '/summaries': 'nav.summaries',
  '/mock-exam': 'nav.mockExam',
  '/chat': 'nav.chat',
  '/study': 'nav.study',
  '/notes': 'nav.notes',
  '/profile': 'nav.profile',
  '/settings': 'nav.settings',
  '/admin': 'nav.admin',
};

interface HeaderProps {
  activeSubject?: Subject;
  pageTitle?: string;
  onOpenMobileMenu?: () => void;
  onBackToAllDocuments?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeSubject,
  pageTitle,
  onOpenMobileMenu,
  onBackToAllDocuments,
}) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const pathname = usePathname();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const resolvedTitle =
    pageTitle ||
    (ROUTE_TITLE_KEYS[pathname] ? t(ROUTE_TITLE_KEYS[pathname]) : t('nav.home'));

  return (
    <header className="dms-header flex items-center justify-between gap-4 border-b border-slate-200/70 dark:border-white/[0.06]">
      {/* Left: Mobile Menu Button + Subtle Breadcrumb + Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="md:hidden inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200/80 dark:border-white/[0.08] bg-surface text-text-primary hover:bg-canvas cursor-pointer shrink-0 transition-colors"
            title={t('common.openNavMenu')}
            aria-label={t('common.openNavMenu')}
          >
            <Menu size={17} />
          </button>
        )}

        <div className="min-w-0">
          {/* Subtle Top Breadcrumb */}
          <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400 dark:text-zinc-500 leading-none truncate">
            <Link
              href="/dashboard"
              className="hover:text-slate-700 dark:hover:text-zinc-300 transition-colors shrink-0"
            >
              DocuNest
            </Link>
            <ChevronRight size={11} className="shrink-0 opacity-70" />
            {activeSubject ? (
              <>
                {onBackToAllDocuments ? (
                  <button
                    type="button"
                    onClick={onBackToAllDocuments}
                    className="hover:text-slate-700 dark:hover:text-zinc-300 transition-colors cursor-pointer shrink-0"
                  >
                    {t('nav.allDocuments')}
                  </button>
                ) : (
                  <Link
                    href="/dashboard?tab=all"
                    className="hover:text-slate-700 dark:hover:text-zinc-300 transition-colors shrink-0"
                  >
                    {t('nav.allDocuments')}
                  </Link>
                )}
                <ChevronRight size={11} className="shrink-0 opacity-70" />
                <span className="truncate text-slate-600 dark:text-zinc-300">
                  {activeSubject.title}
                </span>
              </>
            ) : (
              <span className="truncate text-slate-600 dark:text-zinc-300">
                {resolvedTitle}
              </span>
            )}
          </div>

          {/* Crisp Current View Title */}
          <div className="mt-1 flex items-center gap-1.5 min-w-0">
            <BookOpen size={14} className="text-sky-600 dark:text-sky-400 shrink-0 hidden sm:block" />
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-zinc-100 truncate">
              {activeSubject ? activeSubject.title : resolvedTitle}
            </span>
          </div>
        </div>
      </div>

      {/* Right: Language Toggle + Theme Toggle + Account Menu */}
      <div className="flex items-center gap-2 shrink-0">
        <LanguageToggle />

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? t('common.switchToLight') : t('common.switchToDark')}
          aria-label={theme === 'dark' ? t('common.switchToLight') : t('common.switchToDark')}
          className="btn-icon p-2 rounded-lg border border-border-default dark:border-white/[0.08] bg-surface dark:bg-zinc-900/80 hover:bg-surface-hover dark:hover:border-white/[0.14] text-zinc-400 hover:text-text-primary transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        {user ? (
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-canvas transition-colors cursor-pointer select-none"
            >
              <div
                className="w-8 h-8 rounded-full text-white flex items-center justify-center text-xs font-bold shadow-xs overflow-hidden shrink-0"
                style={{ backgroundColor: user.avatar_color || '#0D9488' }}
              >
                {user.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={resolveMediaUrl(user.avatar_url) || ''}
                    alt={user.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  user.name.charAt(0).toUpperCase()
                )}
              </div>
              <span className="text-xs font-semibold text-text-primary hidden md:inline truncate max-w-[120px]">
                {user.name}
              </span>
              <ChevronDown size={14} className="text-text-muted" />
            </button>

            {isDropdownOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-48 bg-surface border border-border-default rounded-xl shadow-lg p-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-fast">
                <div className="px-3 py-2 border-b border-border-subtle mb-1">
                  <div className="font-bold text-text-primary truncate">{user.name}</div>
                  {user.username && (
                    <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                      @{user.username}
                    </div>
                  )}
                  <div className="text-[11px] text-text-muted truncate">{user.email}</div>
                </div>

                <Link
                  href="/profile"
                  onClick={() => setIsDropdownOpen(false)}
                  className="w-full text-left px-3 py-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-canvas flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <UserIcon size={14} />
                  <span>{t('nav.profile')}</span>
                </Link>

                <Link
                  href="/settings"
                  onClick={() => setIsDropdownOpen(false)}
                  className="w-full text-left px-3 py-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-canvas flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Settings size={14} />
                  <span>{t('nav.settings')}</span>
                </Link>

                {user.role === 'admin' && (
                  <Link
                    href="/admin"
                    onClick={() => setIsDropdownOpen(false)}
                    className="w-full text-left px-3 py-2 rounded-lg text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50/80 dark:hover:bg-indigo-500/15 font-medium flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Shield size={14} className="shrink-0" />
                    <span>{t('admin.adminPanelLink')}</span>
                  </Link>
                )}

                <div className="h-[1px] bg-border-subtle my-1" />

                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setIsDropdownOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-status-danger hover:bg-status-danger-bg flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <LogOut size={14} />
                  <span>{t('nav.logout')}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <Link
            href="/login"
            className="h-8 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 transition-colors"
          >
            <UserIcon size={14} />
            <span>{t('nav.login')}</span>
          </Link>
        )}
      </div>
    </header>
  );
};
