import React from 'react';
import type { DocumentFileType } from '@/types';

export type NormalizedFileFormat = 'pdf' | 'docx' | 'pptx' | 'md' | 'txt' | 'image';

interface FormatTheme {
  label: string;
  frameClass: string;
  ribbonClass: string;
  accentBarClass: string;
  slideBoxClass?: string;
}

const FORMAT_THEMES: Record<NormalizedFileFormat, FormatTheme> = {
  pdf: {
    label: 'PDF',
    frameClass:
      'bg-rose-50/70 dark:bg-rose-500/[0.07] border-rose-200/60 dark:border-rose-500/15 group-hover:bg-rose-50 dark:group-hover:bg-rose-500/[0.11]',
    ribbonClass:
      'bg-gradient-to-r from-rose-500 to-red-600 shadow-sm shadow-rose-600/20',
    accentBarClass: 'bg-rose-300/80 dark:bg-rose-400/45',
  },
  docx: {
    label: 'DOCX',
    frameClass:
      'bg-sky-50/70 dark:bg-sky-500/[0.07] border-sky-200/60 dark:border-sky-500/15 group-hover:bg-sky-50 dark:group-hover:bg-sky-500/[0.11]',
    ribbonClass:
      'bg-gradient-to-r from-sky-500 to-blue-600 shadow-sm shadow-blue-600/20',
    accentBarClass: 'bg-sky-300/85 dark:bg-sky-400/45',
  },
  pptx: {
    label: 'PPTX',
    frameClass:
      'bg-amber-50/70 dark:bg-amber-500/[0.07] border-amber-200/60 dark:border-amber-500/15 group-hover:bg-amber-50 dark:group-hover:bg-amber-500/[0.11]',
    ribbonClass:
      'bg-gradient-to-r from-amber-500 to-orange-500 shadow-sm shadow-orange-500/20',
    accentBarClass: 'bg-amber-300/85 dark:bg-amber-400/45',
    slideBoxClass:
      'border-amber-300/80 dark:border-amber-400/35 bg-amber-100/55 dark:bg-amber-400/10',
  },
  md: {
    label: 'MD',
    frameClass:
      'bg-slate-100/80 dark:bg-zinc-800/60 border-slate-200/75 dark:border-white/[0.06] group-hover:bg-slate-100 dark:group-hover:bg-zinc-800/85',
    ribbonClass: 'bg-zinc-700 dark:bg-zinc-600 shadow-sm shadow-zinc-900/15',
    accentBarClass: 'bg-slate-300 dark:bg-zinc-600',
  },
  txt: {
    label: 'TXT',
    frameClass:
      'bg-slate-100/80 dark:bg-zinc-800/60 border-slate-200/75 dark:border-white/[0.06] group-hover:bg-slate-100 dark:group-hover:bg-zinc-800/85',
    ribbonClass: 'bg-zinc-700 dark:bg-zinc-600 shadow-sm shadow-zinc-900/15',
    accentBarClass: 'bg-slate-300 dark:bg-zinc-600',
  },
  image: {
    label: 'IMG',
    frameClass:
      'bg-emerald-50/70 dark:bg-emerald-500/[0.07] border-emerald-200/60 dark:border-emerald-500/15 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-500/[0.11]',
    ribbonClass:
      'bg-gradient-to-r from-emerald-500 to-teal-600 shadow-sm shadow-emerald-600/20',
    accentBarClass: 'bg-emerald-300/80 dark:bg-emerald-400/45',
  },
};

export function normalizeFileFormat(
  fileType?: DocumentFileType | string | null
): NormalizedFileFormat {
  const raw = (fileType || '').toLowerCase().replace(/^\./, '').trim();
  switch (raw) {
    case 'pdf':
      return 'pdf';
    case 'docx':
    case 'doc':
      return 'docx';
    case 'pptx':
    case 'ppt':
      return 'pptx';
    case 'md':
    case 'markdown':
      return 'md';
    case 'txt':
    case 'text':
      return 'txt';
    case 'image':
    case 'png':
    case 'jpg':
    case 'jpeg':
    case 'webp':
      return 'image';
    default:
      return 'txt';
  }
}

export function getFileThumbnailFrameClasses(
  fileType?: DocumentFileType | string | null
): string {
  return FORMAT_THEMES[normalizeFileFormat(fileType)].frameClass;
}

export interface FileTypeVisualProps {
  fileType?: DocumentFileType | string | null;
  size?: 'md' | 'sm';
  interactiveHover?: boolean;
  className?: string;
}

/**
 * Stylized Mini Document Sheet with crisp dog-ear top-right fold,
 * simulated content lines (or slide frame for PPTX), and offset Format Ribbon.
 */
