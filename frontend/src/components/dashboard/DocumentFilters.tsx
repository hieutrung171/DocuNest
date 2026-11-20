import React from 'react';
import { Grid, List } from 'lucide-react';
import type { Subject } from '@/types';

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
  const fileTypeOptions = [
    { id: 'all', label: 'Tất cả định dạng' },
    { id: 'pdf', label: 'PDF' },
    { id: 'docx', label: 'DOCX' },
    { id: 'pptx', label: 'PPTX' },
  ];

  return (
    <div className="bg-surface border border-border-default rounded-xl p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
      {/* Left: Format Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto">
        {fileTypeOptions.map((opt) => {
          const isSelected = selectedFileType === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onFileTypeChange(opt.id)}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-all duration-fast ${
                isSelected
                  ? 'bg-primary text-white shadow-xs font-semibold'
                  : 'bg-canvas text-text-secondary hover:bg-border-subtle hover:text-text-primary'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Right: Subject Dropdown & View Mode Toggle */}
      <div className="flex items-center gap-2.5">
        {/* Subject Select */}
        <select
          value={selectedSubjectId}
          onChange={(e) => onSubjectChange(e.target.value)}
          className="form-input text-xs py-1.5 px-3 bg-canvas border-border-default cursor-pointer font-medium"
        >
          <option value="all">Tất cả môn học ({subjects.length})</option>
          {subjects.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.code ? `[${sub.code}] ` : ''}{sub.title}
            </option>
          ))}
        </select>

        {/* Counter */}
        <span className="text-xs text-text-muted hidden sm:inline">
          <strong className="text-text-primary font-semibold">{totalCount}</strong> tài liệu
        </span>

        {/* Grid vs List View Toggle */}
        <div className="flex items-center border border-border-default rounded-lg overflow-hidden bg-canvas p-0.5">
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            className={`p-1.5 rounded-md cursor-pointer transition-colors ${
              viewMode === 'grid'
                ? 'bg-surface text-primary shadow-xs font-semibold'
                : 'text-text-muted hover:text-text-primary'
            }`}
            title="Chế độ Lưới"
          >
            <Grid size={15} />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            className={`p-1.5 rounded-md cursor-pointer transition-colors ${
              viewMode === 'list'
                ? 'bg-surface text-primary shadow-xs font-semibold'
                : 'text-text-muted hover:text-text-primary'
            }`}
            title="Chế độ Danh sách"
          >
            <List size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};
