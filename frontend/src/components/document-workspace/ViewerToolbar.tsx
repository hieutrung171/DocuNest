import React from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
  ListTree,
  RotateCcw
} from 'lucide-react';

interface ViewerToolbarProps {
  currentPage: number;
  totalPages: number;
  zoom: number;
  isTocOpen: boolean;
  onPageChange: (page: number) => void;
  onZoomChange: (zoom: number) => void;
  onToggleToc: () => void;
}

export const ViewerToolbar: React.FC<ViewerToolbarProps> = ({
  currentPage,
  totalPages,
  zoom,
  isTocOpen,
  onPageChange,
  onZoomChange,
  onToggleToc,
}) => {
  return (
    <div className="h-11 px-3 bg-surface border-b border-border-default flex items-center justify-between text-xs select-none shrink-0 z-10">
      {/* Left: Table of Contents Toggle */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleToc}
          className={`p-1.5 rounded-md cursor-pointer transition-colors flex items-center gap-1.5 ${
            isTocOpen
              ? 'bg-primary-subtle text-primary font-semibold'
              : 'text-text-muted hover:text-text-primary hover:bg-canvas'
          }`}
          title="Mục lục tài liệu"
        >
          <ListTree size={16} />
          <span className="hidden sm:inline">Mục lục</span>
        </button>
      </div>

      {/* Center: Page Navigation */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="p-1 rounded-md text-text-muted hover:text-text-primary disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          title="Trang trước"
        >
          <ChevronLeft size={16} />
        </button>

        <div className="flex items-center gap-1 px-1 font-mono">
          <input
            type="number"
            min={1}
            max={totalPages}
            value={currentPage}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val) && val >= 1 && val <= totalPages) {
                onPageChange(val);
              }
            }}
            className="w-10 text-center py-0.5 px-1 bg-canvas border border-border-default rounded text-xs font-semibold text-text-primary"
          />
          <span className="text-text-muted">/ {totalPages}</span>
        </div>

        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="p-1 rounded-md text-text-muted hover:text-text-primary disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          title="Trang sau"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Right: Zoom Controls */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={zoom <= 50}
          onClick={() => onZoomChange(Math.max(50, zoom - 10))}
          className="p-1 rounded-md text-text-muted hover:text-text-primary disabled:opacity-40 cursor-pointer"
          title="Thu nhỏ (-10%)"
        >
          <ZoomOut size={15} />
        </button>

        <span className="font-mono text-[11px] text-text-muted min-w-[42px] text-center">
          {zoom}%
        </span>

        <button
          type="button"
          disabled={zoom >= 200}
          onClick={() => onZoomChange(Math.min(200, zoom + 10))}
          className="p-1 rounded-md text-text-muted hover:text-text-primary disabled:opacity-40 cursor-pointer"
          title="Phóng to (+10%)"
        >
          <ZoomIn size={15} />
        </button>

        <button
          type="button"
          onClick={() => onZoomChange(100)}
          className="p-1 rounded-md text-text-muted hover:text-text-primary cursor-pointer ml-1"
          title="Đặt lại 100%"
        >
          <RotateCcw size={13} />
        </button>
      </div>
    </div>
  );
};
