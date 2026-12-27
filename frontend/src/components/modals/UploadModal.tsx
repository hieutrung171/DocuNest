'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  UploadCloud,
  FileText,
  AlertCircle,
  Clock,
  CheckCircle2,
  Plus,
  FolderPlus,
  Loader2,
} from 'lucide-react';
import type { Subject, Document } from '@/types';
import { documentsApi, subjectsApi } from '@/lib/api';
import { SUBJECT_PALETTE } from '@/lib/subjectColors';
import { useLanguage } from '@/contexts/LanguageContext';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  initialSubjectId?: string;
  initialFile?: File | null;
  initialFiles?: File[];
  onUploadSuccess: (newDocument: Document) => void;
  onSubjectCreated?: (newSubject: Subject) => void;
}

type FileUploadStatus = 'pending' | 'uploading' | 'done' | 'error';

interface QueuedFile {
  id: string;
  file: File;
  status: FileUploadStatus;
  error?: string;
}

const VALID_EXTENSIONS = ['pdf', 'docx', 'pptx', 'txt', 'md'];
const MAX_FILE_BYTES = 50 * 1024 * 1024;

export const UploadModal: React.FC<UploadModalProps> = ({
  isOpen,
  onClose,
  subjects,
  initialSubjectId,
  initialFile = null,
  initialFiles = [],
  onUploadSuccess,
  onSubjectCreated,
}) => {
  const { t, lang } = useLanguage();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    initialSubjectId && initialSubjectId !== 'all'
      ? initialSubjectId
      : subjects[0]?.id || ''
  );
  const [localSubjects, setLocalSubjects] = useState<Subject[]>(subjects);
  const [showCreateSubject, setShowCreateSubject] = useState(false);
  const [newSubjectTitle, setNewSubjectTitle] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState<string>(SUBJECT_PALETTE[0]);
  const [isCreatingSubject, setIsCreatingSubject] = useState(false);
  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const [documentTitle, setDocumentTitle] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync localSubjects with parent prop
  useEffect(() => {
    setLocalSubjects(subjects);
  }, [subjects]);

  // Sync selectedSubjectId when modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (
      initialSubjectId &&
      initialSubjectId !== 'all' &&
      subjects.some((s) => s.id === initialSubjectId)
    ) {
      setSelectedSubjectId(initialSubjectId);
    } else if (subjects.length > 0) {
      setSelectedSubjectId((prev) =>
        subjects.some((s) => s.id === prev) ? prev : subjects[0].id
      );
    } else {
      setSelectedSubjectId('');
    }
  }, [isOpen, initialSubjectId, subjects]);

  const handleQuickCreateSubject = async () => {
    const trimmed = newSubjectTitle.trim();
    if (!trimmed) {
      setErrorMsg(t('subjects.nameRequired'));
      return;
    }
    setErrorMsg(null);
    setIsCreatingSubject(true);
    try {
      const created = await subjectsApi.create({
        title: trimmed,
        color_hex: newSubjectColor,
      });
      setLocalSubjects((prev) =>
        prev.some((s) => s.id === created.id) ? prev : [created, ...prev]
      );
      setSelectedSubjectId(created.id);
      setNewSubjectTitle('');
      setShowCreateSubject(false);
      onSubjectCreated?.(created);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Could not create subject. Please try again.'
            : 'Không thể tạo môn học. Vui lòng thử lại.'
      );
    } finally {
      setIsCreatingSubject(false);
    }
  };

  const addFilesToQueue = (files: File[]) => {
    setErrorMsg(null);
    const errors: string[] = [];
    const accepted: QueuedFile[] = [];

    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (!ext || !VALID_EXTENSIONS.includes(ext)) {
        errors.push(
          lang === 'en'
            ? `"${file.name}": unsupported format (only PDF, DOCX, PPTX, TXT, MD).`
            : `"${file.name}": định dạng không hỗ trợ (chỉ hỗ trợ PDF, DOCX, PPTX, TXT, MD).`
        );
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        errors.push(
          lang === 'en'
            ? `"${file.name}": exceeds 50MB limit.`
            : `"${file.name}": vượt quá giới hạn 50MB.`
        );
        continue;
      }
      accepted.push({
        id: `${file.name}_${file.size}_${file.lastModified}_${Math.random().toString(36).slice(2, 6)}`,
        file,
        status: 'pending',
      });
    }

    if (errors.length > 0) {
      setErrorMsg(errors[0]);
    }

    if (accepted.length > 0) {
      setQueuedFiles((prev) => {
        const existingKeys = new Set(prev.map((q) => `${q.file.name}_${q.file.size}`));
        const deduped = accepted.filter(
          (item) => !existingKeys.has(`${item.file.name}_${item.file.size}`)
        );
        const next = [...prev, ...deduped];
        if (next.length === 1) {
          const only = next[0].file;
          const baseName =
            only.name.substring(0, only.name.lastIndexOf('.')) || only.name;
          setDocumentTitle(baseName);
        } else {
          setDocumentTitle('');
        }
        return next;
      });
    }
  };

  // Accept initial dropped file(s)
  useEffect(() => {
    if (!isOpen) return;
    const incoming = initialFiles.length > 0 ? initialFiles : initialFile ? [initialFile] : [];
    if (incoming.length > 0) {
      addFilesToQueue(incoming);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialFile, initialFiles]);

  if (!isOpen) return null;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFilesToQueue(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFilesToQueue(Array.from(e.target.files));
      e.target.value = '';
    }
  };

  const handleRemoveFile = (id: string) => {
    if (isUploading) return;
    setQueuedFiles((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 1) {
        const only = next[0].file;
        setDocumentTitle(
          only.name.substring(0, only.name.lastIndexOf('.')) || only.name
        );
      } else {
        setDocumentTitle('');
      }
      return next;
    });
  };

  const handleResetAndClose = () => {
    if (isUploading) return;
    setQueuedFiles([]);
    setDocumentTitle('');
    setIsUploading(false);
    setCompletedCount(0);
    setErrorMsg(null);
    setShowCreateSubject(false);
    setNewSubjectTitle('');
    onClose();
  };

  const handleStartUpload = async () => {
    setErrorMsg(null);
    if (queuedFiles.length === 0) {
      setErrorMsg(t('documents.selectFileError'));
      return;
    }
    if (!selectedSubjectId) {
      setErrorMsg(t('documents.selectSubjectError'));
      return;
    }

    setIsUploading(true);
    setCompletedCount(0);

    let failedCount = 0;
    const isSingle = queuedFiles.length === 1;

    for (let i = 0; i < queuedFiles.length; i++) {
      const item = queuedFiles[i];
      if (item.status === 'done') {
        setCompletedCount((prev) => prev + 1);
        continue;
      }

      setQueuedFiles((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'uploading', error: undefined } : q))
      );

      try {
        const customTitle = isSingle ? documentTitle.trim() || undefined : undefined;
        const uploadedDoc = await documentsApi.upload(
          item.file,
          selectedSubjectId,
          customTitle
        );
        setQueuedFiles((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: 'done' } : q))
        );
        setCompletedCount((prev) => prev + 1);
        onUploadSuccess(uploadedDoc);
      } catch (err: unknown) {
        failedCount += 1;
        const msg =
          err instanceof Error ? err.message : t('documents.uploadError');
        setQueuedFiles((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, status: 'error', error: msg } : q
          )
        );
      }
    }

    setIsUploading(false);

    if (failedCount === 0) {
      setTimeout(() => {
        setQueuedFiles([]);
        setDocumentTitle('');
        setCompletedCount(0);
        setErrorMsg(null);
        onClose();
      }, 450);
    } else {
      setErrorMsg(
        lang === 'en'
          ? `${failedCount} file(s) failed to upload. You can retry.`
          : `${failedCount} tệp tải lên thất bại. Bạn có thể bấm thử lại.`
      );
    }
  };

  const progressPercent =
    queuedFiles.length > 0
      ? Math.round((completedCount / queuedFiles.length) * 100)
      : 0;

  return (
    <div className="dms-modal-backdrop" onClick={handleResetAndClose}>
      <div className="dms-modal max-w-xl" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="dms-modal-header">
          <div>
            <h3 className="font-bold text-base text-text-primary">
              {t('documents.uploadTitle')}
            </h3>
            <p className="text-xs text-text-muted mt-0.5">
              {t('documents.uploadSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            disabled={isUploading}
            className="btn-icon p-1 text-text-muted hover:text-text-primary cursor-pointer disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="dms-modal-body space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-status-danger-bg border border-red-200 text-status-danger text-xs flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Subject Selection + Inline Quick Create */}
          <div className="form-input-group space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="form-label mb-0">{t('documents.selectSubject')}</label>
              {localSubjects.length > 0 && !isUploading && (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setShowCreateSubject((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 cursor-pointer transition-colors"
                >
                  <FolderPlus size={13} />
                  <span>
                    {showCreateSubject
                      ? t('common.cancel')
                      : lang === 'en'
                        ? 'New subject'
                        : 'Tạo môn mới'}
                  </span>
                </button>
              )}
            </div>

            {localSubjects.length > 0 && (
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                disabled={isUploading}
                className="w-full h-10 px-3 rounded-xl bg-slate-50/70 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700 text-xs font-medium text-slate-800 dark:text-zinc-100 focus:outline-none focus:bg-white dark:focus:bg-zinc-900 focus:border-sky-400 focus:ring-4 focus:ring-sky-500/10 cursor-pointer transition"
              >
                {localSubjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code ? `[${sub.code}] ` : ''}
                    {sub.title}
                  </option>
                ))}
              </select>
            )}

            {(localSubjects.length === 0 || showCreateSubject) && (
              <div className="rounded-xl border border-slate-200/80 dark:border-zinc-700/80 bg-slate-50/80 dark:bg-zinc-800/50 p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300">
                  <FolderPlus size={14} className="text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>
                    {localSubjects.length === 0
                      ? lang === 'en'
                        ? 'No subjects yet — create one right here to upload:'
                        : 'Chưa có môn học nào — tạo nhanh ngay tại đây để tải lên:'
                      : lang === 'en'
                        ? 'Quick create a new subject:'
                        : 'Tạo nhanh môn học mới:'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newSubjectTitle}
                    onChange={(e) => setNewSubjectTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleQuickCreateSubject();
                      }
                    }}
                    disabled={isCreatingSubject || isUploading}
                    placeholder={t('subjects.namePlaceholder')}
                    className="flex-1 h-9 px-3 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-700 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-400 focus:ring-4 focus:ring-sky-500/10 transition"
                  />
                  <button
                    type="button"
                    onClick={() => void handleQuickCreateSubject()}
                    disabled={isCreatingSubject || !newSubjectTitle.trim() || isUploading}
                    className="h-9 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-40 transition"
                  >
                    {isCreatingSubject ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Plus size={13} />
                    )}
                    <span>{t('subjects.createButton')}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {t('subjects.colorLabel')}:
                  </span>
                  <div className="flex items-center gap-1.5">
                    {SUBJECT_PALETTE.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setNewSubjectColor(hex)}
                        disabled={isCreatingSubject}
                        className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                          newSubjectColor === hex
                            ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-zinc-900 scale-110'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={hex}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Hidden Multi-file Input */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.doc,.pptx,.ppt,.txt,.md"
            onChange={handleFileSelect}
            className="hidden"
          />

          {/* Drag & Drop Area or File Queue */}
          {queuedFiles.length === 0 ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-fast flex flex-col items-center justify-center gap-2.5 ${
                isDragging
                  ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-500/10'
                  : 'border-slate-200 dark:border-zinc-700 hover:border-sky-400 dark:hover:border-sky-500/60 bg-slate-50/50 dark:bg-zinc-800/30'
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                <UploadCloud size={22} />
              </div>
              <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                {t('documents.dropzoneText')}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                {t('documents.dropzoneHint')}
              </p>
            </div>
          ) : (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`space-y-2 rounded-xl border p-2.5 transition-colors ${
                isDragging
                  ? 'border-cta bg-cta-subtle/40'
                  : 'border-border-default bg-canvas/40'
              }`}
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold text-text-secondary">
                  {lang === 'en'
                    ? `${queuedFiles.length} file(s) selected`
                    : `Đã chọn ${queuedFiles.length} tệp`}
                </span>
                {!isUploading && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>{lang === 'en' ? 'Add more files' : 'Thêm tệp'}</span>
                  </button>
                )}
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-0.5">
                {queuedFiles.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 bg-surface rounded-lg border border-border-subtle flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-primary-subtle text-primary flex items-center justify-center shrink-0">
                        {item.status === 'done' ? (
                          <CheckCircle2 size={16} className="text-emerald-600" />
                        ) : item.status === 'uploading' ? (
                          <Clock size={16} className="animate-spin text-cta" />
                        ) : item.status === 'error' ? (
                          <AlertCircle size={16} className="text-status-danger" />
                        ) : (
                          <FileText size={16} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-text-primary truncate">
                          {item.file.name}
                        </div>
                        <div className="text-[11px] text-text-muted flex items-center gap-2">
                          <span className="font-mono">
                            {(item.file.size / (1024 * 1024)).toFixed(2)} MB
                          </span>
                          {item.status === 'uploading' && (
                            <span className="text-cta font-medium">
                              {t('documents.uploading')}
                            </span>
                          )}
                          {item.status === 'done' && (
                            <span className="text-emerald-600 font-medium">
                              {lang === 'en' ? 'Uploaded' : 'Hoàn tất'}
                            </span>
                          )}
                          {item.status === 'error' && (
                            <span className="text-status-danger truncate">
                              {item.error}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {!isUploading && item.status !== 'done' && (
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(item.id)}
                        className="btn-icon p-1 text-text-muted hover:text-status-danger cursor-pointer shrink-0"
                        aria-label={t('common.delete')}
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Optional Custom Title (only when uploading a single file) */}
          {queuedFiles.length === 1 && (
            <div className="form-input-group">
              <label className="form-label">{t('documents.docTitleLabel')}</label>
              <input
                type="text"
                value={documentTitle}
                onChange={(e) => setDocumentTitle(e.target.value)}
                disabled={isUploading}
                placeholder={t('documents.docTitlePlaceholder')}
                className="form-input text-xs"
              />
            </div>
          )}

          {/* Batch Upload Progress */}
          {isUploading && (
            <div className="p-3.5 bg-primary-subtle/50 border border-primary-200 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-primary font-semibold flex items-center gap-1.5">
                  <Clock size={14} className="animate-spin text-cta" />
                  <span>
                    {lang === 'en'
                      ? `Uploading ${Math.min(completedCount + 1, queuedFiles.length)} / ${queuedFiles.length} file(s)...`
                      : `Đang tải lên ${Math.min(completedCount + 1, queuedFiles.length)} / ${queuedFiles.length} tệp...`}
                  </span>
                </span>
                <span className="font-mono text-text-primary font-bold">
                  {progressPercent}%
                </span>
              </div>

              <div className="w-full h-2 bg-border-default rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-normal rounded-full"
                  style={{ width: `${Math.max(progressPercent, 10)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="dms-modal-footer">
          <button
            type="button"
            onClick={handleResetAndClose}
            disabled={isUploading}
            className="h-9 px-4 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-40 transition"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={handleStartUpload}
            disabled={queuedFiles.length === 0 || !selectedSubjectId || isUploading}
            className="h-9 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-40 transition"
          >
            {isUploading ? (
              <>
                <Clock size={14} className="animate-spin" />
                <span>{t('documents.uploading')}</span>
              </>
            ) : (
              <>
                <UploadCloud size={14} />
                <span>
                  {queuedFiles.length > 1
                    ? lang === 'en'
                      ? `Upload ${queuedFiles.length} files`
                      : `Tải lên ${queuedFiles.length} tệp`
                    : t('documents.uploadButton')}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
