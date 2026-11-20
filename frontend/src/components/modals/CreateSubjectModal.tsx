import React, { useState } from 'react';
import { X, Plus, FolderPlus, AlertCircle } from 'lucide-react';
import type { Subject } from '@/types';

interface CreateSubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateSubject: (newSubject: Subject) => void;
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
}) => {
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [semester, setSemester] = useState('Học kỳ 1 - 2026');
  const [creditHours, setCreditHours] = useState<number>(3);
  const [description, setDescription] = useState('');
  const [colorHex, setColorHex] = useState(colorPresets[0]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Vui lòng nhập tên môn học.');
      return;
    }

    const newSubject: Subject = {
      id: `subj_${Date.now()}`,
      title: title.trim(),
      code: code.trim().toUpperCase(),
      description: description.trim() || undefined,
      semester,
      creditHours,
      colorHex,
      totalDocuments: 0,
      totalQuizzes: 0,
      totalFlashcards: 0,
      status: 'active',
      userId: 'user_default',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onCreateSubject(newSubject);
    handleResetAndClose();
  };

  const handleResetAndClose = () => {
    setTitle('');
    setCode('');
    setDescription('');
    setColorHex(colorPresets[0]);
    setErrorMsg(null);
    onClose();
  };

  return (
    <div className="dms-modal-backdrop" onClick={handleResetAndClose}>
      <div className="dms-modal max-w-md" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="dms-modal-header">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary-subtle text-primary flex items-center justify-center">
              <FolderPlus size={18} />
            </div>
            <div>
              <h3 className="font-bold text-base text-text-primary">Tạo môn học mới</h3>
              <p className="text-xs text-text-muted">Tổ chức tài liệu bài giảng và ôn tập theo học phần</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            className="btn-icon p-1 text-text-muted hover:text-text-primary cursor-pointer"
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
                  onChange={(e) => setCreditHours(Number(e.target.value))}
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
              onClick={handleResetAndClose}
              className="btn btn-secondary text-xs cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="btn btn-primary text-xs cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus size={15} />
              <span>Tạo môn học</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
