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
    <div className="space-y-6 max-w-3xl">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-text-primary">
          {t('admin.settingsTitle')}
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          {t('admin.settingsSubtitle')}
        </p>
      </div>

      {/* Settings Form */}
      <form
        onSubmit={handleSave}
        className="rounded-lg border border-border-subtle bg-surface-card divide-y divide-border-subtle"
      >
        {/* Max File Size */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5 max-w-lg">
            <label
              htmlFor="max-file-size"
              className="text-sm font-medium text-text-primary block"
            >
              {t('admin.maxFileSizeLabel')}
            </label>
            <p className="text-xs text-text-muted">
              {t('admin.maxFileSizeDesc')}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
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
              className="w-24 h-9 px-3 rounded-md border border-border-subtle bg-surface-primary text-sm text-text-primary text-right tabular-nums focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
            />
            <span className="text-xs font-medium text-text-muted w-6">MB</span>
          </div>
        </div>

        {/* Daily AI Quota */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5 max-w-lg">
            <label
              htmlFor="daily-ai-quota"
              className="text-sm font-medium text-text-primary block"
            >
              {t('admin.dailyAiQuotaLabel')}
            </label>
            <p className="text-xs text-text-muted">
              {t('admin.dailyAiQuotaDesc')}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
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
              className="w-24 h-9 px-3 rounded-md border border-border-subtle bg-surface-primary text-sm text-text-primary text-right tabular-nums focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
            />
            <span className="text-xs font-medium text-text-muted w-6">/d</span>
          </div>
        </div>

        {/* Allow Registration */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="space-y-0.5 max-w-lg">
            <p className="text-sm font-medium text-text-primary">
              {t('admin.allowRegistrationLabel')}
            </p>
            <p className="text-xs text-text-muted">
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
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none ${
              settings.allowRegistration
                ? 'bg-zinc-900 dark:bg-zinc-100'
                : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-zinc-900 transition-transform ${
                settings.allowRegistration ? 'translate-x-4.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        {/* Auto OCR */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="space-y-0.5 max-w-lg">
            <p className="text-sm font-medium text-text-primary">
              {t('admin.autoOcrLabel')}
            </p>
            <p className="text-xs text-text-muted">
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
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none ${
              settings.autoOcr
                ? 'bg-zinc-900 dark:bg-zinc-100'
                : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-zinc-900 transition-transform ${
                settings.autoOcr ? 'translate-x-4.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        {/* Actions */}
        <div className="px-5 py-3.5 bg-surface-muted/30 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-border-subtle bg-surface-card text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>{t('admin.resetDefaultsBtn')}</span>
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Save size={13} />
            <span>{t('admin.saveSettingsBtn')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