export const FileTypeVisual: React.FC<FileTypeVisualProps> = ({
  fileType,
  size = 'md',
  interactiveHover = true,
  className = '',
}) => {
  const fmt = normalizeFileFormat(fileType);
  const theme = FORMAT_THEMES[fmt];

  if (size === 'sm') {
    return (
      <div
        aria-hidden="true"
        className={`relative inline-flex items-center justify-center w-9 h-10 shrink-0 select-none ${className}`}
      >
        <div className="relative w-[30px] h-[36px] drop-shadow-[0_1px_2px_rgba(15,23,42,0.08)] dark:drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]">
          {/* Folded Mini Paper SVG */}
          <svg
            viewBox="0 0 30 36"
            className="absolute inset-0 w-full h-full overflow-visible"
          >
            <path
              d="M 4.5 0.6 H 21.5 L 29.4 8.5 V 31.5 A 3.9 3.9 0 0 1 25.5 35.4 H 4.5 A 3.9 3.9 0 0 1 0.6 31.5 V 4.5 A 3.9 3.9 0 0 1 4.5 0.6 Z"
              className="fill-white dark:fill-zinc-900 stroke-slate-200 dark:stroke-zinc-700/90"
              strokeWidth="1.2"
            />
            <path
              d="M 21.5 0.6 V 6.3 A 2.2 2.2 0 0 0 23.7 8.5 H 29.4 Z"
              className="fill-slate-100 dark:fill-zinc-800 stroke-slate-200 dark:stroke-zinc-700/90"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
          </svg>

          {/* Mini Content Lines */}
          <div className="relative z-10 px-[5px] pt-[9px] flex flex-col gap-[3px]">
            {fmt === 'pptx' ? (
              <div
                className={`w-full h-[9px] rounded-[2px] border ${theme.slideBoxClass}`}
              />
            ) : (
              <>
                <span
                  className={`w-3/5 h-[2px] rounded-full ${theme.accentBarClass}`}
                />
                <span className="w-full h-[2px] rounded-full bg-slate-200/90 dark:bg-zinc-700/75" />
                <span className="w-3/4 h-[2px] rounded-full bg-slate-200/90 dark:bg-zinc-700/75" />
              </>
            )}
          </div>

          {/* Offset Micro Format Tag */}
          <span
            className={`absolute -left-1.5 bottom-[3px] z-20 px-1.5 py-[1.5px] rounded-[4px] text-[8px] font-extrabold tracking-wider uppercase text-white leading-none ${theme.ribbonClass}`}
          >
            {theme.label}
          </span>
        </div>
      </div>
    );
  }

  // Default: size === 'md' (56px x 72px Stylized Mini Document Sheet for DocumentCard)
  return (
    <div
      aria-hidden="true"
      className={`relative inline-flex items-center justify-center select-none ${
        interactiveHover
          ? 'transition-all duration-300 ease-out group-hover:-translate-y-1.5 group-hover:-rotate-2'
          : ''
      } ${className}`}
    >
      <div
        className={`relative w-14 h-[72px] transition-all duration-300 ease-out drop-shadow-[0_2px_6px_rgba(15,23,42,0.07)] dark:drop-shadow-[0_4px_10px_rgba(0,0,0,0.38)] ${
          interactiveHover
            ? 'group-hover:drop-shadow-[0_10px_16px_rgba(15,23,42,0.13)] dark:group-hover:drop-shadow-[0_12px_20px_rgba(0,0,0,0.55)]'
            : ''
        }`}
      >
        {/* Crisp Paper Sheet Silhouette + Top-Right Dog-Ear Fold */}
        <svg
          viewBox="0 0 56 72"
          className="absolute inset-0 w-full h-full overflow-visible"
        >
          <path
            d="M 7.5 0.75 H 41.5 L 55.25 14.5 V 64.5 A 6.75 6.75 0 0 1 48.5 71.25 H 7.5 A 6.75 6.75 0 0 1 0.75 64.5 V 7.5 A 6.75 6.75 0 0 1 7.5 0.75 Z"
            className="fill-white dark:fill-zinc-900 stroke-slate-200/95 dark:stroke-zinc-700/85"
            strokeWidth="1.25"
          />
          <path
            d="M 41.5 0.75 V 11 A 3.5 3.5 0 0 0 45 14.5 H 55.25 Z"
            className="fill-slate-100 dark:fill-zinc-800 stroke-slate-200/95 dark:stroke-zinc-700/85"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>

        {/* Simulated Document Layout Inside Sheet */}
        <div className="relative z-10 px-2.5 pt-4 flex flex-col gap-1.5">
          {fmt === 'pptx' ? (
            <>
              {/* Mini Landscape Slide Preview */}
              <div
                className={`w-full h-[20px] rounded-[4px] border flex flex-col justify-center px-1.5 gap-1 ${theme.slideBoxClass}`}
              >
                <span className={`w-3/5 h-[2.5px] rounded-full ${theme.accentBarClass}`} />
                <span className="w-4/5 h-[2px] rounded-full bg-amber-300/55 dark:bg-amber-400/25" />
              </div>
              <span className="w-4/5 h-[3px] rounded-full bg-slate-200/85 dark:bg-zinc-700/70" />
              <span className="w-3/5 h-[3px] rounded-full bg-slate-200/85 dark:bg-zinc-700/70" />
            </>
          ) : (
            <>
              <span
                className={`w-[52%] h-[3.5px] rounded-full ${theme.accentBarClass}`}
              />
              <span className="w-full h-[3px] rounded-full bg-slate-200/85 dark:bg-zinc-700/70 mt-0.5" />
              <span className="w-[84%] h-[3px] rounded-full bg-slate-200/85 dark:bg-zinc-700/70" />
              <span className="w-[66%] h-[3px] rounded-full bg-slate-200/85 dark:bg-zinc-700/70" />
            </>
          )}
        </div>

        {/* Offset Format Ribbon / Tag */}
        <span
          className={`absolute -left-2 bottom-2.5 z-20 text-[10px] font-bold tracking-wider uppercase text-white leading-none px-2 py-1 rounded-md ${theme.ribbonClass}`}
        >
          {theme.label}
        </span>
      </div>
    </div>
  );
};
