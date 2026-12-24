'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, X, AlertCircle } from 'lucide-react';
import { FileTypeVisual } from '@/components/FileTypeVisual';
import { DocumentViewer } from '@/components/document-workspace/DocumentViewer';
import { useLanguage } from '@/contexts/LanguageContext';
import { documentsApi } from '@/lib/api';
import type { Citation, Document } from '@/types';

interface CitationPreviewModalProps {
  citation: Citation | null;
  onClose: () => void;
}

export const CitationPreviewModal: React.FC<CitationPreviewModalProps> = ({
  citation,
  onClose,
}) => {
  const { t } = useLanguage();
  const [doc, setDoc] = useState<Document | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Close on Escape
  useEffect(() => {
    if (!citation) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [citation, onClose]);

  // Load document metadata & extracted text for the cited document
  useEffect(() => {
    if (!citation) {
      setDoc(null);
      setExtractedText(null);
      setErrorMsg(null);
      return;
    }

    let active = true;
    setIsLoading(true);
    setErrorMsg(null);
    setDoc(null);
    setExtractedText(null);

    documentsApi
      .getById(citation.documentId)
      .then((docData) => {
        if (!active) return;
        setDoc(docData);
        setExtractedText(docData.extractedText ?? null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : t('chat.citationLoadError')
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [citation, t]);

  if (!citation) return null;

  const displayTitle = doc?.title || citation.documentTitle;
  const pageNumber = citation.pageNumber;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
    >
      <div
        className="w-[92vw] max-w-5xl h-[90vh] bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Crisp Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0 bg-white dark:bg-zinc-900">
          <div className="flex items-center gap-3 min-w-0">
            <FileTypeVisual fileType={doc?.fileType || 'pdf'} size="sm" />
            <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
              <h2
                className="text-sm sm:text-base font-semibold text-slate-900 dark:text-zinc-100 truncate max-w-[55vw] sm:max-w-[460px]"
                title={displayTitle}
              >
                {displayTitle}
              </h2>
              {pageNumber ? (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold tabular-nums bg-sky-50 text-sky-700 border border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25 shrink-0">
                  {t('chat.citationModalPage', { page: pageNumber })}
                </span>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:text-zinc-500 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Full-Height Document Focus Body */}
        <div className="flex-1 min-h-0 overflow-hidden bg-slate-50 dark:bg-zinc-950">
          {isLoading ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2.5 text-slate-500 dark:text-zinc-400 text-sm">
              <Loader2 size={22} className="animate-spin text-sky-500" />
              <span>{t('common.loading')}</span>
            </div>
          ) : errorMsg || !doc ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center">
                <AlertCircle size={20} />
              </div>
              <p className="text-sm font-medium text-slate-700 dark:text-zinc-200 max-w-md">
                {errorMsg || t('chat.citationLoadError')}
              </p>
            </div>
          ) : (
            <DocumentViewer
              document={doc}
              extractedText={extractedText}
              targetPage={pageNumber}
              hideToolbar
              disableSelectionMenu
              isReadOnlyViewer
              onAskAIFromSelection={() => {}}
              onCreateFlashcardFromSelection={() => {}}
            />
          )}
        </div>
      </div>
    </div>
  );
};
