'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Search, Lock, Unlock, Shield, User as UserIcon, X } from 'lucide-react';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { adminApi, resolveMediaUrl } from '@/lib/api';
import type { AdminUserItem, UserRole } from '@/types';

type PendingAction =
  | { type: 'status'; user: AdminUserItem; nextActive: boolean }
  | { type: 'role'; user: AdminUserItem; nextRole: UserRole };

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
    if (pendingAction.type === 'status') {
      return pendingAction.nextActive
        ? {
            title: t('admin.confirmUnlockTitle'),
            desc: t('admin.confirmUnlockDesc', { email: pendingAction.user.email }),
            label: t('admin.actionUnlock'),
            variant: 'primary' as const,
          }
        : {
            title: t('admin.confirmLockTitle'),
            desc: t('admin.confirmLockDesc', { email: pendingAction.user.email }),
            label: t('admin.actionLock'),
            variant: 'danger' as const,
          };
    }
    return pendingAction.nextRole === 'admin'
      ? {
          title: t('admin.confirmPromoteTitle'),
          desc: t('admin.confirmPromoteDesc', { email: pendingAction.user.email }),
          label: t('admin.actionMakeAdmin'),
          variant: 'primary' as const,
        }
      : {
          title: t('admin.confirmDemoteTitle'),
          desc: t('admin.confirmDemoteDesc', { email: pendingAction.user.email }),
          label: t('admin.actionMakeUser'),
          variant: 'danger' as const,
        };
  })();

  return (
    <div className="max-w-5xl mx-auto w-full space-y-6 pb-12">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-text-primary">
          {t('admin.usersTitle')}
        </h1>
        <p className="text-xs text-text-muted mt-1">{t('admin.usersSubtitle')}</p>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.searchPlaceholder')}
            className="h-9 w-full pl-9 pr-8 rounded-lg text-xs bg-surface text-text-primary border border-border-default placeholder:text-text-muted focus:outline-none focus:border-text-secondary transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            className="h-9 px-3 rounded-lg text-xs bg-surface text-text-primary border border-border-default cursor-pointer focus:outline-none focus:border-text-secondary"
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
            className="h-9 px-3 rounded-lg text-xs bg-surface text-text-primary border border-border-default cursor-pointer focus:outline-none focus:border-text-secondary"
          >
            <option value="all">{t('admin.filterAllStatus')}</option>
            <option value="active">{t('admin.statusActive')}</option>
            <option value="locked">{t('admin.statusLocked')}</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-surface border border-border-default rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border-subtle bg-canvas/50 text-[11px] font-medium uppercase tracking-wider text-text-muted">
                <th className="py-2.5 px-4">{t('admin.colUser')}</th>
                <th className="py-2.5 px-4">{t('admin.colRole')}</th>
                <th className="py-2.5 px-4">{t('admin.colStatus')}</th>
                <th className="py-2.5 px-4 hidden md:table-cell">{t('admin.colUsage')}</th>
                <th className="py-2.5 px-4 hidden sm:table-cell">{t('admin.colCreatedAt')}</th>
                <th className="py-2.5 px-4 text-right">{t('admin.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-xs">
              {isLoading ? (
                [1, 2, 3, 4].map((i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-3.5 px-4"><div className="h-4 w-44 bg-border-subtle rounded" /></td>
                    <td className="py-3.5 px-4"><div className="h-4 w-14 bg-border-subtle rounded" /></td>
                    <td className="py-3.5 px-4"><div className="h-4 w-16 bg-border-subtle rounded" /></td>
                    <td className="py-3.5 px-4 hidden md:table-cell"><div className="h-4 w-24 bg-border-subtle rounded" /></td>
                    <td className="py-3.5 px-4 hidden sm:table-cell"><div className="h-4 w-20 bg-border-subtle rounded" /></td>
                    <td className="py-3.5 px-4 text-right"><div className="h-6 w-28 bg-border-subtle rounded ml-auto" /></td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center text-text-muted">
                    {t('admin.emptyUsers')}
                  </td>
                </tr>
              ) : (
                users.map((item) => {
                  const isSelf = item.id === currentAdmin?.id;
                  return (
                    <tr key={item.id} className="hover:bg-canvas/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-7 h-7 rounded-full text-white flex items-center justify-center text-[11px] font-semibold overflow-hidden shrink-0"
                            style={{ backgroundColor: item.avatar_color || '#52525b' }}
                          >
                            {item.avatar_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={resolveMediaUrl(item.avatar_url) || ''}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              item.name.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-text-primary flex items-center gap-1.5">
                              <span className="truncate max-w-[180px]">{item.name}</span>
                              {isSelf && (
                                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-canvas border border-border-default text-text-muted">
                                  {t('admin.youBadge')}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-text-muted truncate max-w-[220px]">
                              {item.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                            item.role === 'admin'
                              ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                              : 'bg-canvas text-text-secondary border-border-default'
                          }`}
                        >
                          {item.role === 'admin' ? <Shield size={11} /> : <UserIcon size={11} />}
                          <span>
                            {item.role === 'admin' ? t('admin.roleAdmin') : t('admin.roleUser')}
                          </span>
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1.5 text-text-secondary">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.is_active ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          <span>
                            {item.is_active ? t('admin.statusActive') : t('admin.statusLocked')}
                          </span>
                        </span>
                      </td>

                      <td className="py-3 px-4 hidden md:table-cell text-text-muted tabular-nums">
                        {t('admin.usageSummary', {
                          subjects: item.subject_count,
                          docs: item.document_count,
                        })}
                      </td>

                      <td className="py-3 px-4 hidden sm:table-cell text-text-muted tabular-nums">
                        {new Date(item.created_at).toLocaleDateString(
                          lang === 'en' ? 'en-US' : 'vi-VN'
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              setPendingAction({
                                type: 'role',
                                user: item,
                                nextRole: item.role === 'admin' ? 'user' : 'admin',
                              })
                            }
                            className="h-7 px-2.5 rounded-md text-[11px] font-medium border border-border-default bg-surface hover:bg-canvas text-text-secondary hover:text-text-primary transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            {item.role === 'admin'
                              ? t('admin.actionMakeUser')
                              : t('admin.actionMakeAdmin')}
                          </button>

                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              setPendingAction({
                                type: 'status',
                                user: item,
                                nextActive: !item.is_active,
                              })
                            }
                            className={`h-7 px-2.5 rounded-md text-[11px] font-medium border inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                              item.is_active
                                ? 'border-border-default bg-surface hover:border-rose-500/40 hover:text-rose-600 text-text-secondary'
                                : 'border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {item.is_active ? (
                              <>
                                <Lock size={11} />
                                <span>{t('admin.actionLock')}</span>
                              </>
                            ) : (
                              <>
                                <Unlock size={11} />
                                <span>{t('admin.actionUnlock')}</span>
                              </>
                            )}
                          </button>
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
