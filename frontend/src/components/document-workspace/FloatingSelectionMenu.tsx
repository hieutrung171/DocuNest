import React from 'react';
import { Bot, Layers, Sparkles } from 'lucide-react';

interface FloatingSelectionMenuProps {
  position: { x: number; y: number } | null;
  selectedText: string;
  onAskAI: (text: string) => void;
  onCreateFlashcard: (text: string) => void;
  onClose: () => void;
}

export const FloatingSelectionMenu: React.FC<FloatingSelectionMenuProps> = ({
  position,
  selectedText,
  onAskAI,
  onCreateFlashcard,
  onClose,
}) => {
  if (!position || !selectedText.trim()) return null;

  return (
    <div
      style={{
        position: 'fixed',
        left: `${position.x}px`,
        top: `${position.y}px`,
        transform: 'translate(-50%, -100%) translateY(-10px)',
      }}
      className="z-50 bg-surface border border-border-default shadow-xl rounded-xl p-1.5 flex items-center gap-1 animate-in fade-in zoom-in-95 duration-fast"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => {
          onAskAI(selectedText);
          onClose();
        }}
        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-text-primary hover:bg-primary-subtle hover:text-primary flex items-center gap-1.5 cursor-pointer transition-colors"
      >
        <Bot size={14} className="text-primary" />
        <span>Hỏi AI</span>
      </button>

      <div className="w-[1px] h-4 bg-border-default"></div>

      <button
        type="button"
        onClick={() => {
          onCreateFlashcard(selectedText);
          onClose();
        }}
        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-text-primary hover:bg-cta-subtle hover:text-cta flex items-center gap-1.5 cursor-pointer transition-colors"
      >
        <Layers size={14} className="text-cta" />
        <span>Tạo Flashcard</span>
      </button>
    </div>
  );
};
