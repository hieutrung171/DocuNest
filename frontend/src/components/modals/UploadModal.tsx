'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  UploadCloud,
  FileText,
  AlertCircle,
  Clock,
} from 'lucide-react';
import type { Subject, Document } from '@/types';
import { documentsApi } from '@/lib/api';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  initialSubjectId?: string;
  initialFile?: File | null;
  onUploadSuccess: (newDocument: Document) => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({
  isOpen,
  onClose,
  subjects,
  initialSubjectId,
  initialFile = null,
  onUploadSuccess,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    initialSubjectId && initialSubjectId !== 'all'
      ? initialSubjectId
      : subjects[0]?.id || ''
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documentTitle, setDocumentTitle] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Upload & AI simulation states
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState<
    'idle' | 'uploading' | 'extracting' | 'summarizing' | 'embedding' | 'ready'
  >('idle');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync selectedSubjectId and optional dropped initialFile when modal opens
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
        subjects.some((s) => s.id === prev) ? prev : subjects[0].id,
      );
    }
  }, [isOpen, initialSubjectId, subjects]);

  useEffect(() => {
    if (!isOpen || !initialFile) return;
    setErrorMsg(null);
    const validExtensions = ['pdf', 'docx', 'pptx', 'txt', 'md'];
    const ext = initialFile.name.split('.').pop()?.toLowerCase();
    if (!ext || !validExtensions.includes(ext)) {
      setErrorMsg('Định dạng tệp không được hỗ trợ. Vui lòng chọn tệp .PDF, .DOCX, .PPTX, .TXT hoặc .MD.');
      return;
    }
    if (initialFile.size > 50 * 1024 * 1024) {
      setErrorMsg('Dung lượng tệp vượt quá giới hạn 50MB.');
      return;
    }
    setSelectedFile(initialFile);
    const baseName = initialFile.name.substring(0, initialFile.name.lastIndexOf('.')) || initialFile.name;
    setDocumentTitle(baseName);
  }, [isOpen, initialFile]);

  if (!isOpen) return null;

  const validateAndSetFile = (file: File) => {
    setErrorMsg(null);
    const validExtensions = ['pdf', 'docx', 'pptx', 'txt', 'md'];
    const ext = file.name.split('.').pop()?.toLowerCase();

    if (!ext || !validExtensions.includes(ext)) {
      setErrorMsg('Định dạng tệp không được hỗ trợ. Vui lòng chọn tệp .PDF, .DOCX, .PPTX, .TXT hoặc .MD.');
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setErrorMsg('Dung lượng tệp vượt quá giới hạn 50MB.');
      return;
    }

    setSelectedFile(file);
    if (!documentTitle) {
      const baseName = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
      setDocumentTitle(baseName);
    }
  };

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
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const handleStartUpload = async () => {
    setErrorMsg(null);
    if (!selectedFile) {
      setErrorMsg('Vui lòng chọn một tệp tài liệu để tải lên.');
      return;
    }
    if (!selectedSubjectId) {
      setErrorMsg('Vui lòng tạo hoặc chọn một môn học trước khi tải tài liệu lên.');
      return;
    }

    try {
      setIsUploading(true);
      setCurrentStep('uploading');
      setUploadProgress(35);

      const uploadedDoc = await documentsApi.upload(
        selectedFile,
        selectedSubjectId,
        documentTitle.trim() || undefined
      );

      setUploadProgress(100);
      setCurrentStep('ready');
      onUploadSuccess(uploadedDoc);

      setTimeout(() => {
        handleResetAndClose();
      }, 500);
    } catch (err: unknown) {
      setIsUploading(false);
      setCurrentStep('idle');
      setUploadProgress(0);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể tải lên tài liệu. Vui lòng kiểm tra kết nối máy chủ.'
      );
    }
  };

  const handleResetAndClose = () => {
    if (isUploading) return;
    setSelectedFile(null);
    setDocumentTitle('');
    setIsUploading(false);
    setUploadProgress(0);
    setCurrentStep('idle');
    setErrorMsg(null);
    onClose();
  };

  return (
    <div className="dms-modal-backdrop" onClick={handleResetAndClose}>
      <div className="dms-modal max-w-lg" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="dms-modal-header">
          <div>
            <h3 className="font-bold text-base text-text-primary">Tải lên tài liệu học tập</h3>
            <p className="text-xs text-text-muted mt-0.5">
              AI sẽ tự động đọc, trích xuất OCR, tạo tóm tắt và sinh ngân hàng câu hỏi
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            className="btn-icon p-1 text-text-muted hover:text-text-primary cursor-pointer"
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

          {/* Subject Selection */}
          <div className="form-input-group">
            <label className="form-label">Chọn môn học</label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              disabled={isUploading}
              className="form-input text-xs cursor-pointer font-medium"
            >
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.code ? `[${sub.code}] ` : ''}{sub.title}
                </option>
              ))}
            </select>
          </div>

          {/* Drag & Drop Area */}
          {!selectedFile ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-fast flex flex-col items-center justify-center gap-2.5 ${
                isDragging
                  ? 'border-cta bg-cta-subtle'
                  : 'border-border-default hover:border-primary-400 bg-canvas/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.doc,.pptx,.ppt,.txt,.md"
                onChange={handleFileSelect}
                className="hidden"
              />
              <div className="w-12 h-12 rounded-full bg-primary-subtle text-primary flex items-center justify-center">
                <UploadCloud size={24} />
              </div>
              <div className="text-xs font-semibold text-text-primary">
                Kéo thả file vào đây hoặc <span className="text-primary underline">chọn tệp từ máy</span>
              </div>
              <p className="text-[11px] text-text-muted">
                Hỗ trợ PDF, Word (DOCX), PowerPoint (PPTX) tối đa 50MB
              </p>
            </div>
          ) : (
            <div className="p-3.5 bg-canvas rounded-xl border border-border-default flex items-center justify-between">
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="w-10 h-10 rounded-lg bg-primary-subtle text-primary flex items-center justify-center shrink-0">
                  <FileText size={22} />
                </div>
                <div className="truncate">
                  <div className="text-xs font-semibold text-text-primary truncate">
                    {selectedFile.name}
                  </div>
                  <div className="text-[11px] text-text-muted font-mono">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                  </div>
                </div>
              </div>

              {!isUploading && (
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  className="btn-icon p-1 text-text-muted hover:text-status-danger cursor-pointer"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          )}

          {/* Document Title Input */}
          {selectedFile && (
            <div className="form-input-group">
              <label className="form-label">Tên hiển thị tài liệu</label>
              <input
                type="text"
                value={documentTitle}
                onChange={(e) => setDocumentTitle(e.target.value)}
                disabled={isUploading}
                placeholder="Nhập tên tài liệu..."
                className="form-input text-xs"
              />
            </div>
          )}

          {/* Upload Progress & AI Processing Stage */}
          {isUploading && (
            <div className="p-4 bg-primary-subtle/50 border border-primary-200 rounded-xl space-y-3">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-primary font-semibold flex items-center gap-1.5">
                  <Clock size={14} className="animate-spin text-cta" />
                  {currentStep === 'uploading' && 'Đang tải lên máy chủ...'}
                  {currentStep === 'extracting' && 'AI trích xuất OCR văn bản...'}
                  {currentStep === 'summarizing' && 'Tạo tóm tắt và khái niệm chính...'}
                  {currentStep === 'embedding' && 'Tính toán Vector Indexing RAG...'}
                  {currentStep === 'ready' && 'Hoàn tất! Sẵn sàng sử dụng'}
                </span>
                <span className="font-mono text-text-primary font-bold">{uploadProgress}%</span>
              </div>

              {/* Progress bar */}
              <div className="w-full h-2 bg-border-default rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-normal rounded-full"
                  style={{ width: `${uploadProgress}%` }}
                ></div>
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
            className="btn btn-secondary text-xs cursor-pointer"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={handleStartUpload}
            disabled={!selectedFile || isUploading}
            className="btn btn-cta text-xs cursor-pointer inline-flex items-center gap-1.5"
          >
            {isUploading ? (
              <>
                <Clock size={14} className="animate-spin" />
                <span>Đang xử lý...</span>
              </>
            ) : (
              <>
                <UploadCloud size={14} />
                <span>Bắt đầu phân tích AI</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
