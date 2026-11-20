import React from 'react';
import {
  FileText,
  CheckCircle2,
  HelpCircle,
  Flame,
  BarChart3,
  Calendar
} from 'lucide-react';
import type { LearningProgress } from '@/types';

interface ProgressOverviewProps {
  progress?: LearningProgress | null;
}

export const ProgressOverview: React.FC<ProgressOverviewProps> = ({ progress }) => {
  const documentsRead = progress?.documentsReadCount ?? 0;
  const quizScore = progress?.quizAverageScore ?? 0;
  const flashcardsMastered = progress?.flashcardsMasteredCount ?? 0;
  const currentStreak = progress?.currentStreakDays ?? 0;
  const activityHistory = progress?.activityHistory ?? [];

  const hasActivityData = activityHistory.length > 0 && activityHistory.some((a) => a.minutesSpent > 0);
  const weekDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

  return (
    <div className="space-y-3">
      {/* 1. Four Clean, Minimalist KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* KPI 1: Documents */}
        <div className="p-3.5 bg-surface border border-border-default rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-medium">Tài liệu đã học</span>
            <FileText size={16} className="text-primary" />
          </div>
          <div className="mt-1.5 text-xl font-bold text-text-primary tracking-tight">
            {documentsRead}
          </div>
        </div>

        {/* KPI 2: Quiz Score */}
        <div className="p-3.5 bg-surface border border-border-default rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-medium">Điểm trắc nghiệm TB</span>
            <HelpCircle size={16} className="text-cta" />
          </div>
          <div className="mt-1.5 text-xl font-bold text-text-primary tracking-tight">
            {quizScore}%
          </div>
        </div>

        {/* KPI 3: Flashcards */}
        <div className="p-3.5 bg-surface border border-border-default rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-medium">Flashcard đã thuộc</span>
            <CheckCircle2 size={16} className="text-emerald-500" />
          </div>
          <div className="mt-1.5 text-xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight">
            {flashcardsMastered}
          </div>
        </div>

        {/* KPI 4: Streak */}
        <div className="p-3.5 bg-surface border border-border-default rounded-xl shadow-xs">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-medium">Chuỗi ngày học</span>
            <Flame size={16} className="text-cta" />
          </div>
          <div className="mt-1.5 text-xl font-bold text-text-primary tracking-tight">
            {currentStreak} <span className="text-xs font-normal text-text-muted">ngày</span>
          </div>
        </div>
      </div>

      {/* 2. Modern Solid Bar Chart or Clean Empty State */}
      <div className="p-4 bg-surface border border-border-default rounded-xl shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <BarChart3 size={15} className="text-primary" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
              Thời gian học tập 7 ngày qua
            </h4>
          </div>
          <span className="text-xs text-text-muted flex items-center gap-1 font-medium">
            <Calendar size={13} /> Tuần này
          </span>
        </div>

        {hasActivityData ? (
          <div className="grid grid-cols-7 gap-2 items-end h-24 pt-2">
            {activityHistory.map((item, idx) => {
              const maxMinutes = 120;
              const heightPercent = Math.min(100, Math.max(10, (item.minutesSpent / maxMinutes) * 100));
              return (
                <div key={idx} className="flex flex-col items-center gap-1.5 h-full justify-end group">
                  <div className="text-[10px] font-mono text-text-muted opacity-0 group-hover:opacity-100 transition-opacity">
                    {item.minutesSpent}p
                  </div>
                  <div
                    className="w-full max-w-[26px] bg-primary rounded-t-md hover:bg-primary-hover transition-all duration-fast"
                    style={{ height: `${heightPercent}%` }}
                  ></div>
                  <span className="text-[11px] font-medium text-text-muted">
                    {weekDays[idx % 7]}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          /* Graceful Minimalist Empty Chart State */
          <div className="py-5 flex flex-col items-center justify-center text-center bg-canvas/40 rounded-lg border border-dashed border-border-default">
            <BarChart3 size={20} className="text-text-muted mb-1.5 opacity-60" />
            <p className="text-xs font-medium text-text-secondary">
              Chưa có dữ liệu học tập tuần này
            </p>
            <p className="text-[11px] text-text-muted mt-0.5">
              Thời gian học sẽ tự động được ghi nhận khi bạn đọc tài liệu hoặc ôn tập.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
