'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Shield, User as UserIcon } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/context/ToastContext';
import { adminApi } from '@/lib/api';
import type { AdminStats, AdminUserItem } from '@/types';

export default function AdminOverviewPage() {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentUsers, setRecentUsers] = useState<AdminUserItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    Promise.all([adminApi.getStats(), adminApi.listUsers()])
      .then(([statsData, usersData]) => {
        if (!active) return;
        setStats(statsData);
        setRecentUsers(usersData.slice(0, 6));
      })
      .catch((err: unknown) => {
        if (active) {
          showToast(
            err instanceof Error ? err.message : t('common.errorGeneric'),
            'error'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [showToast, t]);

  return (
    <div className="max-w-5xl mx-auto w-full space-y-7 pb-12">
      {/* Heading */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-text-primary">
          {t('admin.navOverview')}
        </h1>
        <p className="text-xs text-text-muted mt-1">
          {t('admin.overviewSubtitle')}
        </p>
      </div>

      {/* Horizontal Minimalist Stats Strip */}
      <section
        aria-label="System stats"
        className="grid grid-cols-2 sm:grid-cols-4 border-y border-border-subtle divide-y sm:divide-y-0 sm:divide-x divide-border-subtle py-3"
      >
        <div className="px-4 py-2 first:pl-1">
          <div className="text-[11px] font-medium text-text-muted">
            {t('admin.statTotalUsers')}
          </div>
          <div className="text-2xl font-semibold tracking-tight text-text-primary tabular-nums mt-0.5">
            {stats ? stats.total_users : '—'}
          </div>
        </div>

        <div className="px-4 py-2">
          <div className="text-[11px] font-medium text-text-muted">
            {t('admin.statActiveUsers')}
          </div>
          <div className="text-2xl font-semibold tracking-tight text-text-primary tabular-nums mt-0.5">
            {stats ? stats.active_users : '—'}
          </div>
        </div>

        <div className="px-4 py-2">
          <div className="text-[11px] font-medium text-text-muted">
            {t('admin.statSubjects')}
          </div>
          <div className="text-2xl font-semibold tracking-tight text-text-primary tabular-nums mt-0.5">
            {stats ? stats.total_subjects : '—'}
          </div>
        </div>

        <div className="px-4 py-2">
          <div className="text-[11px] font-medium text-text-muted">
            {t('admin.statDocuments')}
          </div>
          <div className="text-2xl font-semibold tracking-tight text-text-primary tabular-nums mt-0.5">
            {stats ? stats.total_documents : '—'}
          </div>
        </div>
      </section>

      {/* Recent Users Preview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            {t('admin.recentUsersTitle')}
          </h2>
          <Link
            href="/admin/users"
            className="text-xs font-medium text-text-secondary hover:text-text-primary inline-flex items-center gap-1 transition-colors"
          >
            <span>{t('admin.manageAllUsers')}</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="bg-surface border border-border-default rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-subtle bg-canvas/50 text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  <th className="py-2.5 px-4">{t('admin.colUser')}</th>
                  <th className="py-2.5 px-4">{t('admin.colRole')}</th>
                  <th className="py-2.5 px-4">{t('admin.colStatus')}</th>
                  <th className="py-2.5 px-4 hidden sm:table-cell">{t('admin.colUsage')}</th>
                  <th className="py-2.5 px-4 text-right">{t('admin.colCreatedAt')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-xs">
                {isLoading ? (
                  [1, 2, 3].map((idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="py-3.5 px-4"><div className="h-4 w-40 bg-border-subtle rounded" /></td>
                      <td className="py-3.5 px-4"><div className="h-4 w-14 bg-border-subtle rounded" /></td>
                      <td className="py-3.5 px-4"><div className="h-4 w-16 bg-border-subtle rounded" /></td>
                      <td className="py-3.5 px-4 hidden sm:table-cell"><div className="h-4 w-24 bg-border-subtle rounded" /></td>
                      <td className="py-3.5 px-4 text-right"><div className="h-4 w-20 bg-border-subtle rounded ml-auto" /></td>
                    </tr>
                  ))
                ) : recentUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 px-4 text-center text-text-muted">
                      {t('admin.emptyUsers')}
                    </td>
                  </tr>
                ) : (
                  recentUsers.map((item) => (
                    <tr key={item.id} className="hover:bg-canvas/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-medium text-text-primary">{item.name}</div>
                        <div className="text-[11px] text-text-muted">{item.email}</div>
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
                          <span>{item.role === 'admin' ? t('admin.roleAdmin') : t('admin.roleUser')}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1.5 text-text-secondary">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.is_active ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          <span>{item.is_active ? t('admin.statusActive') : t('admin.statusLocked')}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 hidden sm:table-cell text-text-muted tabular-nums">
                        {t('admin.usageSummary', {
                          subjects: item.subject_count,
                          docs: item.document_count,
                        })}
                      </td>
                      <td className="py-3 px-4 text-right text-text-muted tabular-nums">
                        {new Date(item.created_at).toLocaleDateString(
                          lang === 'en' ? 'en-US' : 'vi-VN'
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
