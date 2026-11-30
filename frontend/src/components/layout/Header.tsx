import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  Search,
  BookOpen,
  ChevronRight,
  User as UserIcon,
  Settings,
  LogOut,
  ChevronDown
} from 'lucide-react';
import type { Subject } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { resolveMediaUrl } from '@/lib/api';

interface HeaderProps {
  activeSubject?: Subject;
  pageTitle?: string;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeSubject,
  pageTitle,
  searchQuery,
  onSearchChange,
}) => {
  const { user, logout } = useAuth();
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

  return (
    <header className="dms-header">
      {/* 1. Left: Breadcrumb */}
      <div className="flex items-center gap-1.5 text-xs text-text-muted truncate min-w-0">
        <BookOpen size={16} className="text-primary shrink-0" />
        <Link href="/" className="font-semibold text-text-primary hover:text-primary transition-colors">
          Trang chủ
        </Link>
        <ChevronRight size={14} className="shrink-0 text-text-muted" />
        <span className="truncate font-medium text-text-secondary">
          {pageTitle ? pageTitle : activeSubject ? activeSubject.title : 'Tất cả tài liệu'}
        </span>
      </div>

      {/* 2. Center: The SINGLE Omnisearch Bar */}
      <div className="dms-search-bar hidden sm:flex max-w-md w-full mx-4">
        <Search size={15} className="text-text-muted shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm nhanh tài liệu, môn học, từ khóa..."
          className="dms-search-input text-xs"
        />
        <span className="dms-kbd-shortcut">⌘K</span>
      </div>

      {/* 3. Right: Auth Area */}
      <div className="flex items-center gap-3 shrink-0">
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
