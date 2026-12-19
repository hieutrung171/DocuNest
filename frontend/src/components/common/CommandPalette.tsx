'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bot,
  FileText,
  Folder,
  FolderPlus,
  ClipboardCheck,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  UploadCloud,
  User as UserIcon,
  CornerDownLeft,
} from 'lucide-react';
import type { Document, Subject } from '@/types';
import { useTheme } from '@/context/ThemeContext';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  documents: Document[];
  onSelectSubject?: (subjectId: string) => void;
  onOpenUpload?: () => void;
  onOpenCreateSubject?: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Tài liệu' | 'Môn học' | 'Hành động nhanh';
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  subjects,
  documents,
  onSelectSubject,
  onOpenUpload,
  onOpenCreateSubject,
}) => {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const subjectMap = useMemo(() => {
    return subjects.reduce<Record<string, Subject>>((acc, s) => {
      acc[s.id] = s;
      return acc;
    }, {});
  }, [subjects]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    const actions: PaletteItem[] = [
      ...(onOpenUpload
        ? [
            {
              id: 'act-upload',
              group: 'Hành động nhanh' as const,
              title: 'Tải lên tài liệu mới',
              subtitle: 'Upload PDF, DOCX, PPTX, TXT hoặc MD',
              icon: <UploadCloud size={15} className="text-cta" />,
              onSelect: () => {
                onClose();
                onOpenUpload();
              },
            },
          ]
        : []),
      ...(onOpenCreateSubject
        ? [
            {
              id: 'act-create-subject',
              group: 'Hành động nhanh' as const,
              title: 'Tạo môn học mới',
              subtitle: 'Thêm học phần mới vào thư viện',
              icon: <FolderPlus size={15} className="text-primary" />,
              onSelect: () => {
                onClose();
                onOpenCreateSubject();
              },
            },
          ]
        : []),
      {
        id: 'act-theme',
        group: 'Hành động nhanh',
        title: theme === 'dark' ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối',
        subtitle: 'Đổi giao diện hiển thị toàn ứng dụng',
        icon: theme === 'dark' ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} />,
        onSelect: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: 'act-chat',
        group: 'Hành động nhanh',
        title: 'Mở Hỏi đáp',
        subtitle: 'Tra cứu kiến thức trên toàn bộ tài liệu',
        icon: <Bot size={15} className="text-primary" />,
        onSelect: () => {
          onClose();
          router.push('/chat');
        },
      },
      {
        id: 'act-summaries',
        group: 'Hành động nhanh',
        title: 'Xem thư viện Tóm tắt',
        subtitle: 'Tổng hợp các bản tóm tắt AI đã tạo',
        icon: <Sparkles size={15} className="text-cta" />,
        onSelect: () => {
          onClose();
          router.push('/summaries');
        },
      },
      {
        id: 'act-mock-exam',
        group: 'Hành động nhanh',
        title: 'Thi thử tính giờ',
        subtitle: 'Tạo đề thi trắc nghiệm có đồng hồ đếm ngược',
        icon: <ClipboardCheck size={15} className="text-amber-500" />,
        onSelect: () => {
          onClose();
          router.push('/mock-exam');
        },
      },
      {
        id: 'act-profile',
        group: 'Hành động nhanh',
        title: 'Hồ sơ cá nhân',
        subtitle: 'Xem thống kê và ảnh đại diện',
        icon: <UserIcon size={15} className="text-text-secondary" />,
        onSelect: () => {
          onClose();
          router.push('/profile');
        },
      },
      {
        id: 'act-settings',
        group: 'Hành động nhanh',
        title: 'Cài đặt hệ thống & AI',
        subtitle: 'Tùy chỉnh ngôn ngữ tóm tắt và số câu Quiz mặc định',
        icon: <Settings size={15} className="text-text-secondary" />,
        onSelect: () => {
          onClose();
          router.push('/settings');
        },
      },
    ];

    const matchedDocs = documents
      .filter((doc) => {
        if (!q) return true;
        return (
          doc.title.toLowerCase().includes(q) ||
          doc.originalName.toLowerCase().includes(q)
        );
      })
      .slice(0, 6)
      .map<PaletteItem>((doc) => ({
        id: `doc-${doc.id}`,
        group: 'Tài liệu',
        title: doc.title,
        subtitle: `${subjectMap[doc.subjectId]?.title || 'Tài liệu'} • ${doc.fileType.toUpperCase()}`,
        icon: <FileText size={15} className="text-primary" />,
        onSelect: () => {
          onClose();
          router.push(`/documents/${doc.id}`);
        },
      }));

    const matchedSubjects = subjects
      .filter((sub) => {
        if (!q) return true;
        return (
          sub.title.toLowerCase().includes(q) ||
          (sub.code || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 5)
      .map<PaletteItem>((sub) => ({
        id: `sub-${sub.id}`,
        group: 'Môn học',
        title: sub.code ? `[${sub.code}] ${sub.title}` : sub.title,
        subtitle: `${sub.totalDocuments ?? 0} tài liệu`,
        icon: <Folder size={15} className="text-primary" />,
        onSelect: () => {
          onSelectSubject?.(sub.id);
          onClose();
        },
      }));

    const matchedActions = actions.filter((a) => {
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        (a.subtitle || '').toLowerCase().includes(q)
      );
    });

    list.push(...matchedDocs, ...matchedSubjects, ...matchedActions);
    return list;
  }, [
    query,
    documents,
    subjects,
    subjectMap,
    theme,
    toggleTheme,
    onClose,
    onOpenUpload,
    onOpenCreateSubject,
    onSelectSubject,
    router,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length > 0 ? (prev + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          items.length > 0 ? (prev - 1 + items.length) % items.length : 0,
        );
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, items, activeIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="dms-modal-backdrop items-start pt-16 sm:pt-24"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm nhanh và lệnh"
    >
      <div
        className="w-full max-w-xl bg-surface border border-border-default rounded-2xl shadow-floating overflow-hidden animate-in fade-in zoom-in-95 duration-fast"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border-default">
          <Search size={16} className="text-primary shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tài liệu, môn học hoặc gõ lệnh nhanh..."
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-canvas border border-border-default text-text-muted">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <div className="py-10 text-center text-xs text-text-muted">
              Không tìm thấy kết quả phù hợp cho &ldquo;{query}&rdquo;
            </div>
          ) : (
            items.map((item, idx) => {
              const isHighlighted = idx === activeIndex;
              const prevGroup = idx > 0 ? items[idx - 1].group : null;
              return (
                <React.Fragment key={item.id}>
                  {item.group !== prevGroup && (
                    <div className="px-2.5 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.onSelect}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'bg-primary-subtle text-text-primary'
                        : 'hover:bg-canvas text-text-secondary'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-canvas border border-border-subtle flex items-center justify-center shrink-0">
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-text-primary truncate">
                          {item.title}
                        </div>
                        {item.subtitle && (
                          <div className="text-[11px] text-text-muted truncate">
                            {item.subtitle}
                          </div>
                        )}
                      </div>
                    </div>

                    {isHighlighted && (
                      <CornerDownLeft size={13} className="text-primary shrink-0" />
                    )}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Footer Tips */}
        <div className="px-4 py-2 bg-canvas border-t border-border-subtle flex items-center justify-between text-[11px] text-text-muted">
          <span>Dùng ↑ ↓ để di chuyển, Enter để mở</span>
          <span className="font-mono">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
};
