'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      window.setTimeout(() => {
        removeToast(id);
      }, 3500);
    },
    [removeToast],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Toast Container */}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[800] flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] sm:w-auto pointer-events-none"
      >
        {toasts.map((toast) => {
          const styleMap: Record<ToastType, { wrapper: string; icon: React.ReactNode }> = {
            success: {
              wrapper:
                'bg-surface border-emerald-200 dark:border-emerald-800 text-text-primary shadow-lg',
              icon: <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />,
            },
            error: {
              wrapper:
                'bg-surface border-red-200 dark:border-red-900 text-text-primary shadow-lg',
              icon: <AlertCircle size={16} className="text-status-danger shrink-0" />,
            },
            info: {
              wrapper:
                'bg-surface border-primary-200 dark:border-primary-800 text-text-primary shadow-lg',
              icon: <Info size={16} className="text-primary shrink-0" />,
            },
          };

          const current = styleMap[toast.type];
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs font-medium animate-in fade-in slide-in-from-right duration-fast ${current.wrapper}`}
            >
              {current.icon}
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="p-0.5 rounded text-text-muted hover:text-text-primary cursor-pointer"
                aria-label="Đóng thông báo"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
