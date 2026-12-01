'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { X, Plus, FolderPlus, AlertCircle, Save } from 'lucide-react';
import type { Subject } from '@/types';
import { subjectsApi } from '@/lib/api';

interface CreateSubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateSubject: (newSubject: Subject) => void;
  editingSubject?: Subject | null;
  onUpdateSubject?: (updatedSubject: Subject) => void;
}

const colorPresets = [
  '#0D9488', // Teal (Primary)
  '#14B8A6', // Secondary Cyan
  '#F97316', // Orange CTA
  '#2563EB', // Blue
  '#8B5CF6', // Purple
  '#10B981', // Green
  '#EC4899', // Pink
  '#64748B', // Slate
];

export const CreateSubjectModal: React.FC<CreateSubjectModalProps> = ({
  isOpen,
  onClose,
  onCreateSubject,
  editingSubject = null,
  onUpdateSubject,
}) => {
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [semester, setSemester] = useState('Học kỳ 1 - 2026');
  const [creditHours, setCreditHours] = useState<number>(3);
  const [description, setDescription] = useState('');
  const [colorHex, setColorHex] = useState(colorPresets[0]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEditing = Boolean(editingSubject);

  useEffect(() => {
    if (!isOpen) return;
    if (editingSubject) {
      setTitle(editingSubject.title);
      setCode(editingSubject.code || '');
      setSemester(editingSubject.semester || 'Học kỳ 1 - 2026');
      setCreditHours(editingSubject.creditHours ?? 3);
      setDescription(editingSubject.description || '');
      setColorHex(editingSubject.colorHex || colorPresets[0]);
    } else {
      setTitle('');
      setCode('');
      setSemester('Học kỳ 1 - 2026');
      setCreditHours(3);
      setDescription('');
      setColorHex(colorPresets[0]);
    }
    setErrorMsg(null);
  }, [isOpen, editingSubject]);

  const handleResetAndClose = useCallback(() => {
    if (isSubmitting) return;
    setErrorMsg(null);
    onClose();
  }, [isSubmitting, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleResetAndClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleResetAndClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('Vui lòng nhập tên môn học.');
      return;
    }

    try {
      setIsSubmitting(true);
      if (editingSubject) {
        const updated = await subjectsApi.update(editingSubject.id, {
          title: trimmedTitle,
          code: code.trim() || null,
          description: description.trim() || null,
          semester: semester.trim() || null,
          credit_hours: creditHours,
          color_hex: colorHex,
        });
        onUpdateSubject?.(updated);
      } else {
        const created = await subjectsApi.create({
          title: trimmedTitle,
          code: code.trim() || null,
          description: description.trim() || null,
          semester: semester.trim() || null,
          credit_hours: creditHours,
          color_hex: colorHex,
        });
        onCreateSubject(created);
      }
      setErrorMsg(null);
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Không thể lưu môn học. Vui lòng kiểm tra lại kết nối.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="dms-modal-backdrop"
      onClick={handleResetAndClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="subject-modal-title"
    >
      <div className="dms-modal max-w-md" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="dms-modal-header">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary-subtle text-primary flex items-center justify-center">
              <FolderPlus size={18} />
            </div>
            <div>
              <h3 id="subject-modal-title" className="font-bold text-base text-text-primary">
                {isEditing ? 'Chỉnh sửa môn học' : 'Tạo môn học mới'}
              </h3>
              <p className="text-xs text-text-muted">
                {isEditing
                  ? 'Cập nhật thông tin và màu sắc nhận diện học phần'
                  : 'Tổ chức tài liệu bài giảng và ôn tập theo học phần'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            disabled={isSubmitting}
            className="btn-icon p-1 text-text-muted hover:text-text-primary cursor-pointer"
            aria-label="Đóng hộp thoại"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit}>
          <div className="dms-modal-body space-y-3.5">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-status-danger-bg border border-red-200 text-status-danger text-xs flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Title */}
            <div className="form-input-group">
              <label className="form-label">
                Tên môn học <span className="text-status-danger">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Cấu trúc dữ liệu và giải thuật"
                className="form-input text-xs"
                autoFocus
              />
            </div>

            {/* Code & Credits */}
            <div className="grid grid-cols-2 gap-3">
              <div className="form-input-group">
                <label className="form-label">Mã học phần</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="VD: IT3010"
                  className="form-input text-xs uppercase"
                />
              </div>

              <div className="form-input-group">
                <label className="form-label">Số tín chỉ</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={creditHours}
                  onChange={(e) => setCreditHours(Number(e.target.value) || 3)}
                  className="form-input text-xs"
                />
              </div>
            </div>

            {/* Semester */}
            <div className="form-input-group">
              <label className="form-label">Học kỳ / Năm học</label>
              <input
                type="text"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                placeholder="VD: Học kỳ 1 - 2026"
                className="form-input text-xs"
              />
            </div>

            {/* Color Tag */}
            <div className="form-input-group">
              <label className="form-label">Màu định danh môn học</label>
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                {colorPresets.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColorHex(c)}
                    className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                      colorHex === c ? 'ring-2 ring-offset-2 ring-primary scale-110' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Chọn màu ${c}`}
                  />
                ))}
              </div>
            </div>

            {/* Description */}
            <div className="form-input-group">
              <label className="form-label">Ghi chú môn học (không bắt buộc)</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Thêm mô tả hoặc mục tiêu môn học..."
                rows={2}
                className="form-input text-xs resize-none"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="dms-modal-footer">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleResetAndClose}
              className="btn btn-secondary text-xs cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn btn-primary text-xs cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSubmitting ? (
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : isEditing ? (
                <Save size={15} />
              ) : (
                <Plus size={15} />
              )}
              <span>
                {isSubmitting
                  ? isEditing
                    ? 'Đang lưu...'
                    : 'Đang tạo...'
                  : isEditing
                    ? 'Lưu thay đổi'
                    : 'Tạo môn học'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
