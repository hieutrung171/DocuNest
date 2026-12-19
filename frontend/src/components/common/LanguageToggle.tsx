'use client';

import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage, type Language } from '@/contexts/LanguageContext';

interface LanguageToggleProps {
  /** 'default' follows DocuNest dark/light tokens; 'light' fits light-surface auth pages */
  variant?: 'default' | 'light';
  className?: string;
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({
  variant = 'default',
  className = '',
}) => {
  const { lang, setLang, t } = useLanguage();

  const isLightOnly = variant === 'light';

  const containerClass = isLightOnly
    ? 'inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-neutral-200/90 bg-neutral-100/80 text-neutral-500'
    : 'inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-border-default dark:border-white/[0.08] bg-canvas/80 dark:bg-zinc-900/80 text-text-muted';

  const getBtnClass = (option: Language) => {
    const active = lang === option;
    if (isLightOnly) {
      return active
        ? 'px-2 py-1 rounded-md text-[11px] font-semibold bg-white text-neutral-900 shadow-2xs transition-colors cursor-pointer'
        : 'px-2 py-1 rounded-md text-[11px] font-medium text-neutral-500 hover:text-neutral-800 transition-colors cursor-pointer';
    }
    return active
      ? 'px-2 py-1 rounded-md text-[11px] font-semibold bg-surface dark:bg-zinc-800 text-text-primary shadow-2xs transition-colors cursor-pointer'
      : 'px-2 py-1 rounded-md text-[11px] font-medium text-text-muted hover:text-text-primary transition-colors cursor-pointer';
  };

  return (
    <div
      role="group"
      aria-label={t('common.switchLanguage')}
      title={t('common.switchLanguage')}
      className={`${containerClass} select-none ${className}`}
    >
      <Globe size={13} className="ml-1.5 mr-0.5 opacity-70 shrink-0" />
      <button
        type="button"
        onClick={() => setLang('vi')}
        aria-pressed={lang === 'vi'}
        className={getBtnClass('vi')}
      >
        VI
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={getBtnClass('en')}
      >
        EN
      </button>
    </div>
  );
};
