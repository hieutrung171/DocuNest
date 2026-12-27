'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { X, Plus, FolderPlus, AlertCircle, Save, Check, Loader2 } from 'lucide-react';
import type { Subject } from '@/types';
import { subjectsApi } from '@/lib/api';
import { SUBJECT_PALETTE, getSubjectColor } from '@/lib/subjectColors';
import { useLanguage } from '@/contexts/LanguageContext';

interface CreateSubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateSubject: (newSubject: Subject) => void;
  editingSubject?: Subject | null;
  onUpdateSubject?: (updatedSubject: Subject) => void;
}

const colorPresets: readonly string[] = SUBJECT_PALETTE;

const inputClass =
  'w-full h-10 px-3.5 rounded-xl bg-slate-50/70 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/80 text-[13px] text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-sky-400 dark:focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 transition';

const labelClass =
  'block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5';

export const CreateSubjectModal: React.FC<CreateSubjectModalProps> = ({
  isOpen,
  onClose,
  onCreateSubject,
  editingSubject = null,
  onUpdateSubject,
}) => {
  const { t, lang } = useLanguage();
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
      setColorHex(getSubjectColor(editingSubject));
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
      setErrorMsg(t('subjects.nameRequired'));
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
        setErrorMsg(
          lang === 'en'
            ? 'Could not save subject. Please check your connection.'
            : 'Không thể lưu môn học. Vui lòng kiểm tra lại kết nối.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px]"
      onClick={handleResetAndClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="subject-modal-title"
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-white/[0.08] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 flex items-start justify-between gap-4 border-b border-slate-100 dark:border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors"
              style={{
                backgroundColor: `${colorHex}18`,
                color: colorHex,
              }}
            >
              <FolderPlus size={19} />
            </div>
            <div>
              <h3
                id="subject-modal-title"
                className="font-semibold text-[15px] tracking-tight text-slate-900 dark:text-zinc-100"
              >
                {isEditing ? t('subjects.editTitle') : t('subjects.createTitle')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                {lang === 'en'
                  ? 'Organize documents, notes, and mock exams by course.'
                  : 'Gom tài liệu, ghi chú và đề thi thử gọn theo từng học phần.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            disabled={isSubmitting}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer transition disabled:opacity-40"
            aria-label={t('common.close')}
          >
            <X size={17} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-5 space-y-4">
            {errorMsg && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Subject Title */}
            <div>
              <label className={labelClass}>{t('subjects.nameLabel')}</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('subjects.namePlaceholder')}
                className={inputClass}
                autoFocus
              />
            </div>

            {/* Code + Semester + Credits (1 balanced row) */}
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-5">
                <label className={labelClass}>{t('subjects.codeLabel')}</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={t('subjects.codePlaceholder')}
                  className={`${inputClass} uppercase`}
                />
              </div>

              <div className="col-span-4">
                <label className={labelClass}>{t('subjects.semesterLabel')}</label>
                <input
                  type="text"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  placeholder={t('subjects.semesterPlaceholder')}
                  className={inputClass}
                />
              </div>

              <div className="col-span-3">
                <label className={labelClass}>{t('subjects.creditsLabel')}</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={creditHours}
                  onChange={(e) => setCreditHours(Number(e.target.value) || 3)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>

            {/* Color Picker + Live Tag Preview */}
            <div>
              <label className={labelClass}>{t('subjects.colorLabel')}</label>
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/70 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  {colorPresets.map((c) => {
                    const isActive = colorHex === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColorHex(c)}
                        className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                          isActive
                            ? 'scale-110 ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-zinc-900'
                            : 'opacity-80 hover:opacity-100 hover:scale-105'
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label={c}
                      >
                        {isActive && <Check size={13} className="text-white stroke-[2.8]" />}
                      </button>
                    );
                  })}
                </div>

                {/* Subtle Live Preview Chip */}
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-700/80 max-w-[200px]">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: colorHex }}
                  />
                  <span className="text-xs font-medium text-slate-700 dark:text-zinc-200 truncate">
                    {title.trim() || (lang === 'en' ? 'Subject preview' : 'Xem trước môn')}
                  </span>
                  {code.trim() && (
                    <span className="text-[10px] font-semibold uppercase text-slate-400 dark:text-zinc-500 shrink-0">
                      {code.trim()}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <label className={labelClass}>{t('subjects.descriptionLabel')}</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('subjects.descriptionPlaceholder')}
                rows={2}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50/70 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/80 text-[13px] text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-sky-400 dark:focus:border-sky-500 focus:ring-4 focus:ring-sky-500/10 resize-none transition"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-slate-50/70 dark:bg-zinc-800/40 border-t border-slate-200/70 dark:border-white/[0.06] flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleResetAndClose}
              className="h-9 px-4 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-40 transition"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !title.trim()}
              className="h-9 px-4 rounded-xl bg-gradient-to-b from-slate-800 to-slate-950 hover:from-slate-700 hover:to-slate-900 text-white dark:from-white dark:to-slate-100 dark:hover:from-slate-50 dark:hover:to-slate-200 dark:text-slate-950 text-xs font-semibold shadow-sm cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-40 transition"
            >
              {isSubmitting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : isEditing ? (
                <Save size={14} />
              ) : (
                <Plus size={14} />
              )}
              <span>
                {isSubmitting
                  ? isEditing
                    ? t('subjects.updating')
                    : t('subjects.creating')
                  : isEditing
                    ? t('subjects.updateButton')
                    : t('subjects.createButton')}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
