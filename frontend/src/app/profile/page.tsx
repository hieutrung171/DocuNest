'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  FileText,
  HelpCircle,
  CheckCircle2,
  Calendar,
  Settings,
  Check,
  AlertCircle,
  X,
  Upload,
  Trash2,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useAuth } from '@/context/AuthContext';
import { resolveMediaUrl, subjectsApi, usersApi } from '@/lib/api';
import type { Subject, UserStats } from '@/types';

const AVATAR_COLORS = [
  '#0D9488', // Teal
  '#2563EB', // Blue
  '#4F46E5', // Indigo
  '#7C3AED', // Violet
  '#059669', // Emerald
  '#D97706', // Amber
  '#E11D48', // Rose
  '#334155', // Slate
];

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5MB

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading, updateUserState } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  // Form states
  const [name, setName] = useState('');
  const [avatarColor, setAvatarColor] = useState('#0D9488');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Redirect unauthenticated users
  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace('/login');
    }
  }, [isAuthLoading, user, router]);

  // Populate form from real user data
  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setAvatarColor(user.avatar_color || '#0D9488');
    }
  }, [user]);

  // Fetch real subjects & stats from backend
  useEffect(() => {
    if (!user) return;
    let isMounted = true;

    subjectsApi
      .getAll()
      .then((data) => {
        if (isMounted) setSubjects(data);
      })
      .catch(() => {});

    usersApi
      .getStats()
      .then((data) => {
        if (isMounted) setStats(data);
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setIsLoadingStats(false);
      });

    return () => {
      isMounted = false;
    };
  }, [user]);

  // Auto dismiss toast
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so re-selecting the same file still fires onChange
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setToast({
        type: 'error',
        message: 'Chỉ hỗ trợ ảnh định dạng JPG, PNG, WEBP hoặc GIF.',
      });
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setToast({
        type: 'error',
        message: 'Dung lượng ảnh tối đa là 5MB.',
      });
      return;
    }

    try {
      setIsUploadingAvatar(true);
      const updatedUser = await usersApi.uploadAvatar(file);
      updateUserState(updatedUser);
      setToast({ type: 'success', message: 'Đã cập nhật ảnh đại diện.' });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể tải ảnh lên. Vui lòng thử lại.';
      setToast({ type: 'error', message: msg });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    try {
      setIsRemovingAvatar(true);
      const updatedUser = await usersApi.updateMe({ avatar_url: null });
      updateUserState(updatedUser);
      setToast({ type: 'success', message: 'Đã xóa ảnh đại diện.' });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể xóa ảnh đại diện.';
      setToast({ type: 'error', message: msg });
    } finally {
      setIsRemovingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setToast({ type: 'error', message: 'Họ và tên không được để trống.' });
      return;
    }

    try {
      setIsSaving(true);
      const updatedUser = await usersApi.updateMe({
        name: trimmedName,
        avatar_color: avatarColor,
      });
      updateUserState(updatedUser);
      setToast({ type: 'success', message: 'Đã cập nhật hồ sơ cá nhân.' });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ. Vui lòng thử lại.';
      setToast({ type: 'error', message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const formatJoinDate = (isoString?: string) => {
    if (!isoString) return '—';
    try {
      return new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }).format(new Date(isoString));
    } catch {
      return isoString;
    }
  };

  const hasChanges =
    user &&
    (name.trim() !== user.name || avatarColor !== (user.avatar_color || '#0D9488'));

  if (isAuthLoading || !user) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-[#0D9488] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const resolvedAvatar = resolveMediaUrl(user.avatar_url);

  return (
    <div className="dms-app-layout">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        subjects={subjects}
      />

      <div className="dms-workspace">
        <Header
          pageTitle="Hồ sơ cá nhân"
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        {/* Floating Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div
              className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border text-xs font-medium shadow-md bg-white ${
                toast.type === 'success'
                  ? 'border-emerald-200 text-emerald-700'
                  : 'border-red-200 text-red-600'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle size={15} className="shrink-0 text-red-500" />
              )}
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="ml-2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        )}

        <div className="dms-content-wrapper">
          <main className="dms-main-view">
            <div className="max-w-3xl mx-auto w-full py-2 space-y-6 pb-12 shrink-0">
              {/* Page Heading */}
              <div className="flex items-start justify-between gap-4 border-b border-neutral-200/80 pb-5">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-neutral-900">
                    Hồ sơ cá nhân
                  </h1>
                  <p className="text-xs text-neutral-500 mt-1">
                    Quản lý thông tin hiển thị và theo dõi tổng quan hoạt động học tập của bạn.
                  </p>
                </div>
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-200 bg-white text-xs font-medium text-neutral-700 hover:bg-neutral-50 hover:border-neutral-300 transition-colors shrink-0"
                >
                  <Settings size={14} />
                  <span>Cài đặt</span>
                </Link>
              </div>

              {/* Real Learning Statistics */}
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="bg-white border border-neutral-200 rounded-lg p-4">
                  <div className="flex items-center justify-between text-neutral-500 mb-2">
                    <span className="text-xs font-medium">Môn học đã tạo</span>
                    <BookOpen size={15} className="text-[#0D9488]" />
                  </div>
                  <div className="text-2xl font-semibold tracking-tight text-neutral-900">
                    {isLoadingStats ? '—' : stats?.total_subjects ?? 0}
                  </div>
                  <p className="text-[11px] text-neutral-400 mt-1">Học phần đang quản lý</p>
                </div>

                <div className="bg-white border border-neutral-200 rounded-lg p-4">
                  <div className="flex items-center justify-between text-neutral-500 mb-2">
                    <span className="text-xs font-medium">Tài liệu đã tải lên</span>
                    <FileText size={15} className="text-[#0D9488]" />
                  </div>
                  <div className="text-2xl font-semibold tracking-tight text-neutral-900">
                    {isLoadingStats ? '—' : stats?.total_documents ?? 0}
                  </div>
                  <p className="text-[11px] text-neutral-400 mt-1">PDF, slide và giáo trình</p>
                </div>

                <div className="bg-white border border-neutral-200 rounded-lg p-4">
                  <div className="flex items-center justify-between text-neutral-500 mb-2">
                    <span className="text-xs font-medium">Quiz & Flashcard</span>
                    <HelpCircle size={15} className="text-[#0D9488]" />
                  </div>
                  <div className="text-2xl font-semibold tracking-tight text-neutral-900">
                    {isLoadingStats
                      ? '—'
                      : (stats?.total_quizzes ?? 0) + (stats?.total_flashcards ?? 0)}
                  </div>
                  <p className="text-[11px] text-neutral-400 mt-1">Bộ câu hỏi ôn tập đã tạo</p>
                </div>
              </section>

              {/* Profile Form Card */}
              <form
                onSubmit={handleSaveProfile}
                className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200/80"
              >
                {/* Avatar Section */}
                <div className="p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                    <div
                      className="w-16 h-16 rounded-full text-white flex items-center justify-center text-2xl font-semibold shrink-0 overflow-hidden border border-black/5"
                      style={{ backgroundColor: avatarColor }}
                    >
                      {resolvedAvatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolvedAvatar}
                          alt={name || user.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (name.trim() || user.name).charAt(0).toUpperCase()
                      )}
                    </div>

                    <div className="space-y-2.5 flex-1">
                      <div>
                        <h2 className="text-sm font-semibold text-neutral-900">Ảnh đại diện</h2>
                        <p className="text-xs text-neutral-500">
                          Tải ảnh từ máy tính (JPG, PNG, WEBP, tối đa 5MB) hoặc chọn màu nền mặc định.
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={handleAvatarFileChange}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={isUploadingAvatar || isRemovingAvatar}
                          onClick={() => fileInputRef.current?.click()}
                          className="h-8 px-3 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 hover:border-neutral-300 text-xs font-medium text-neutral-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isUploadingAvatar ? (
                            <div className="w-3.5 h-3.5 border-2 border-neutral-400 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Upload size={13} />
                          )}
                          <span>{isUploadingAvatar ? 'Đang tải ảnh...' : 'Chọn ảnh từ máy'}</span>
                        </button>

                        {resolvedAvatar && (
                          <button
                            type="button"
                            disabled={isUploadingAvatar || isRemovingAvatar}
                            onClick={handleRemoveAvatar}
                            className="h-8 px-3 rounded-md border border-neutral-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-xs font-medium text-neutral-600 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 size={13} />
                            <span>{isRemovingAvatar ? 'Đang xóa...' : 'Xóa ảnh'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Avatar Background Color Picker */}
                  <div className="pt-1">
                    <label className="block text-xs font-medium text-neutral-700 mb-2">
                      Màu nền mặc định (khi chưa dùng ảnh)
                    </label>
                    <div className="flex items-center gap-2 flex-wrap">
                      {AVATAR_COLORS.map((color) => {
                        const isSelected = avatarColor.toLowerCase() === color.toLowerCase();
                        return (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setAvatarColor(color)}
                            title={color}
                            className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                              isSelected ? 'ring-2 ring-offset-2 ring-neutral-900 scale-105' : 'hover:scale-105'
                            }`}
                            style={{ backgroundColor: color }}
                          >
                            {isSelected && <Check size={12} className="text-white" strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Basic Information Section */}
                <div className="p-6 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                      Họ và tên hiển thị
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Nhập họ và tên của bạn"
                      maxLength={120}
                      className="h-10 w-full px-3 text-sm text-neutral-900 bg-white border border-neutral-200 rounded-md placeholder:text-neutral-400 focus:outline-none focus:border-[#0D9488] focus:ring-1 focus:ring-[#0D9488] transition-colors"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-medium text-neutral-700">
                        Địa chỉ Email
                      </label>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                        <CheckCircle2 size={11} />
                        Đã xác thực
                      </span>
                    </div>
                    <input
                      type="email"
                      value={user.email}
                      readOnly
                      disabled
                      className="h-10 w-full px-3 text-sm text-neutral-500 bg-neutral-50 border border-neutral-200 rounded-md cursor-not-allowed"
                    />
                  </div>

                  <div className="pt-1 flex items-center gap-2 text-xs text-neutral-500">
                    <Calendar size={14} className="text-neutral-400" />
                    <span>
                      Tham gia DocuNest từ{' '}
                      <strong className="font-medium text-neutral-700">
                        {formatJoinDate(user.created_at)}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="px-6 py-4 bg-neutral-50/60 flex items-center justify-between gap-3 rounded-b-lg">
                  <p className="text-[11px] text-neutral-500">
                    Thay đổi sẽ được áp dụng ngay trên toàn hệ thống.
                  </p>
                  <button
                    type="submit"
                    disabled={isSaving || !hasChanges}
                    className="h-9 px-4 rounded-md bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-medium transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isSaving && (
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    )}
                    <span>{isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                  </button>
                </div>
              </form>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
