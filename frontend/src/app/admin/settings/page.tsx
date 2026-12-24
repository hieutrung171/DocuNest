'use client';

import React, { useState, useEffect } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';

interface SystemSettings {
  maxFileSizeMb: number;
  dailyAiQuota: number;
  allowRegistration: boolean;
  autoOcr: boolean;
}

const STORAGE_KEY = 'docunest_admin_system_settings';

const DEFAULT_SETTINGS: SystemSettings = {
  maxFileSizeMb: 50,
  dailyAiQuota: 100,
  allowRegistration: true,
  autoOcr: true,
};

export default function AdminSettingsPage() {
  const { showToast } = useToast();
  const { t } = useLanguage();

  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SystemSettings>;
        setSettings({
          maxFileSizeMb:
            typeof parsed.maxFileSizeMb === 'number' && parsed.maxFileSizeMb >= 1
              ? parsed.maxFileSizeMb
              : DEFAULT_SETTINGS.maxFileSizeMb,
          dailyAiQuota:
            typeof parsed.dailyAiQuota === 'number' && parsed.dailyAiQuota >= 1
              ? parsed.dailyAiQuota
              : DEFAULT_SETTINGS.dailyAiQuota,
          allowRegistration:
            typeof parsed.allowRegistration === 'boolean'
              ? parsed.allowRegistration
              : DEFAULT_SETTINGS.allowRegistration,
          autoOcr:
            typeof parsed.autoOcr === 'boolean'
              ? parsed.autoOcr
              : DEFAULT_SETTINGS.autoOcr,
        });
      }
    } catch {
      // Ignore malformed storage data
    } finally {
      setHydrated(true);
    }
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const clamped: SystemSettings = {
      maxFileSizeMb: Math.min(200, Math.max(1, Number(settings.maxFileSizeMb) || 50)),
      dailyAiQuota: Math.min(1000, Math.max(10, Number(settings.dailyAiQuota) || 100)),
      allowRegistration: settings.allowRegistration,
      autoOcr: settings.autoOcr,
    };
    setSettings(clamped);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clamped));
    } catch {
      // Ignore quota errors
    }
    showToast(t('admin.settingsSavedToast'), 'success');
  };

  const handleReset = () => {
    setSettings(DEFAULT_SETTINGS);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_SETTINGS));
    } catch {
      // Ignore
    }
    showToast(t('admin.settingsSavedToast'), 'success');
  };

  return (
    <div className="w-full max-w-none space-y-5 pb-12">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
          {t('admin.settingsTitle')}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
          {t('admin.settingsSubtitle')}
        </p>
      </div>

      {/* Settings Form Card */}
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm overflow-hidden divide-y divide-slate-100 dark:divide-white/[0.06]"
      >
        {/* Max File Size */}
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <label
              htmlFor="max-file-size"
              className="text-sm font-semibold text-slate-900 dark:text-zinc-100 block"
            >
              {t('admin.maxFileSizeLabel')}
            </label>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {t('admin.maxFileSizeDesc')}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <input
              id="max-file-size"
              type="number"
              min={1}
              max={200}
              disabled={!hydrated}
              value={settings.maxFileSizeMb}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  maxFileSizeMb: Number(e.target.value),
                }))
              }
              className="w-28 h-9 px-3 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-zinc-800/70 text-sm font-semibold text-slate-900 dark:text-zinc-100 text-right tabular-nums focus:outline-none focus:border-sky-500 dark:focus:border-sky-400 transition-colors"
            />
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 w-7">
              MB
            </span>
          </div>
        </div>

        {/* Daily AI Quota */}
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <label
              htmlFor="daily-ai-quota"
              className="text-sm font-semibold text-slate-900 dark:text-zinc-100 block"
            >
              {t('admin.dailyAiQuotaLabel')}
            </label>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {t('admin.dailyAiQuotaDesc')}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <input
              id="daily-ai-quota"
              type="number"
              min={10}
              max={1000}
              step={10}
              disabled={!hydrated}
              value={settings.dailyAiQuota}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  dailyAiQuota: Number(e.target.value),
                }))
              }
              className="w-28 h-9 px-3 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-zinc-800/70 text-sm font-semibold text-slate-900 dark:text-zinc-100 text-right tabular-nums focus:outline-none focus:border-sky-500 dark:focus:border-sky-400 transition-colors"
            />
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 w-7">
              /d
            </span>
          </div>
        </div>

        {/* Allow Registration */}
        <div className="p-6 flex items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              {t('admin.allowRegistrationLabel')}
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {t('admin.allowRegistrationDesc')}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.allowRegistration}
            disabled={!hydrated}
            onClick={() =>
              setSettings((prev) => ({
                ...prev,
                allowRegistration: !prev.allowRegistration,
              }))
            }
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer focus:outline-none ${
              settings.allowRegistration
                ? 'bg-sky-600 dark:bg-sky-500'
                : 'bg-slate-200 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                settings.allowRegistration ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Auto OCR */}
        <div className="p-6 flex items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              {t('admin.autoOcrLabel')}
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {t('admin.autoOcrDesc')}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoOcr}
            disabled={!hydrated}
            onClick={() =>
              setSettings((prev) => ({
                ...prev,
                autoOcr: !prev.autoOcr,
              }))
            }
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer focus:outline-none ${
              settings.autoOcr
                ? 'bg-sky-600 dark:bg-sky-500'
                : 'bg-slate-200 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                settings.autoOcr ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Actions Footer */}
        <div className="px-6 py-4 bg-slate-50/70 dark:bg-zinc-800/40 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>{t('admin.resetDefaultsBtn')}</span>
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-xs font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Save size={13} />
            <span>{t('admin.saveSettingsBtn')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
