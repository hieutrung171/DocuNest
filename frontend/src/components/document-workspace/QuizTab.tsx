import React, { useState, useEffect } from 'react';
import {
  HelpCircle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Sparkles,
  ChevronRight,
  Award,
  Layers
} from 'lucide-react';
import type { QuizQuestion, QuizDifficulty } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { QuizSkeleton } from './WorkspaceSkeletons';

interface QuizTabProps {
  questions: QuizQuestion[];
  isLoading: boolean;
  onGenerateQuiz: (count: number, difficulty: QuizDifficulty) => void;
  onJumpToPage: (page: number) => void;
}

export const QuizTab: React.FC<QuizTabProps> = ({
  questions,
  isLoading,
  onGenerateQuiz,
  onJumpToPage,
}) => {
  const { user } = useAuth();
  const preferredCount = user?.preferences?.default_quiz_count || 10;
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [questionCount, setQuestionCount] = useState<number>(preferredCount);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');

  useEffect(() => {
    if (user?.preferences?.default_quiz_count) {
      setQuestionCount(user.preferences.default_quiz_count);
    }
  }, [user?.preferences?.default_quiz_count]);

  if (isLoading) {
    return <QuizSkeleton />;
  }

  // 1. Initial State: Form to generate questions
  if (questions.length === 0) {
    return (
      <div className="p-6 flex flex-col items-center justify-center h-full text-center">
        <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/40 text-cta flex items-center justify-center mb-3">
          <HelpCircle size={24} />
        </div>
        <h4 className="font-bold text-sm text-text-primary mb-1">
          Tạo bộ câu hỏi trắc nghiệm ôn tập
        </h4>
        <p className="text-xs text-text-muted max-w-xs mb-6">
          AI sẽ phân tích toàn bộ tài liệu để tạo đề trắc nghiệm chuẩn bám sát nội dung bài học kèm giải thích chi tiết.
        </p>

        <div className="w-full max-w-xs space-y-4 text-left p-4 bg-canvas border border-border-default rounded-xl mb-4">
          <div className="form-input-group">
            <label className="form-label">Số lượng câu hỏi</label>
            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 15, 20].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setQuestionCount(cnt)}
                  className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                    questionCount === cnt
                      ? 'bg-cta text-white border-cta'
                      : 'bg-surface border-border-default text-text-secondary hover:border-cta'
                  }`}
                >
                  {cnt} câu
                </button>
              ))}
            </div>
          </div>

          <div className="form-input-group">
            <label className="form-label">Độ khó đề thi</label>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'medium', 'hard'] as QuizDifficulty[]).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDifficulty(diff)}
                  className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                    difficulty === diff
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface border-border-default text-text-secondary hover:border-primary'
                  }`}
                >
                  {diff === 'easy' ? 'Dễ' : diff === 'medium' ? 'Vừa' : 'Khó'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onGenerateQuiz(questionCount, difficulty)}
          className="btn btn-cta text-xs inline-flex items-center gap-2 cursor-pointer shadow-sm hover:shadow-md"
        >
          <Sparkles size={15} />
          <span>Bắt đầu sinh đề trắc nghiệm</span>
        </button>
      </div>
    );
  }

  // Handle option select
  const handleSelectOption = (questionId: string, optionId: string) => {
    if (isSubmitted) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionId,
    }));
  };

  // Calculate score
  const correctCount = questions.reduce((acc, q) => {
    const selected = selectedAnswers[q.id];
    const correctOption = q.options.find((o) => o.isCorrect);
    return selected === correctOption?.id ? acc + 1 : acc;
  }, 0);

  const scorePercent = Math.round((correctCount / questions.length) * 100);

  const handleResetQuiz = () => {
    setSelectedAnswers({});
    setIsSubmitted(false);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface">
      {/* Quiz Header Bar */}
      <div className="p-4 border-b border-border-default flex items-center justify-between shrink-0 bg-canvas/40">
        <div>
          <div className="text-xs font-bold text-text-primary">
            Bộ câu hỏi ôn tập ({questions.length} câu)
          </div>
          <div className="text-[11px] text-text-muted">
            Đã làm: {Object.keys(selectedAnswers).length} / {questions.length} câu
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isSubmitted ? (
            <button
              type="button"
              disabled={Object.keys(selectedAnswers).length === 0}
              onClick={() => setIsSubmitted(true)}
              className="btn btn-primary py-1 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <CheckCircle2 size={13} />
              <span>Nộp bài & Chấm điểm</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResetQuiz}
              className="btn btn-secondary py-1 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Làm lại</span>
            </button>
          )}
        </div>
      </div>

      {/* Score Banner (when submitted) */}
      {isSubmitted && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-sm">
              <Award size={20} />
            </div>
            <div>
              <div className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                Kết quả: {correctCount} / {questions.length} câu đúng ({scorePercent}%)
              </div>
              <div className="text-xs text-emerald-700 dark:text-emerald-300">
                {scorePercent >= 80 ? 'Xuất sắc! Bạn đã nắm rất vững kiến thức.' : 'Hãy xem lại lời giải thích bên dưới để ôn tập kỹ hơn.'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Questions List */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6 text-sm">
        {questions.map((q, idx) => {
          const selectedOptionId = selectedAnswers[q.id];
          const isCorrectAnswer = q.options.find((o) => o.id === selectedOptionId)?.isCorrect;

          return (
            <div
              key={q.id}
              className="p-4 rounded-xl border border-border-default bg-canvas space-y-3"
            >
              {/* Question Header */}
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold text-xs text-primary">Câu {idx + 1}:</span>
                {q.referencePage && (
                  <button
                    type="button"
                    onClick={() => onJumpToPage(q.referencePage!)}
                    className="text-[10px] font-mono text-primary bg-primary-subtle border border-primary-200 px-1.5 py-0.5 rounded hover:bg-primary hover:text-white transition-colors cursor-pointer"
                    title={`Mở trang ${q.referencePage} làm căn cứ`}
                  >
                    [Trang {q.referencePage}]
                  </button>
                )}
              </div>

              <div className="font-semibold text-text-primary text-xs md:text-sm">
                {q.question}
              </div>

              {/* Options A, B, C, D */}
              <div className="space-y-2 pt-1">
                {q.options.map((opt) => {
                  const isSelected = selectedOptionId === opt.id;
                  let optionStyles = 'bg-surface border-border-default hover:border-primary-400';

                  if (isSubmitted) {
                    if (opt.isCorrect) {
                      optionStyles = 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-950 dark:text-emerald-100 font-semibold';
                    } else if (isSelected && !opt.isCorrect) {
                      optionStyles = 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-950 dark:text-rose-100';
                    }
                  } else if (isSelected) {
                    optionStyles = 'bg-primary-subtle border-primary text-primary font-semibold ring-2 ring-primary/20';
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isSubmitted}
                      onClick={() => handleSelectOption(q.id, opt.id)}
                      className={`w-full text-left p-3 rounded-xl border text-xs flex items-center justify-between transition-all duration-fast cursor-pointer ${optionStyles}`}
                    >
                      <span>{opt.text}</span>
                      {isSubmitted && opt.isCorrect && (
                        <CheckCircle2 size={16} className="text-emerald-600 shrink-0 ml-2" />
                      )}
                      {isSubmitted && isSelected && !opt.isCorrect && (
                        <XCircle size={16} className="text-rose-600 shrink-0 ml-2" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Detailed Explanation */}
              {isSubmitted && (
                <div className="pt-3 border-t border-border-subtle text-xs space-y-1">
                  <div className="font-bold text-text-primary flex items-center gap-1 text-primary">
                    <Sparkles size={13} />
                    <span>Giải thích chi tiết:</span>
                  </div>
                  <p className="text-text-secondary leading-relaxed bg-surface p-3 rounded-lg border border-border-default">
                    {q.explanation}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
