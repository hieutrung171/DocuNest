'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Search,
  BookOpen,
  ChevronRight,
  User as UserIcon,
  Settings,
  LogOut,
  ChevronDown,
  Sun,
  Moon,
  X,
  Menu,
} from 'lucide-react';
import type { Subject } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { resolveMediaUrl } from '@/lib/api';

const ROUTE_TITLES: Record<string, string> = {
  '/summaries': 'Tóm tắt',
  '/quizzes': 'Ngân hàng Quiz',
  '/chat': 'Hỏi đáp',
  '/profile': 'Hồ sơ cá nhân',
  '/settings': 'Cài đặt',
};

interface HeaderProps {
  activeSubject?: Subject;
  pageTitle?: string;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenMobileMenu?: () => void;
  onOpenCommandPalette?: () => void;
  onBackToAllDocuments?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeSubject,
  pageTitle,
  searchQuery,
  onSearchChange,
  onOpenMobileMenu,
  onOpenCommandPalette,
  onBackToAllDocuments,
}) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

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

  // Activate Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (onOpenCommandPalette) {
          onOpenCommandPalette();
        } else {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onOpenCommandPalette]);

  return (
    <header className="dms-header">
      {/* 1. Left: Mobile Menu Button + Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-text-muted truncate min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="md:hidden inline-flex items-center justify-center p-1.5 rounded-lg border border-border-default bg-surface text-text-primary hover:bg-canvas cursor-pointer shrink-0 transition-colors"
            title="Mở menu điều hướng"
            aria-label="Mở menu điều hướng"
          >
            <Menu size={17} />
          </button>
        )}

        <BookOpen size={16} className="text-primary shrink-0 hidden sm:block" />
        {activeSubject ? (
          <>
            {onBackToAllDocuments ? (
              <button
                type="button"
                onClick={onBackToAllDocuments}
                className="font-medium text-text-muted hover:text-primary transition-colors cursor-pointer shrink-0"
              >
                Tất cả tài liệu
              </button>
            ) : (
              <Link
                href="/?tab=all"
                className="font-medium text-text-muted hover:text-primary transition-colors shrink-0"
              >
                Tất cả tài liệu
              </Link>
            )}
            <ChevronRight size={14} className="shrink-0 text-text-muted" />
            <span className="truncate font-semibold text-text-primary">
              {activeSubject.title}
            </span>
          </>
        ) : (
          <span className="truncate font-semibold text-text-primary">
            {pageTitle || ROUTE_TITLES[pathname] || 'Trang chủ'}
          </span>
        )}
      </div>

      {/* 2. Center: The SINGLE Omnisearch Bar */}
      <div className="dms-search-bar hidden sm:flex max-w-md w-full mx-4">
        <Search size={15} className="text-text-muted shrink-0" />
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm nhanh tài liệu, môn học, từ khóa..."
          className="dms-search-input text-xs"
          aria-label="Tìm kiếm tài liệu"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="p-0.5 rounded text-text-muted hover:text-text-primary cursor-pointer"
            title="Xóa từ khóa"
            aria-label="Xóa từ khóa tìm kiếm"
          >
            <X size={13} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (onOpenCommandPalette) {
                onOpenCommandPalette();
              } else {
                searchInputRef.current?.focus();
              }
            }}
            className="dms-kbd-shortcut cursor-pointer hover:border-primary"
            title="Mở bảng lệnh nhanh (Ctrl+K)"
          >
            ⌘K
          </button>
        )}
      </div>

      {/* 3. Right: Theme Toggle + Auth Area */}
      <div className="flex items-center gap-2 shrink-0">
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="sm:hidden btn-icon p-2 rounded-xl border border-border-default bg-surface text-text-secondary hover:text-text-primary cursor-pointer"
            title="Tìm kiếm nhanh"
            aria-label="Mở tìm kiếm nhanh"
          >
            <Search size={16} />
          </button>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
          aria-label={theme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
          className="btn-icon p-2 rounded-xl border border-border-default bg-surface hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} />}
        </button>

        {user ? (
          /* User Profile with Dropdown */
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

            {/* Dropdown Menu */}
            {isDropdownOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-48 bg-surface border border-border-default rounded-xl shadow-lg p-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-fast">
                <div className="px-3 py-2 border-b border-border-subtle mb-1">
                  <div className="font-bold text-text-primary truncate">{user.name}</div>
                  <div className="text-[11px] text-text-muted truncate">{user.email}</div>
                </div>

                <Link
                  href="/profile"
                  onClick={() => setIsDropdownOpen(false)}
                  className="w-full text-left px-3 py-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-canvas flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <UserIcon size={14} />
                  <span>Hồ sơ cá nhân</span>
                </Link>

                <Link
                  href="/settings"
                  onClick={() => setIsDropdownOpen(false)}
                  className="w-full text-left px-3 py-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-canvas flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Settings size={14} />
                  <span>Cài đặt</span>
                </Link>

                <div className="h-[1px] bg-border-subtle my-1"></div>

                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setIsDropdownOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-status-danger hover:bg-status-danger-bg flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <LogOut size={14} />
                  <span>Đăng xuất</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Not logged in -> Clean Login Button */
          <Link
            href="/login"
            className="btn btn-primary py-1.5 px-4 text-xs font-semibold cursor-pointer shadow-xs inline-flex items-center gap-1.5"
          >
            <UserIcon size={14} />
            <span>Đăng nhập</span>
          </Link>
        )}
      </div>
    </header>
  );
};
