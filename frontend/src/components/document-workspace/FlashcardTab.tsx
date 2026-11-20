import React, { useState } from 'react';
import {
  Layers,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Check,
  AlertCircle,
  HelpCircle
} from 'lucide-react';
import type { Flashcard } from '@/types';
import { FlashcardSkeleton } from './WorkspaceSkeletons';

interface FlashcardTabProps {
  flashcards: Flashcard[];
  isLoading: boolean;
  onGenerateFlashcards: () => void;
  onRateCard?: (cardId: string, rating: 'again' | 'good' | 'easy') => void;
}

export const FlashcardTab: React.FC<FlashcardTabProps> = ({
  flashcards,
  isLoading,
  onGenerateFlashcards,
  onRateCard,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  if (isLoading) {
    return <FlashcardSkeleton />;
  }

  // 1. Empty State
  if (flashcards.length === 0) {
    return (
      <div className="p-6 flex flex-col items-center justify-center h-full text-center">
        <div className="w-12 h-12 rounded-2xl bg-primary-subtle text-primary flex items-center justify-center mb-3">
          <Layers size={24} />
        </div>
        <h4 className="font-bold text-sm text-text-primary mb-1">
          Chưa có thẻ ghi nhớ Flashcard
        </h4>
        <p className="text-xs text-text-muted max-w-xs mb-5">
          AI có thể tự động bóc tách các định nghĩa, công thức và thuật ngữ quan trọng để tạo bộ thẻ học tập Spaced Repetition.
        </p>
        <button
          type="button"
          onClick={onGenerateFlashcards}
          className="btn btn-cta text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-sm hover:shadow-md"
        >
          <Sparkles size={14} />
          <span>Tạo bộ Flashcard tự động</span>
        </button>
      </div>
    );
  }

  const currentCard = flashcards[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / flashcards.length) * 100);

  const handleNext = () => {
    setIsFlipped(false);
    if (currentIndex < flashcards.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handlePrev = () => {
    setIsFlipped(false);
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleRate = (rating: 'again' | 'good' | 'easy') => {
    onRateCard?.(currentCard.id, rating);
    handleNext();
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface">
      {/* Top Deck Progress Bar */}
      <div className="p-4 border-b border-border-default space-y-2 shrink-0 bg-canvas/40">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-text-primary">
            Bộ thẻ ghi nhớ ({flashcards.length} thẻ)
          </span>
          <span className="font-mono text-text-muted">
            Thẻ {currentIndex + 1} / {flashcards.length}
          </span>
        </div>
        <div className="w-full h-1.5 bg-border-default rounded-full overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-normal rounded-full"
            style={{ width: `${progressPercent}%` }}
          ></div>
        </div>
      </div>

      {/* 3D Flip Card Container */}
      <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center">
        <div
          onClick={() => setIsFlipped(!isFlipped)}
          style={{ perspective: '1000px' }}
          className="w-full max-w-md h-72 cursor-pointer select-none group"
        >
          <div
            style={{
              transformStyle: 'preserve-3d',
              transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
              transition: 'transform 400ms cubic-bezier(0.4, 0, 0.2, 1)',
            }}
            className="w-full h-full relative"
          >
            {/* FRONT OF CARD */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
              }}
              className="absolute inset-0 bg-surface border-2 border-border-default rounded-2xl p-6 flex flex-col justify-between shadow-md hover:border-primary-400 hover:shadow-lg transition-all"
            >
              <div className="flex items-center justify-between text-xs text-text-muted">
                <span className="file-badge badge-code">Mặt trước (Khái niệm)</span>
                <span className="text-[11px] font-mono">Chạm để lật</span>
              </div>

              <div className="my-auto text-center">
                <h3 className="text-base md:text-lg font-bold text-text-primary leading-snug">
                  {currentCard.frontContent}
                </h3>
                {currentCard.hint && (
                  <p className="text-xs text-text-muted mt-2 italic">
                    Gợi ý: {currentCard.hint}
                  </p>
                )}
              </div>

              <div className="text-center text-[11px] text-primary font-medium flex items-center justify-center gap-1">
                <RotateCw size={12} />
                <span>Nhấn vào thẻ để xem đáp án</span>
              </div>
            </div>

            {/* BACK OF CARD */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
              }}
              className="absolute inset-0 bg-primary-subtle/80 border-2 border-primary-300 rounded-2xl p-6 flex flex-col justify-between shadow-md hover:shadow-lg transition-all"
            >
              <div className="flex items-center justify-between text-xs text-primary font-semibold">
                <span className="file-badge badge-code">Mặt sau (Giải thích)</span>
                <span className="text-[11px] font-mono">Chạm để lật lại</span>
              </div>

              <div className="my-auto text-center">
                <p className="text-xs md:text-sm text-text-primary leading-relaxed">
                  {currentCard.backContent}
                </p>
              </div>

              <div className="text-center text-[11px] text-text-muted">
                Thuật toán Spaced Repetition SM-2
              </div>
            </div>
          </div>
        </div>

        {/* 3 Rating Buttons (when flipped) */}
        <div className="w-full max-w-md mt-6 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleRate('again')}
              className="py-2 px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold hover:bg-rose-100 transition-colors cursor-pointer flex flex-col items-center gap-1"
            >
              <span>Chưa thuộc</span>
              <span className="text-[10px] text-rose-500 font-normal">&lt; 1 ngày</span>
            </button>

            <button
              type="button"
              onClick={() => handleRate('good')}
              className="py-2 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold hover:bg-amber-100 transition-colors cursor-pointer flex flex-col items-center gap-1"
            >
              <span>Tạm nhớ</span>
              <span className="text-[10px] text-amber-500 font-normal">3 ngày</span>
            </button>

            <button
              type="button"
              onClick={() => handleRate('easy')}
              className="py-2 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold hover:bg-emerald-100 transition-colors cursor-pointer flex flex-col items-center gap-1"
            >
              <span>Đã thuộc</span>
              <span className="text-[10px] text-emerald-500 font-normal">7 ngày</span>
            </button>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between text-xs pt-2">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={handlePrev}
              className="btn btn-secondary py-1.5 px-3 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <ChevronLeft size={14} />
              <span>Thẻ trước</span>
            </button>

            <button
              type="button"
              disabled={currentIndex === flashcards.length - 1}
              onClick={handleNext}
              className="btn btn-secondary py-1.5 px-3 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <span>Thẻ tiếp theo</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
