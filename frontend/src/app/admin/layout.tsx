'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  FileText,
  Sliders,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Shield,
  ArrowLeft,
} from 'lucide-react';
import { DocuNestLogo } from '@/components/common/DocuNestLogo';
import { LanguageToggle } from '@/components/common/LanguageToggle';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';

const ADMIN_NAV_ITEMS = [
  { href: '/admin', labelKey: 'admin.navOverview', icon: LayoutDashboard, exact: true },
  { href: '/admin/users', labelKey: 'admin.navUsers', icon: Users, exact: false },
  { href: '/admin/documents', labelKey: 'admin.navDocuments', icon: FileText, exact: false },
  { href: '/admin/settings', labelKey: 'admin.navSettings', icon: Sliders, exact: false },
] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeNav =
    ADMIN_NAV_ITEMS.find((item) =>
      item.exact ? pathname === item.href : pathname.startsWith(item.href)
    ) || ADMIN_NAV_ITEMS[0];

  return (
    <div className="dms-app-layout">
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[190] md:hidden"
          aria-hidden="true"
        />
      )}

      {/* Dedicated Admin Sidebar (Zero student items) */}
      <aside
        className={`dms-sidebar !bg-white dark:!bg-zinc-900 !border-r !border-slate-200/70 dark:!border-white/[0.06] ${
          isCollapsed ? 'collapsed' : ''
        } ${
          isMobileOpen ? 'open' : ''
        } select-none transition-all duration-normal flex flex-col justify-between shrink-0`}
      >
        <div>
          {/* Brand Header */}
          <div className="dms-sidebar-header !border-b !border-slate-200/70 dark:!border-white/[0.06]">
            {!isCollapsed && (
              <Link
                href="/admin"
                onClick={() => setIsMobileOpen(false)}
                className="flex items-center gap-2 overflow-hidden"
              >
                <DocuNestLogo variant="full" size="sm" />
                <span className="bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300 text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 tracking-wide">
                  {t('admin.consoleBadge')}
                </span>
              </Link>
            )}

            <div className={`flex items-center gap-1 ${isCollapsed ? 'mx-auto' : 'ml-auto'}`}>
              {isMobileOpen && (
                <button
                  type="button"
                  onClick={() => setIsMobileOpen(false)}
                  aria-label={t('common.closeMenu')}
                  className="md:hidden inline-flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X size={18} />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsCollapsed(!isCollapsed)}
                title={isCollapsed ? t('common.expandSidebar') : t('common.collapseSidebar')}
                className="hidden md:inline-flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
              >
                {isCollapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
              </button>
            </div>
          </div>

          {/* Admin Navigation Links */}
          <nav className="p-2.5 pt-3 space-y-1">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              const label = t(item.labelKey);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileOpen(false)}
                  title={label}
                  className={`nav-item group w-full text-left cursor-pointer ${
                    isActive ? 'active' : ''
                  }`}
                >
                  <Icon
                    size={17}
                    className={`shrink-0 transition-colors ${
                      isActive
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-slate-400 dark:text-zinc-400 group-hover:text-slate-700 dark:group-hover:text-zinc-200'
                    }`}
                  />
                  {!isCollapsed && <span className="truncate">{label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Admin Footer + Back to Study Space Switcher */}
        <div className="p-3 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2.5 shrink-0">
          <Link
            href="/dashboard"
            onClick={() => setIsMobileOpen(false)}
            title={t('admin.backToStudySpace')}
            className={`w-full h-9 rounded-xl bg-slate-100/80 hover:bg-slate-200/70 dark:bg-zinc-800/70 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-medium inline-flex items-center transition-colors ${
              isCollapsed ? 'justify-center px-0' : 'justify-center gap-2 px-3'
            }`}
          >
            <ArrowLeft size={14} className="shrink-0" />
            {!isCollapsed && <span className="truncate">{t('admin.backToStudySpace')}</span>}
          </Link>

          {!isCollapsed && user && (
            <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-slate-50/90 dark:bg-zinc-800/60 border border-slate-200/70 dark:border-white/[0.06]">
              <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300 flex items-center justify-center shrink-0">
                <Shield size={15} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                  {user.name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                  {user.email}
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Admin Workspace */}
      <div className="dms-workspace bg-[#F4F7FB] dark:bg-zinc-950">
        {/* Dedicated Minimal Admin Header (3-Level Breadcrumb + VI/EN + Theme + Admin Menu) */}
        <header className="dms-header !border-b !border-slate-200/70 dark:!border-white/[0.06]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              aria-label={t('common.openNavMenu')}
              className="md:hidden inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <Menu size={17} />
            </button>

            <div className="min-w-0">
              {/* Top 3-Part Breadcrumb: DocuNest › Quản trị hệ thống › Tổng quan */}
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400 dark:text-zinc-500 leading-none truncate">
                <Link
                  href="/admin"
                  className="hover:text-slate-700 dark:hover:text-zinc-300 transition-colors shrink-0"
                >
                  DocuNest
                </Link>
                <ChevronRight size={11} className="shrink-0 opacity-70" />
                <Link
                  href="/admin"
                  className="hover:text-slate-700 dark:hover:text-zinc-300 transition-colors shrink-0 hidden sm:inline"
                >
                  {t('nav.admin')}
                </Link>
                <ChevronRight size={11} className="shrink-0 opacity-70 hidden sm:inline" />
                <span className="truncate text-slate-600 dark:text-zinc-300">
                  {t(activeNav.labelKey)}
                </span>
              </div>

              {/* Active Admin Section Title */}
              <div className="mt-1 flex items-center gap-1.5 min-w-0">
                <Shield size={14} className="text-sky-600 dark:text-sky-400 shrink-0 hidden sm:block" />
                <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-zinc-100 truncate">
                  {t(activeNav.labelKey)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageToggle />

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? t('common.switchToLight') : t('common.switchToDark')}
              aria-label={theme === 'dark' ? t('common.switchToLight') : t('common.switchToDark')}
              className="btn-icon p-2 rounded-lg border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun size={15} className="text-amber-400" />
              ) : (
                <Moon size={15} />
              )}
            </button>

            {user && (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-100/80 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer select-none"
                >
                  <div className="w-8 h-8 rounded-full bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300 border border-sky-200/70 dark:border-sky-500/30 flex items-center justify-center text-xs font-bold shrink-0">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-xs font-semibold text-slate-800 dark:text-zinc-100 hidden md:inline truncate max-w-[120px]">
                    {user.name}
                  </span>
                  <ChevronDown size={14} className="text-slate-400 dark:text-zinc-500" />
                </button>

                {isDropdownOpen && (
                  <div className="absolute right-0 top-full mt-1.5 w-52 bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-white/[0.08] rounded-xl shadow-lg p-1.5 z-50 text-xs">
                    <div className="px-3 py-2 border-b border-slate-100 dark:border-white/[0.06] mb-1">
                      <div className="font-semibold text-slate-900 dark:text-zinc-100 truncate">
                        {user.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                        {user.email}
                      </div>
                    </div>

                    <Link
                      href="/dashboard"
                      onClick={() => setIsDropdownOpen(false)}
                      className="w-full text-left px-3 py-2 rounded-lg text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <ArrowLeft size={14} />
                      <span>{t('admin.backToStudySpace')}</span>
                    </Link>

                    <div className="my-1 h-px bg-slate-100 dark:bg-white/[0.06]" />

                    <button
                      type="button"
                      onClick={() => {
                        setIsDropdownOpen(false);
                        logout();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <LogOut size={14} />
                      <span>{t('nav.logout')}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Page Body */}
        <div className="dms-content-wrapper bg-[#F4F7FB] dark:bg-zinc-950">
          <main className="dms-main-view bg-[#F4F7FB] dark:bg-zinc-950">{children}</main>
        </div>
      </div>
    </div>
  );
}
