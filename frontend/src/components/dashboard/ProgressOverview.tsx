import React from 'react';
import {
  FileText,
  FolderOpen,
  HelpCircle,
  Layers,
} from 'lucide-react';
import type { LearningProgress, Subject, UserStats } from '@/types';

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
  const totalSubjects = stats?.total_subjects ?? subjects.length;
  const totalDocuments = stats?.total_documents ?? progress?.documentsReadCount ?? 0;
  const totalQuizzes = stats?.total_quizzes ?? progress?.quizzesCompletedCount ?? 0;
  const totalFlashcards = stats?.total_flashcards ?? progress?.flashcardsMasteredCount ?? 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {/* KPI 1: Subjects */}
      <div className="p-3.5 bg-surface border border-border-default rounded-xl shadow-xs hover:border-primary-300 hover:-translate-y-0.5 transition-all duration-fast">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-muted">Môn học</span>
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
          <span className="text-xs font-medium text-text-muted">Tài liệu đã lưu</span>
          <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <FileText size={15} />
          </span>
        </div>
        <div className="mt-2 text-2xl font-bold text-text-primary tracking-tight">
          {totalDocuments}
        </div>
      </div>

      {/* KPI 3: Quizzes */}
      <div className="p-3.5 bg-surface border border-border-default rounded-xl shadow-xs hover:border-primary-300 hover:-translate-y-0.5 transition-all duration-fast">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-muted">Câu hỏi Quiz AI</span>
          <span className="w-7 h-7 rounded-lg bg-cta-subtle text-cta flex items-center justify-center shrink-0">
            <HelpCircle size={15} />
          </span>
        </div>
        <div className="mt-2 text-2xl font-bold text-text-primary tracking-tight">
          {totalQuizzes}
        </div>
      </div>

      {/* KPI 4: Flashcards */}
      <div className="p-3.5 bg-surface border border-border-default rounded-xl shadow-xs hover:border-primary-300 hover:-translate-y-0.5 transition-all duration-fast">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-muted">Thẻ Flashcard</span>
          <span className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Layers size={15} />
          </span>
        </div>
        <div className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight">
          {totalFlashcards}
        </div>
      </div>
    </div>
  );
};
