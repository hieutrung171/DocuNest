'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  Lock,
  Unlock,
  Shield,
  ShieldCheck,
  User as UserIcon,
  X,
  MoreHorizontal,
} from 'lucide-react';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { adminApi, resolveMediaUrl } from '@/lib/api';
import type { AdminUserItem, UserRole } from '@/types';

type PendingAction =
  | { type: 'status'; user: AdminUserItem; nextActive: boolean }
  | { type: 'role'; user: AdminUserItem; nextRole: UserRole };

const PASTEL_AVATAR_STYLES = [
  'bg-sky-100 text-sky-700 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25',
  'bg-indigo-100 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25',
  'bg-emerald-100 text-emerald-700 border-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25',
  'bg-amber-100 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25',
  'bg-violet-100 text-violet-700 border-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/25',
  'bg-rose-100 text-rose-700 border-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25',
] as const;

function getInitials(name: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'U';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getPastelAvatarClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return PASTEL_AVATAR_STYLES[hash % PASTEL_AVATAR_STYLES.length];
}

export default function AdminUsersPage() {
  const { user: currentAdmin } = useAuth();
  const { showToast } = useToast();
  const { lang, t } = useLanguage();

  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>('all');

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [openMenuUserId, setOpenMenuUserId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenuUserId) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuUserId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuUserId(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuUserId]);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await adminApi.listUsers({
        search: search.trim() || undefined,
        role: roleFilter,
        isActive: statusFilter,
      });
      setUsers(list);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsLoading(false);
    }
  }, [search, roleFilter, statusFilter, showToast, t]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchUsers();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [fetchUsers]);

  const handleConfirm = async () => {
    if (!pendingAction) return;
    try {
      setIsMutating(true);
      if (pendingAction.type === 'status') {
        const updated = await adminApi.updateUserStatus(
          pendingAction.user.id,
          pendingAction.nextActive
        );
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        showToast(t('admin.toastStatusUpdated'), 'success');
      } else {
        const updated = await adminApi.updateUserRole(
          pendingAction.user.id,
          pendingAction.nextRole
        );
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        showToast(t('admin.toastRoleUpdated'), 'success');
      }
      setPendingAction(null);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const confirmCopy = (() => {
    if (!pendingAction) return { title: '', desc: '', label: '', variant: 'primary' as const };
    const vars = {
      name: pendingAction.user.name,
      email: pendingAction.user.email,
    };
    if (pendingAction.type === 'status') {
      return pendingAction.nextActive
        ? {
            title: t('admin.confirmUnlockTitle'),
            desc: t('admin.confirmUnlockDesc', vars),
            label: t('admin.actionUnlock'),
            variant: 'primary' as const,
          }
        : {
            title: t('admin.confirmLockTitle'),
            desc: t('admin.confirmLockDesc', vars),
            label: t('admin.actionLockAccount'),
            variant: 'danger' as const,
          };
    }
    return pendingAction.nextRole === 'admin'
      ? {
          title: t('admin.confirmPromoteTitle'),
          desc: t('admin.confirmPromoteDesc', vars),
          label: t('admin.actionMakeAdmin'),
          variant: 'primary' as const,
        }
      : {
          title: t('admin.confirmDemoteTitle'),
          desc: t('admin.confirmDemoteDesc', vars),
          label: t('admin.actionMakeUser'),
          variant: 'danger' as const,
        };
  })();

  return (
    <div className="w-full max-w-none space-y-5 pb-12">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
          {t('admin.usersTitle')}
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          {t('admin.usersSubtitle')}
        </p>
      </div>

      {/* Filter Bar Card */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.searchPlaceholder')}
            className="h-9 w-full pl-9 pr-8 rounded-xl text-xs bg-slate-50/80 dark:bg-zinc-800/70 text-slate-900 dark:text-zinc-100 border border-slate-200/80 dark:border-white/[0.08] placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400 transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-zinc-500 dark:hover:text-zinc-200 cursor-pointer"
              aria-label={t('common.close')}
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            className="h-9 px-3 rounded-xl text-xs font-medium bg-slate-50/80 dark:bg-zinc-800/70 text-slate-700 dark:text-zinc-200 border border-slate-200/80 dark:border-white/[0.08] cursor-pointer focus:outline-none focus:border-sky-500 dark:focus:border-sky-400 transition-colors"
          >
            <option value="all">{t('admin.filterAllRoles')}</option>
            <option value="admin">{t('admin.roleAdmin')}</option>
            <option value="user">{t('admin.roleUser')}</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'active' | 'locked')
            }
            className="h-9 px-3 rounded-xl text-xs font-medium bg-slate-50/80 dark:bg-zinc-800/70 text-slate-700 dark:text-zinc-200 border border-slate-200/80 dark:border-white/[0.08] cursor-pointer focus:outline-none focus:border-sky-500 dark:focus:border-sky-400 transition-colors"
          >
            <option value="all">{t('admin.filterAllStatus')}</option>
            <option value="active">{t('admin.statusActive')}</option>
            <option value="locked">{t('admin.statusLocked')}</option>
          </select>
        </div>
      </div>

      {/* Users Table Card */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm overflow-visible">
        <div className="overflow-x-auto overflow-y-visible">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-white/[0.06] bg-slate-50/70 dark:bg-zinc-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                <th className="py-3 px-6">{t('admin.colUser')}</th>
                <th className="py-3 px-4">{t('admin.colRole')}</th>
                <th className="py-3 px-4">{t('admin.colStatus')}</th>
                <th className="py-3 px-4 hidden md:table-cell">{t('admin.colUsage')}</th>
                <th className="py-3 px-4 hidden sm:table-cell">{t('admin.colCreatedAt')}</th>
                <th className="py-3 px-6 text-right">{t('admin.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-xs">
              {isLoading ? (
                [1, 2, 3, 4].map((i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-zinc-800" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 w-36 bg-slate-100 dark:bg-zinc-800 rounded" />
                          <div className="h-3 w-28 bg-slate-100 dark:bg-zinc-800 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-5 w-16 bg-slate-100 dark:bg-zinc-800 rounded-md" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-5 w-20 bg-slate-100 dark:bg-zinc-800 rounded-full" />
                    </td>
                    <td className="py-3.5 px-4 hidden md:table-cell">
                      <div className="h-4 w-24 bg-slate-100 dark:bg-zinc-800 rounded" />
                    </td>
                    <td className="py-3.5 px-4 hidden sm:table-cell">
                      <div className="h-4 w-20 bg-slate-100 dark:bg-zinc-800 rounded" />
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <div className="h-7 w-28 bg-slate-100 dark:bg-zinc-800 rounded-lg ml-auto" />
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 px-6 text-center text-sm text-slate-500 dark:text-zinc-400"
                  >
                    {t('admin.emptyUsers')}
                  </td>
                </tr>
              ) : (
                users.map((item, idx) => {
                  const isSelf = item.id === currentAdmin?.id;
                  const isRootAdmin = Boolean(item.is_root_admin);
                  const isProtected = isSelf || isRootAdmin;
                  const isMenuOpen = openMenuUserId === item.id;
                  const openUpward = users.length > 2 && idx >= users.length - 2;
                  const avatarTone = getPastelAvatarClass(item.email || item.id);

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-full border flex items-center justify-center text-[11px] font-bold overflow-hidden shrink-0 ${avatarTone}`}
                          >
                            {item.avatar_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={resolveMediaUrl(item.avatar_url) || ''}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              getInitials(item.name)
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-1.5 flex-wrap">
                              <span className="truncate max-w-[200px]">{item.name}</span>
                              {isRootAdmin && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25 shrink-0">
                                  <ShieldCheck size={10} />
                                  <span>{t('admin.superAdminBadge')}</span>
                                </span>
                              )}
                              {isSelf && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25 shrink-0">
                                  {t('admin.youBadge')}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-zinc-400 truncate max-w-[240px]">
                              {item.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium border ${
                            item.role === 'admin'
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25'
                              : 'bg-slate-100 text-slate-700 border-slate-200/70 dark:bg-zinc-800 dark:text-zinc-300 dark:border-white/[0.08]'
                          }`}
                        >
                          {item.role === 'admin' ? (
                            <Shield size={11} />
                          ) : (
                            <UserIcon size={11} />
                          )}
                          <span>
                            {item.role === 'admin'
                              ? t('admin.roleAdmin')
                              : t('admin.roleUser')}
                          </span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            item.is_active
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25'
                              : 'bg-rose-50 text-rose-700 border-rose-200/60 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.is_active ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          <span>
                            {item.is_active
                              ? t('admin.statusActive')
                              : t('admin.statusLocked')}
                          </span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 hidden md:table-cell text-slate-500 dark:text-zinc-400 tabular-nums">
                        {t('admin.usageSummary', {
                          subjects: item.subject_count,
                          docs: item.document_count,
                        })}
                      </td>

                      <td className="py-3.5 px-4 hidden sm:table-cell text-slate-500 dark:text-zinc-400 tabular-nums">
                        {new Date(item.created_at).toLocaleDateString(
                          lang === 'en' ? 'en-US' : 'vi-VN'
                        )}
                      </td>

                      <td className="py-3.5 px-6 text-right">
                        <div
                          ref={isMenuOpen ? menuContainerRef : undefined}
                          className="relative inline-flex justify-end"
                        >
                          <button
                            type="button"
                            disabled={isProtected}
                            onClick={() =>
                              setOpenMenuUserId((prev) =>
                                prev === item.id ? null : item.id
                              )
                            }
                            title={
                              isProtected
                                ? t('admin.protectedAccountHint')
                                : t('admin.colActions')
                            }
                            aria-label={t('admin.colActions')}
                            aria-expanded={isMenuOpen}
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                          >
                            <MoreHorizontal size={16} />
                          </button>

                          {isMenuOpen && !isProtected && (
                            <div
                              className={`absolute right-0 ${
                                openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                              } w-48 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-white/[0.08] shadow-xl p-1.5 z-40 text-left`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuUserId(null);
                                  setPendingAction({
                                    type: 'role',
                                    user: item,
                                    nextRole:
                                      item.role === 'admin' ? 'user' : 'admin',
                                  });
                                }}
                                className="w-full px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 flex items-center gap-2 transition-colors cursor-pointer"
                              >
                                <Shield
                                  size={14}
                                  className="text-indigo-500 dark:text-indigo-400 shrink-0"
                                />
                                <span>
                                  {item.role === 'admin'
                                    ? t('admin.actionMakeUser')
                                    : t('admin.actionMakeAdmin')}
                                </span>
                              </button>

                              <div className="my-1 h-px bg-slate-100 dark:bg-white/[0.06]" />

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuUserId(null);
                                  setPendingAction({
                                    type: 'status',
                                    user: item,
                                    nextActive: !item.is_active,
                                  });
                                }}
                                className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                                  item.is_active
                                    ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10'
                                    : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10'
                                }`}
                              >
                                {item.is_active ? (
                                  <>
                                    <Lock size={14} className="shrink-0" />
                                    <span>{t('admin.actionLockAccount')}</span>
                                  </>
                                ) : (
                                  <>
                                    <Unlock size={14} className="shrink-0" />
                                    <span>{t('admin.actionUnlock')}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(pendingAction)}
        title={confirmCopy.title}
        description={confirmCopy.desc}
        confirmLabel={confirmCopy.label}
        variant={confirmCopy.variant}
        isLoading={isMutating}
        onConfirm={() => void handleConfirm()}
        onCancel={() => !isMutating && setPendingAction(null)}
      />
    </div>
  );
}
