import React from 'react';
import { Grid, List, RotateCcw } from 'lucide-react';
import type { Subject } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';

interface DocumentFiltersProps {
  selectedSubjectId: string;
  onSubjectChange: (subjectId: string) => void;
  selectedFileType: string;
  onFileTypeChange: (type: string) => void;
  subjects: Subject[];
  viewMode: 'grid' | 'list';
  onViewModeChange: (mode: 'grid' | 'list') => void;
  totalCount: number;
}

export const DocumentFilters: React.FC<DocumentFiltersProps> = ({
  selectedSubjectId,
  onSubjectChange,
  selectedFileType,
  onFileTypeChange,
  subjects,
  viewMode,
  onViewModeChange,
  totalCount,
}) => {
  const { t } = useLanguage();
  const fileTypeOptions = [
    { id: 'all', label: t('common.all') },
    { id: 'pdf', label: 'PDF' },
    { id: 'docx', label: 'DOCX' },
    { id: 'pptx', label: 'PPTX' },
    { id: 'txt', label: 'TXT' },
    { id: 'md', label: 'MD' },
  ];

  const isFiltered = selectedSubjectId !== 'all' || selectedFileType !== 'all';

  return (
    <div className="bg-surface dark:bg-zinc-900/60 border border-border-default dark:border-white/[0.08] rounded-xl p-3 shadow-xs dark:shadow-none flex flex-wrap items-center justify-between gap-3">
      {/* Left: Format Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto">
        {fileTypeOptions.map((opt) => {
          const isSelected = selectedFileType === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onFileTypeChange(opt.id)}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-all duration-fast shrink-0 ${
                isSelected
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 shadow-xs font-semibold'
                  : 'bg-canvas dark:bg-zinc-800/50 text-text-secondary hover:bg-surface-hover dark:hover:bg-zinc-800 hover:text-text-primary'
              }`}
            >
              {opt.label}
            </button>
          );
        })}

        {isFiltered && (
          <button
            type="button"
            onClick={() => {
              onSubjectChange('all');
              onFileTypeChange('all');
            }}
            className="text-xs px-2.5 py-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
            title={t('dashboard.clearFilters')}
          >
            <RotateCcw size={12} />
            <span>{t('dashboard.clearFilters')}</span>
          </button>
        )}
      </div>

      {/* Right: Subject Dropdown & View Mode Toggle */}
      <div className="flex items-center gap-2.5 shrink-0">
        <select
          value={selectedSubjectId}
          onChange={(e) => onSubjectChange(e.target.value)}
          className="h-8 px-2.5 rounded-lg text-xs bg-canvas dark:bg-zinc-900 text-text-primary border border-border-default dark:border-white/[0.08] cursor-pointer font-medium max-w-[200px] focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
          aria-label={t('dashboard.filterAllSubjects')}
        >
          <option value="all">{t('chat.allSubjects', { count: subjects.length })}</option>
          {subjects.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.code ? `[${sub.code}] ` : ''}{sub.title}
            </option>
          ))}
        </select>

        <span className="text-xs text-text-muted hidden sm:inline whitespace-nowrap shrink-0">
          {t('common.documentsCount', { count: totalCount })}
        </span>

        {/* Grid vs List View Toggle */}
        <div className="inline-flex items-center shrink-0 border border-border-default dark:border-white/[0.08] rounded-lg bg-canvas dark:bg-zinc-900 p-0.5">
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            className={`p-1.5 rounded-md cursor-pointer transition-colors shrink-0 ${
              viewMode === 'grid'
                ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100 shadow-xs font-semibold'
                : 'text-text-muted hover:text-text-primary'
            }`}
            title={t('dashboard.gridView')}
            aria-label={t('dashboard.gridView')}
          >
            <Grid size={15} />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            className={`p-1.5 rounded-md cursor-pointer transition-colors shrink-0 ${
              viewMode === 'list'
                ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100 shadow-xs font-semibold'
                : 'text-text-muted hover:text-text-primary'
            }`}
            title={t('dashboard.listView')}
            aria-label={t('dashboard.listView')}
          >
            <List size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
