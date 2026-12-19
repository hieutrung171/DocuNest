import React from 'react';
import {
  FileText,
  FolderOpen,
} from 'lucide-react';
import type { LearningProgress, Subject, UserStats } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';

interface ProgressOverviewProps {
  progress?: LearningProgress | null;
  stats?: UserStats | null;
  subjects?: Subject[];
}

export const ProgressOverview: React.FC<ProgressOverviewProps> = ({
  progress,
  stats,
  subjects = [],
}) => {
  const { t } = useLanguage();
  const totalSubjects = stats?.total_subjects ?? subjects.length;
  const totalDocuments = stats?.total_documents ?? progress?.documentsReadCount ?? 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {/* KPI 1: Subjects */}
      <div className="p-3.5 bg-surface border border-border-default rounded-xl shadow-xs hover:border-primary-300 hover:-translate-y-0.5 transition-all duration-fast">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-muted">{t('dashboard.statSubjects')}</span>
          <span className="w-7 h-7 rounded-lg bg-primary-subtle text-primary flex items-center justify-center shrink-0">
            <FolderOpen size={15} />
          </span>
        </div>
        <div className="mt-2 text-2xl font-bold text-text-primary tracking-tight">
          {totalSubjects}
        </div>
      </div>

      {/* KPI 2: Documents */}
      <div className="p-3.5 bg-surface border border-border-default rounded-xl shadow-xs hover:border-primary-300 hover:-translate-y-0.5 transition-all duration-fast">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-muted">{t('dashboard.statDocuments')}</span>
          <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <FileText size={15} />
          </span>
        </div>
        <div className="mt-2 text-2xl font-bold text-text-primary tracking-tight">
          {totalDocuments}
        </div>
      </div>
    </div>
  );
};
