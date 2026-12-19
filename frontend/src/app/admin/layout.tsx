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
        className={`dms-sidebar ${isCollapsed ? 'collapsed' : ''} ${
          isMobileOpen ? 'open' : ''
        } select-none transition-all duration-normal flex flex-col justify-between shrink-0`}
      >
        <div>
          {/* Brand Header */}
          <div className="dms-sidebar-header">
            {!isCollapsed && (
              <Link
                href="/admin"
                onClick={() => setIsMobileOpen(false)}
                className="flex items-center gap-2 overflow-hidden"
              >
                <DocuNestLogo variant="full" size="sm" />
                <span className="text-[10px] font-mono font-semibold tracking-wider px-1.5 py-0.5 rounded bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shrink-0">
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
                  className="md:hidden inline-flex items-center justify-center p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface cursor-pointer"
                >
                  <X size={18} />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsCollapsed(!isCollapsed)}
                title={isCollapsed ? t('common.expandSidebar') : t('common.collapseSidebar')}
                className="hidden md:inline-flex items-center justify-center p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface cursor-pointer transition-colors"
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
                  className={`nav-item w-full text-left cursor-pointer ${isActive ? 'active' : ''}`}
                >
                  <Icon size={17} className="shrink-0" />
                  {!isCollapsed && <span className="truncate">{label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Minimal Admin Footer */}
        {!isCollapsed && user && (
          <div className="p-3 border-t border-border-subtle">
            <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg bg-canvas/70 border border-border-subtle">
              <div className="w-7 h-7 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center shrink-0">
                <Shield size={14} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-text-primary truncate">
                  {user.name}
                </div>
                <div className="text-[11px] text-text-muted truncate">
                  {user.email}
                </div>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Main Admin Workspace */}
      <div className="dms-workspace">
        {/* Dedicated Minimal Admin Header (Breadcrumb + VI/EN + Theme + Admin Menu) */}
        <header className="dms-header">
          <div className="flex items-center gap-2.5 text-xs text-text-muted min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              aria-label={t('common.openNavMenu')}
              className="md:hidden inline-flex items-center justify-center p-1.5 rounded-lg border border-border-default bg-surface text-text-primary hover:bg-canvas cursor-pointer shrink-0"
            >
              <Menu size={17} />
            </button>

            <Shield size={15} className="text-text-secondary shrink-0 hidden sm:block" />
            <Link
              href="/admin"
              className="font-medium text-text-muted hover:text-text-primary transition-colors hidden sm:inline"
            >
              {t('nav.admin')}
            </Link>
            {activeNav.href !== '/admin' && (
              <>
                <span className="text-border-strong hidden sm:inline">/</span>
                <span className="font-semibold text-text-primary truncate">
                  {t(activeNav.labelKey)}
                </span>
              </>
            )}
            {activeNav.href === '/admin' && (
              <span className="font-semibold text-text-primary truncate sm:hidden">
                {t('admin.navOverview')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageToggle />

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? t('common.switchToLight') : t('common.switchToDark')}
              aria-label={theme === 'dark' ? t('common.switchToLight') : t('common.switchToDark')}
              className="btn-icon p-2 rounded-xl border border-border-default bg-surface hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun size={16} className="text-amber-400" />
              ) : (
                <Moon size={16} />
              )}
            </button>

            {user && (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-canvas transition-colors cursor-pointer select-none"
                >
                  <div className="w-7 h-7 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center text-xs font-semibold shrink-0">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-xs font-medium text-text-primary hidden md:inline truncate max-w-[110px]">
                    {user.name}
                  </span>
                  <ChevronDown size={14} className="text-text-muted" />
                </button>

                {isDropdownOpen && (
                  <div className="absolute right-0 top-full mt-1.5 w-48 bg-surface border border-border-default rounded-xl shadow-lg p-1.5 z-50 text-xs">
                    <div className="px-3 py-2 border-b border-border-subtle mb-1">
                      <div className="font-semibold text-text-primary truncate">
                        {user.name}
                      </div>
                      <div className="text-[11px] text-text-muted truncate">
                        {user.email}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsDropdownOpen(false);
                        logout();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-status-danger hover:bg-status-danger-bg flex items-center gap-2 cursor-pointer transition-colors"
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
        <div className="dms-content-wrapper">
          <main className="dms-main-view">{children}</main>
        </div>
      </div>
    </div>
  );
}
