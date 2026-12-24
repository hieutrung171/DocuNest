'use client';

import React, { useState, useRef } from 'react';
import { FloatingSelectionMenu } from './FloatingSelectionMenu';
import { RichText } from '@/components/common/RichText';
import { FileText, Download, Eye, AlignLeft, ScanText, Clock, Sparkles } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Document } from '@/types';

interface DocumentViewerProps {
  document: Document;
  extractedText?: string | null;
  targetPage?: number;
  isOcrLoading?: boolean;
  isReadOnlyViewer?: boolean;
  hidePdfToolbar?: boolean;
  compactToolbar?: boolean;
  hideFilename?: boolean;
  hideToolbar?: boolean;
  controlledViewMode?: 'file' | 'text';
  disableSelectionMenu?: boolean;
  onRunOcr?: () => void;
  onAskAIFromSelection: (text: string) => void;
  onCreateFlashcardFromSelection: (text: string) => void;
}

export const DocumentViewer: React.FC<DocumentViewerProps> = ({
  document,
  extractedText,
  targetPage,
  isOcrLoading = false,
  isReadOnlyViewer = false,
  hidePdfToolbar = false,
  compactToolbar = false,
  hideFilename = false,
  hideToolbar = false,
  controlledViewMode,
  disableSelectionMenu = false,
  onRunOcr,
  onAskAIFromSelection,
  onCreateFlashcardFromSelection,
}) => {
  const { lang } = useLanguage();
  const isPdf = document.fileType === 'pdf' && Boolean(document.fileUrl);
  const [internalViewMode, setInternalViewMode] = useState<'file' | 'text'>(isPdf ? 'file' : 'text');
  const viewMode = controlledViewMode ?? internalViewMode;
  const setViewMode = setInternalViewMode;
  const [selectionPosition, setSelectionPosition] = useState<{ x: number; y: number } | null>(null);
  const [selectedText, setSelectedText] = useState('');
  const contentAreaRef = useRef<HTMLDivElement>(null);

  const isExtracting = isOcrLoading || document.aiStatus === 'extracting';
  const pageCount = document.metadata?.pageCount ?? 0;
  const wordCount = document.metadata?.wordCount ?? 0;
  const isLikelyScanned =
    isPdf &&
    (!extractedText ||
      (pageCount > 0 ? wordCount / pageCount < 25 : wordCount < 30));

  const handleMouseUp = () => {
    if (isReadOnlyViewer || disableSelectionMenu) {
      setSelectionPosition(null);
      setSelectedText('');
      return;
    }
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.toString().trim()) {
      setSelectionPosition(null);
      setSelectedText('');
      return;
    }

    const text = selection.toString().trim();
    if (text.length > 3) {
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setSelectedText(text);
      setSelectionPosition({
        x: rect.left + rect.width / 2,
        y: rect.top,
      });
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-canvas overflow-hidden">
      {/* Compact Viewer Toolbar */}
      {!hideToolbar && (
      <div
        className={`${
          compactToolbar ? 'h-11 gap-2' : 'h-11'
        } px-4 bg-surface border-b border-border-default flex items-center justify-between gap-3 shrink-0 text-xs`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {hideFilename ? (
            (() => {
              const metaParts: string[] = [];
              if (document.metadata?.pageCount) {
                metaParts.push(
                  `${document.metadata.pageCount} ${lang === 'en' ? 'pages' : 'trang'}`
                );
              }
              if (document.metadata?.wordCount !== undefined) {
                metaParts.push(
                  `${document.metadata.wordCount.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')} ${lang === 'en' ? 'words' : 'từ'}`
                );
              }
              return metaParts.length > 0 ? (
                <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums truncate">
                  {metaParts.join(' · ')}
                </span>
              ) : null;
            })()
          ) : (
            <>
              <FileText size={14} className="text-zinc-400 shrink-0" />
              <span className="font-medium text-text-primary truncate">{document.originalName}</span>
              {document.metadata?.pageCount && (
                <span className="text-[11px] text-text-muted shrink-0">
                  • {document.metadata.pageCount} {lang === 'en' ? 'pages' : 'trang'}
                </span>
              )}
              {document.metadata?.wordCount !== undefined && (
                <span className="text-[11px] text-text-muted shrink-0 hidden sm:inline">
                  • {document.metadata.wordCount.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}{' '}
                  {lang === 'en' ? 'words' : 'từ'}
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isPdf && onRunOcr && (
            <button
              type="button"
              disabled={isExtracting}
              onClick={() => {
                setViewMode('text');
                onRunOcr();
              }}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                isLikelyScanned
                  ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100'
                  : 'border-border-default bg-surface hover:bg-canvas text-text-secondary hover:text-primary'
              }`}
              title={lang === 'en' ? 'Extract text and formulas' : 'Đọc chữ và công thức'}
            >
              {isExtracting ? (
                <Clock size={12} className="animate-spin" />
              ) : (
                <ScanText size={12} />
              )}
              <span className="hidden sm:inline">
                {isExtracting ? (lang === 'en' ? 'Scanning…' : 'Đang quét…') : 'OCR'}
              </span>
            </button>
          )}

          {isPdf && (
            <div className="inline-flex rounded-md border border-border-default bg-canvas p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('file')}
                className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  viewMode === 'file'
                    ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 shadow-xs'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                <Eye size={12} />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('text')}
                className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  viewMode === 'text'
                    ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 shadow-xs'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                <AlignLeft size={12} />
                <span>{lang === 'en' ? 'Text' : 'Văn bản'}</span>
              </button>
            </div>
          )}

          {document.fileUrl && !isReadOnlyViewer && (
            <a
              href={document.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              download={document.originalName}
              aria-label={lang === 'en' ? 'Download' : 'Tải xuống'}
              className="px-2.5 py-1 rounded-md border border-border-default bg-surface hover:bg-canvas text-[11px] font-medium text-text-secondary hover:text-text-primary inline-flex items-center gap-1 transition-colors"
            >
              <Download size={12} />
              <span className="hidden sm:inline">{lang === 'en' ? 'Download' : 'Tải xuống'}</span>
            </a>
          )}
        </div>
      </div>
      )}

      {/* Main Content Area */}
      {viewMode === 'file' && isPdf ? (
        <div className="flex-1 w-full h-full bg-neutral-100 dark:bg-zinc-950">
          <iframe
            key={`${targetPage ? `pdf-page-${targetPage}` : 'pdf-default'}-${isReadOnlyViewer || hidePdfToolbar ? 'notb' : 'tb'}`}
            src={(() => {
              const hashParts: string[] = [];
              if (targetPage) hashParts.push(`page=${targetPage}`);
              if (isReadOnlyViewer || hidePdfToolbar) {
                hashParts.push('toolbar=0', 'navpanes=0');
              }
              return hashParts.length > 0
                ? `${document.fileUrl}#${hashParts.join('&')}`
                : document.fileUrl;
            })()}
            title={document.title}
            className="w-full h-full border-0"
          />
        </div>
      ) : (
        <div
          ref={contentAreaRef}
          onMouseUp={handleMouseUp}
          className="flex-1 h-full overflow-y-auto p-4 md:p-8 flex flex-col items-center select-text"
        >
          <div className="w-full max-w-4xl bg-surface rounded-xl border border-border-default p-6 md:p-10 mb-8 text-text-primary leading-relaxed space-y-5">
            <div className="pb-4 border-b border-border-subtle">
              <h2 className="text-lg font-semibold text-text-primary tracking-tight">
                {document.title}
              </h2>
              {!isReadOnlyViewer && !disableSelectionMenu && (
                <p className="text-xs text-text-muted mt-1">
                  {lang === 'en' ? 'Select text to ask a question or create a flashcard.' : 'Chọn văn bản để đặt câu hỏi hoặc tạo thẻ ghi nhớ.'}
                </p>
              )}
            </div>

            {/* Banner gợi ý OCR cho PDF scan / ít chữ */}
            {isPdf && (isLikelyScanned || isExtracting) && onRunOcr && (
              <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Sparkles size={16} className="text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <div className="font-semibold text-amber-900 dark:text-amber-200">
                      {isExtracting
                        ? (lang === 'en' ? 'Scanning the PDF…' : 'AI đang quét OCR toàn bộ trang PDF scan...')
                        : (lang === 'en' ? 'This PDF contains little selectable text.' : 'Phát hiện tệp PDF có ít lớp chữ (dạng ảnh scan hoặc chứa nhiều ảnh công thức)')}
                    </div>
                    <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                      {isExtracting
                        ? (lang === 'en' ? 'Extracted text will appear here when scanning finishes.' : 'Hệ thống đang chuyển đổi nội dung và công thức sang văn bản. Trang sẽ tự cập nhật khi xong.')
                        : (lang === 'en' ? 'Run OCR to extract text and formulas.' : 'Bấm Quét OCR để Gemini AI đọc toàn bộ chữ và công thức LaTeX, giúp Tóm tắt / Quiz / Hỏi đáp chính xác.')}
                    </p>
                  </div>
                </div>
                {!isExtracting && (
                  <button
                    type="button"
                    onClick={onRunOcr}
                    className="btn btn-cta py-1.5 px-3 text-xs shrink-0 cursor-pointer"
                  >
                    <ScanText size={14} />
                    <span>{lang === 'en' ? 'Run OCR' : 'Quét OCR'}</span>
                  </button>
                )}
              </div>
            )}

            {extractedText && extractedText.trim().length > 0 ? (
              <article className="text-sm text-text-secondary leading-relaxed">
                <RichText content={extractedText} />
              </article>
            ) : (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-medium text-text-primary">
                  {isExtracting
                    ? (lang === 'en' ? 'Extracting text…' : 'Đang trích xuất nội dung từ ảnh scan...')
                    : (lang === 'en' ? 'No extracted text is available.' : 'Chưa có văn bản trích xuất cho tài liệu này')}
                </p>
                <p className="text-xs text-text-muted max-w-md mx-auto">
                  {isPdf
                    ? (lang === 'en' ? 'Run OCR to read this scanned PDF.' : 'Tệp PDF dạng ảnh scan không có lớp chữ sẵn. Hãy bấm nút "Quét OCR bằng AI" ở trên để đọc nội dung.')
                    : isReadOnlyViewer
                      ? (lang === 'en' ? 'Automatic extraction is unavailable.' : 'Không thể trích xuất văn bản tự động từ tệp này.')
                      : (lang === 'en' ? 'Automatic extraction is unavailable. You can download the original file.' : 'Không thể trích xuất văn bản tự động từ tệp này. Bạn vẫn có thể tải tệp gốc về máy.')}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Selection Context Menu (disabled in View-only mode) */}
      {!isReadOnlyViewer && (
        <FloatingSelectionMenu
          position={selectionPosition}
          selectedText={selectedText}
          onAskAI={(text) => {
            onAskAIFromSelection(text);
            setSelectionPosition(null);
          }}
          onCreateFlashcard={(text) => {
            onCreateFlashcardFromSelection(text);
            setSelectionPosition(null);
          }}
          onClose={() => setSelectionPosition(null)}
        />
      )}
    </div>
  );
};
