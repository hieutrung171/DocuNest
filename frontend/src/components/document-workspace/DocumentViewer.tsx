'use client';

import React, { useState, useRef } from 'react';
import { FloatingSelectionMenu } from './FloatingSelectionMenu';
import { FileText, Download, Eye, AlignLeft } from 'lucide-react';
import type { Document } from '@/types';

interface DocumentViewerProps {
  document: Document;
  extractedText?: string | null;
  targetPage?: number;
  onAskAIFromSelection: (text: string) => void;
  onCreateFlashcardFromSelection: (text: string) => void;
}

export const DocumentViewer: React.FC<DocumentViewerProps> = ({
  document,
  extractedText,
  onAskAIFromSelection,
  onCreateFlashcardFromSelection,
}) => {
  const isPdf = document.fileType === 'pdf' && Boolean(document.fileUrl);
  const [viewMode, setViewMode] = useState<'file' | 'text'>(isPdf ? 'file' : 'text');
  const [selectionPosition, setSelectionPosition] = useState<{ x: number; y: number } | null>(null);
  const [selectedText, setSelectedText] = useState('');
  const contentAreaRef = useRef<HTMLDivElement>(null);

  const handleMouseUp = () => {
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

  const paragraphs = (extractedText || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="relative w-full h-full flex flex-col bg-canvas overflow-hidden">
      {/* Compact Viewer Toolbar */}
      <div className="h-11 px-4 bg-surface border-b border-border-default flex items-center justify-between gap-3 shrink-0 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <FileText size={14} className="text-primary shrink-0" />
          <span className="font-medium text-text-primary truncate">{document.originalName}</span>
          {document.metadata?.pageCount && (
            <span className="text-[11px] text-text-muted shrink-0">
              • {document.metadata.pageCount} trang
            </span>
          )}
          {document.metadata?.wordCount !== undefined && (
            <span className="text-[11px] text-text-muted shrink-0 hidden sm:inline">
              • {document.metadata.wordCount.toLocaleString('vi-VN')} từ
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isPdf && (
            <div className="inline-flex rounded-md border border-border-default bg-canvas p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('file')}
                className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  viewMode === 'file'
                    ? 'bg-surface text-text-primary shadow-2xs'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                <Eye size={12} />
                <span>PDF gốc</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('text')}
                className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  viewMode === 'text'
                    ? 'bg-surface text-text-primary shadow-2xs'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                <AlignLeft size={12} />
                <span>Văn bản</span>
              </button>
            </div>
          )}

          {document.fileUrl && (
            <a
              href={document.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              download={document.originalName}
              className="px-2.5 py-1 rounded-md border border-border-default bg-surface hover:bg-canvas text-[11px] font-medium text-text-secondary hover:text-text-primary inline-flex items-center gap-1 transition-colors"
            >
              <Download size={12} />
              <span>Tải gốc</span>
            </a>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {viewMode === 'file' && isPdf ? (
        <div className="flex-1 w-full h-full bg-neutral-100">
          <iframe
            src={document.fileUrl}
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
          <div className="w-full max-w-[760px] bg-surface rounded-xl border border-border-default p-6 md:p-10 mb-8 text-text-primary leading-relaxed">
            <div className="pb-4 border-b border-border-subtle mb-6">
              <h2 className="text-lg font-semibold text-text-primary tracking-tight">
                {document.title}
              </h2>
              <p className="text-xs text-text-muted mt-1">
                Bôi đen bất kỳ đoạn văn bản nào bên dưới để hỏi AI hoặc tạo nhanh thẻ Flashcard.
              </p>
            </div>

            {paragraphs.length > 0 ? (
              <article className="space-y-4 text-sm text-text-secondary leading-relaxed whitespace-pre-wrap">
                {paragraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </article>
            ) : (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-medium text-text-primary">
                  Chưa có văn bản trích xuất cho tài liệu này
                </p>
                <p className="text-xs text-text-muted max-w-md mx-auto">
                  Tệp PDF dạng ảnh scan hoặc tệp không chứa lớp chữ không thể trích xuất văn bản tự động. Bạn vẫn có thể xem trực tiếp file gốc hoặc tải xuống.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Selection Context Menu */}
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
    </div>
  );
};
