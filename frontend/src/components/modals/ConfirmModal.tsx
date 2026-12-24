'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, Info, Loader2, X } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary' | 'warning';
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = 'danger',
  isLoading = false,
  onConfirm,
  onCancel,
}) => {
  const { t } = useLanguage();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onCancel]);

  if (!isOpen) return null;

  const isDanger = variant === 'danger';
  const isWarning = variant === 'warning';

  const iconBadgeClass = isDanger
    ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
    : isWarning
      ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400'
      : 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400';

  const confirmBtnClass = isDanger
    ? 'bg-rose-600 hover:bg-rose-700 text-white'
    : 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950';

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={() => !isLoading && onCancel()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div
        className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header & Body (Clean spacing without heavy internal dividers) */}
        <div className="px-6 pt-6 pb-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBadgeClass}`}
              >
                {isDanger || isWarning ? (
                  <AlertTriangle size={19} />
                ) : (
                  <Info size={19} />
                )}
              </div>

              <div className="min-w-0 pt-0.5">
                <h3
                  id="confirm-modal-title"
                  className="text-base font-semibold text-slate-900 dark:text-zinc-100 leading-snug"
                >
                  {title}
                </h3>

                <div className="mt-2 text-sm text-slate-500 dark:text-zinc-400 leading-relaxed">
                  {description}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={isLoading}
              onClick={onCancel}
              className="p-1.5 -mt-1 -mr-1 rounded-xl text-slate-400 hover:text-slate-700 dark:text-zinc-500 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-40 shrink-0"
              aria-label={t('common.close')}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-50/70 dark:bg-zinc-800/40 px-6 py-4 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="bg-white hover:bg-slate-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-4 py-2 text-sm font-medium text-slate-700 dark:text-zinc-200 transition cursor-pointer disabled:opacity-40"
          >
            {cancelLabel || t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            className={`${confirmBtnClass} rounded-xl px-4 py-2 text-sm font-semibold shadow-sm inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40`}
          >
            {isLoading && <Loader2 size={14} className="animate-spin" />}
            <span>{isLoading ? t('common.loading') : (confirmLabel || t('common.confirm'))}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
