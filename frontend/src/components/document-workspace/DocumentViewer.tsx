import React, { useState, useEffect, useRef } from 'react';
import { ViewerToolbar } from './ViewerToolbar';
import { FloatingSelectionMenu } from './FloatingSelectionMenu';
import { FileText, Bookmark, ChevronRight } from 'lucide-react';
import type { Document } from '@/types';

interface DocumentViewerProps {
  document: Document;
  targetPage?: number;
  onAskAIFromSelection: (text: string) => void;
  onCreateFlashcardFromSelection: (text: string) => void;
}

export const DocumentViewer: React.FC<DocumentViewerProps> = ({
  document,
  targetPage,
  onAskAIFromSelection,
  onCreateFlashcardFromSelection,
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [selectionPosition, setSelectionPosition] = useState<{ x: number; y: number } | null>(null);
  const [selectedText, setSelectedText] = useState('');
  const contentAreaRef = useRef<HTMLDivElement>(null);

  const totalPages = document.metadata?.pageCount || 42;

  // React to jump to page from Citation badge
  useEffect(() => {
    if (targetPage && targetPage >= 1 && targetPage <= totalPages) {
      setCurrentPage(targetPage);
      // Scroll page into view with highlight effect
      const pageEl = window.document.getElementById(`doc-page-${targetPage}`);
      if (pageEl) {
        pageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        pageEl.classList.add('ring-4', 'ring-primary-400');
        setTimeout(() => {
          pageEl.classList.remove('ring-4', 'ring-primary-400');
        }, 1800);
      }
    }
  }, [targetPage, totalPages]);

  // Handle text selection for floating menu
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

  const tableOfContents = document.metadata?.tableOfContents || [
    { title: '1. Khái niệm và Bài toán Sắp xếp', page: 1, level: 1 },
    { title: '2. Thuật toán QuickSort (Sắp xếp nhanh)', page: 4, level: 1 },
    { title: '2.1. Phân hoạch Hoare và Lomuto', page: 6, level: 2 },
    { title: '2.2. Phân tích độ phức tạp thời gian O(n log n)', page: 9, level: 2 },
    { title: '3. Thuật toán MergeSort (Trộn)', page: 14, level: 1 },
    { title: '4. Thuật toán Tìm kiếm Nhị phân (Binary Search)', page: 24, level: 1 },
    { title: '5. So sánh hiệu năng thực nghiệm', page: 35, level: 1 },
  ];

  return (
    <div className="relative w-full h-full flex flex-col bg-canvas overflow-hidden">
      {/* 1. Top Viewer Toolbar */}
      <ViewerToolbar
        currentPage={currentPage}
        totalPages={totalPages}
        zoom={zoom}
        isTocOpen={isTocOpen}
        onPageChange={setCurrentPage}
        onZoomChange={setZoom}
        onToggleToc={() => setIsTocOpen(!isTocOpen)}
      />

      {/* 2. Main Content + Collapsible TOC Area */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Table of Contents Drawer */}
        {isTocOpen && (
          <aside className="w-64 h-full bg-surface border-r border-border-default overflow-y-auto p-3 text-xs z-20 shrink-0 animate-in slide-in-from-left duration-fast shadow-md">
            <div className="font-bold uppercase tracking-wider text-text-muted mb-2.5 px-2 flex items-center gap-1.5">
              <Bookmark size={14} className="text-primary" />
              <span>Mục lục tài liệu</span>
            </div>
            <div className="space-y-1">
              {tableOfContents.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setCurrentPage(item.page);
                    setIsTocOpen(false);
                  }}
                  className={`w-full text-left py-1.5 px-2 rounded-md hover:bg-canvas cursor-pointer flex items-center justify-between transition-colors ${
                    item.level === 2 ? 'pl-5 text-text-secondary text-[11px]' : 'font-medium text-text-primary'
                  } ${currentPage === item.page ? 'bg-primary-subtle text-primary font-semibold' : ''}`}
                >
                  <span className="truncate">{item.title}</span>
                  <span className="font-mono text-text-muted text-[10px] shrink-0 ml-1">
                    {item.page}
                  </span>
                </button>
              ))}
            </div>
          </aside>
        )}

        {/* Scrollable Document Render Area */}
        <div
          ref={contentAreaRef}
          onMouseUp={handleMouseUp}
          className="flex-1 h-full overflow-y-auto p-4 md:p-8 flex flex-col items-center select-text"
        >
          {/* Simulated Document Page Container */}
          <div
            id={`doc-page-${currentPage}`}
            style={{
              transform: `scale(${zoom / 100})`,
              transformOrigin: 'top center',
              transition: 'transform 150ms ease, box-shadow 300ms ease',
            }}
            className="w-full max-w-[760px] bg-surface rounded-xl border border-border-default shadow-lg p-8 md:p-12 mb-8 min-h-[960px] text-text-primary leading-relaxed"
          >
            {/* Page Header */}
            <div className="flex items-center justify-between pb-4 border-b border-border-subtle mb-6 text-xs text-text-muted">
              <div className="flex items-center gap-1.5 font-medium">
                <FileText size={15} className="text-primary" />
                <span>{document.title}</span>
              </div>
              <span className="font-mono font-semibold">Trang {currentPage} / {totalPages}</span>
            </div>

            {/* Simulated Page Content (Dynamically adapts to currentPage) */}
            <article className="space-y-5 text-sm">
              <h2 className="text-xl font-bold text-text-primary tracking-tight">
                Chương 2: Thuật toán Sắp xếp Nhanh (Quicksort Algorithm)
              </h2>

              <p className="text-text-secondary leading-relaxed">
                <strong>Quicksort</strong> là một thuật toán sắp xếp dựa trên mô hình thiết kế{' '}
                <mark className="bg-amber-100 dark:bg-amber-950/60 px-1 py-0.5 rounded text-amber-950 dark:text-amber-200">
                  Chia để trị (Divide and Conquer)
                </mark>. Trong thuật toán này, một phần tử trong mảng được chọn làm <em>phần tử chốt (pivot)</em>. Mảng ban đầu sau đó được phân hoạch thành hai mảng con sao cho tất cả các phần tử nhỏ hơn chốt nằm ở phía trước, và các phần tử lớn hơn chốt nằm ở phía sau.
              </p>

              <div className="p-4 rounded-xl bg-canvas border border-border-default space-y-2">
                <div className="text-xs font-bold text-primary uppercase tracking-wider">
                  Đặc tính kỹ thuật & Độ phức tạp
                </div>
                <ul className="list-disc pl-5 text-xs text-text-secondary space-y-1.5">
                  <li><strong>Trường hợp tốt nhất (Best Case):</strong> O(n log n) khi chốt chia đôi mảng đều đặn.</li>
                  <li><strong>Trường hợp trung bình (Average Case):</strong> O(n log n) với hằng số ẩn rất nhỏ.</li>
                  <li><strong>Trường hợp xấu nhất (Worst Case):</strong> O(n²) khi mảng đã sắp xếp và chọn chốt là phần tử đầu/cuối.</li>
                  <li><strong>Bộ nhớ phụ (Space Complexity):</strong> O(log n) phục vụ ngăn xếp gọi đệ quy.</li>
                </ul>
              </div>

              <h3 className="text-base font-semibold text-text-primary pt-2">
                Ý tưởng phân hoạch Lomuto và Hoare
              </h3>

              <p className="text-text-secondary leading-relaxed">
                Phân hoạch Hoare là thuật toán phân hoạch nguyên bản của Quicksort. Nó sử dụng hai con trỏ di chuyển ngược chiều nhau từ hai đầu mảng về phía tâm. Số lần hoán vị (swaps) trung bình trong phân hoạch Hoare ít hơn gấp 3 lần so với phân hoạch Lomuto, giúp Quicksort đạt hiệu năng thực tế vượt trội trên CPU hiện đại.
              </p>

              {/* Code block example */}
              <div className="rounded-xl overflow-hidden border border-border-default bg-slate-900 text-slate-100 font-mono text-xs p-4">
                <div className="text-[11px] text-slate-400 pb-2 border-b border-slate-800 mb-2">
                  // Quicksort implementation in Python
                </div>
                <pre className="overflow-x-auto leading-relaxed">
{`def quicksort(arr):
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]
    left = [x for x in arr if x < pivot]
    middle = [x for x in arr if x == pivot]
    right = [x for x in arr if x > pivot]
    return quicksort(left) + middle + quicksort(right)`}
                </pre>
              </div>

              <p className="text-text-secondary leading-relaxed">
                Để phòng tránh trường hợp suy biến O(n²), trong thực tế người ta thường áp dụng kỹ thuật chọn chốt ngẫu nhiên (Randomized Pivot) hoặc chọn trung vị của 3 phần tử (Median-of-three).
              </p>
            </article>

            {/* Page Footer */}
            <div className="pt-8 mt-12 border-t border-border-subtle flex items-center justify-between text-xs text-text-muted">
              <span>DocuNest AI Document Reader</span>
              <span className="font-mono">Page {currentPage} of {totalPages}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Floating Context Menu upon text selection */}
      <FloatingSelectionMenu
        position={selectionPosition}
        selectedText={selectedText}
        onAskAI={onAskAIFromSelection}
        onCreateFlashcard={onCreateFlashcardFromSelection}
        onClose={() => setSelectionPosition(null)}
      />
    </div>
  );
};
