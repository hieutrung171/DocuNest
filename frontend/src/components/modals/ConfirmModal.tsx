'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, Clock, Info, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  variant = 'danger',
  isLoading = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onCancel]);

  if (!isOpen) return null;

  const isDanger = variant === 'danger';

  return (
    <div
      className="dms-modal-backdrop"
      onClick={() => !isLoading && onCancel()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="dms-modal max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="dms-modal-header">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isDanger
                  ? 'bg-status-danger-bg text-status-danger'
                  : 'bg-primary-subtle text-primary'
              }`}
            >
              {isDanger ? <AlertTriangle size={18} /> : <Info size={18} />}
            </div>
            <h3
              id="confirm-modal-title"
              className="font-bold text-sm sm:text-base text-text-primary"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="btn-icon p-1 text-text-muted hover:text-text-primary cursor-pointer disabled:opacity-50"
            aria-label="Đóng hộp thoại"
          >
            <X size={18} />
          </button>
        </div>

        <div className="dms-modal-body">
          <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
            {description}
          </p>
        </div>

        <div className="dms-modal-footer">
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="btn btn-secondary text-xs cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            className={`btn text-xs cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50 ${
              isDanger ? 'btn-danger' : 'btn-primary'
            }`}
          >
            {isLoading && <Clock size={14} className="animate-spin" />}
            <span>{isLoading ? 'Đang xử lý...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
