'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  ClipboardCheck,
  Clock,
  Play,
  Loader2,
  CheckCircle2,
  XCircle,
  Flag,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Plus,
  Minus,
  Sparkles,
  BookOpen,
  FileText,
  Trophy,
  AlertTriangle,
  UploadCloud,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { RichText } from '@/components/common/RichText';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';
import type { Subject } from '@/types';
import { aiApi, subjectsApi } from '@/lib/api';

type ExamPhase = 'setup' | 'taking' | 'result';
type Difficulty = 'easy' | 'medium' | 'hard';
type ReviewFilter = 'all' | 'wrong' | 'correct' | 'unanswered';

interface MockExamQuestion {
  id: string;
  documentId: string;
  documentTitle: string;
  question: string;
  options: { id: string; text: string; isCorrect: boolean }[];
  explanation: string;
  difficulty: Difficulty;
  referenceSnippet?: string;
  tags: string[];
}

interface MockExamData {
  examId: string;
  subjectId: string;
  subjectTitle: string;
  durationMinutes: number;
  totalQuestions: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  questions: MockExamQuestion[];
}

const TOTAL_PRESETS = [
  { label: '10 câu', easy: 4, medium: 4, hard: 2 },
  { label: '15 câu', easy: 5, medium: 6, hard: 4 },
  { label: '20 câu', easy: 8, medium: 8, hard: 4 },
  { label: '30 câu', easy: 12, medium: 12, hard: 6 },
];

const TIME_PRESETS = [5, 10, 15, 30, 45, 60];

const DIFFICULTY_META: Record<
  Difficulty,
  { label: string; badgeClass: string; dotClass: string }
> = {
  easy: {
    label: 'Dễ',
    badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    dotClass: 'bg-emerald-500',
  },
  medium: {
    label: 'Trung bình',
    badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
    dotClass: 'bg-amber-500',
  },
  hard: {
    label: 'Khó',
    badgeClass: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25',
    dotClass: 'bg-rose-500',
  },
};

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function MockExamPage() {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Subjects from backend
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [isLoadingSubjects, setIsLoadingSubjects] = useState(true);

  // Setup configuration
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [easyCount, setEasyCount] = useState<number>(4);
  const [mediumCount, setMediumCount] = useState<number>(4);
  const [hardCount, setHardCount] = useState<number>(2);
  const [durationMinutes, setDurationMinutes] = useState<number>(15);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Exam state
  const [phase, setPhase] = useState<ExamPhase>('setup');
  const [exam, setExam] = useState<MockExamData | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState<boolean>(false);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  useEffect(() => {
    setIsLoadingSubjects(true);
    subjectsApi
      .getAll()
      .then((list) => {
        setSubjects(list);
        const firstWithDocs = list.find((s) => (s.totalDocuments ?? 0) > 0) || list[0];
        if (firstWithDocs) {
          setSelectedSubjectId(String(firstWithDocs.id));
        }
      })
      .catch(() => setSubjects([]))
      .finally(() => setIsLoadingSubjects(false));
  }, []);

  // Sync default question distribution with user's saved default_quiz_count preference
  useEffect(() => {
    const prefCount = user?.preferences?.default_quiz_count;
    if (!prefCount) return;
    if (prefCount === 5) {
      setEasyCount(2);
      setMediumCount(2);
      setHardCount(1);
    } else if (prefCount === 10) {
      setEasyCount(4);
      setMediumCount(4);
      setHardCount(2);
    } else if (prefCount === 15) {
      setEasyCount(5);
      setMediumCount(6);
      setHardCount(4);
    } else if (prefCount === 20) {
      setEasyCount(8);
      setMediumCount(8);
      setHardCount(4);
    }
  }, [user?.preferences?.default_quiz_count]);

  const totalQuestions = easyCount + mediumCount + hardCount;

  const selectedSubject = useMemo(
    () => subjects.find((s) => String(s.id) === String(selectedSubjectId)) || null,
    [subjects, selectedSubjectId]
  );

  const finishExam = useCallback(
    (autoSubmitted = false) => {
      setIsSubmitModalOpen(false);
      setPhase('result');
      setReviewFilter('all');
      if (autoSubmitted) {
        showToast('Hết giờ làm bài! Hệ thống đã tự động nộp bài của bạn.', 'info');
      } else {
        showToast('Đã nộp bài thi thành công!', 'success');
      }
    },
    [showToast]
  );

  // Live countdown timer during exam
  useEffect(() => {
    if (phase !== 'taking' || !exam) return;

    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setElapsedSeconds(exam.durationMinutes * 60);
          finishExam(true);
          return 0;
        }
        return prev - 1;
      });
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, exam, finishExam]);

  const adjustCount = (type: Difficulty, delta: number) => {
    if (type === 'easy') {
      const next = Math.max(0, Math.min(30, easyCount + delta));
      if (next + mediumCount + hardCount <= 40) setEasyCount(next);
    } else if (type === 'medium') {
      const next = Math.max(0, Math.min(30, mediumCount + delta));
      if (easyCount + next + hardCount <= 40) setMediumCount(next);
    } else {
      const next = Math.max(0, Math.min(30, hardCount + delta));
      if (easyCount + mediumCount + next <= 40) setHardCount(next);
    }
  };

  const handleStartExam = async () => {
    if (!selectedSubjectId) {
      showToast('Vui lòng chọn môn học trước khi tạo đề.', 'error');
      return;
    }
    if (totalQuestions < 1) {
      showToast('Tổng số câu hỏi phải lớn hơn hoặc bằng 1.', 'error');
      return;
    }
    if (totalQuestions > 40) {
      showToast('Mỗi đề thi tối đa 40 câu hỏi.', 'error');
      return;
    }
    if (durationMinutes < 1 || durationMinutes > 180) {
      showToast('Thời gian làm bài hợp lệ từ 1 đến 180 phút.', 'error');
      return;
    }

    try {
      setIsGenerating(true);
      const generated = await aiApi.generateMockExam({
        subjectId: selectedSubjectId,
        easyCount,
        mediumCount,
        hardCount,
        durationMinutes,
      });
      setExam(generated);
      setAnswers({});
      setFlaggedIds(new Set());
      setCurrentIndex(0);
      setRemainingSeconds(generated.durationMinutes * 60);
      setElapsedSeconds(0);
      setPhase('taking');
      showToast(
        `Đã sinh đề ${generated.totalQuestions} câu môn ${generated.subjectTitle}. Bắt đầu tính giờ!`,
        'success'
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể sinh đề thi thử lúc này.';
      showToast(msg, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRetakeSameExam = () => {
    if (!exam) return;
    setAnswers({});
    setFlaggedIds(new Set());
    setCurrentIndex(0);
    setRemainingSeconds(exam.durationMinutes * 60);
    setElapsedSeconds(0);
    setPhase('taking');
  };

  const handleNewExam = () => {
    setExam(null);
    setAnswers({});
    setFlaggedIds(new Set());
    setCurrentIndex(0);
    setPhase('setup');
  };

  const handleSelectOption = (questionId: string, optionId: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
  };

  const toggleFlag = (questionId: string) => {
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  const answeredCount = useMemo(() => {
    if (!exam) return 0;
    return exam.questions.filter((q) => Boolean(answers[q.id])).length;
  }, [exam, answers]);

  const resultStats = useMemo(() => {
    if (!exam) {
      return {
        correct: 0,
        wrong: 0,
        unanswered: 0,
        score10: 0,
        percent: 0,
        byDiff: {
          easy: { total: 0, correct: 0 },
          medium: { total: 0, correct: 0 },
          hard: { total: 0, correct: 0 },
        },
      };
    }

    let correct = 0;
    let wrong = 0;
    let unanswered = 0;
    const byDiff = {
      easy: { total: 0, correct: 0 },
      medium: { total: 0, correct: 0 },
      hard: { total: 0, correct: 0 },
    };

    for (const q of exam.questions) {
      byDiff[q.difficulty].total += 1;
      const chosenId = answers[q.id];
      if (!chosenId) {
        unanswered += 1;
        continue;
      }
      const chosenOpt = q.options.find((o) => o.id === chosenId);
      if (chosenOpt?.isCorrect) {
        correct += 1;
        byDiff[q.difficulty].correct += 1;
      } else {
        wrong += 1;
      }
    }

    const total = exam.questions.length || 1;
    const score10 = Number(((correct / total) * 10).toFixed(2));
    const percent = Math.round((correct / total) * 100);

    return { correct, wrong, unanswered, score10, percent, byDiff };
  }, [exam, answers]);

  const filteredReviewQuestions = useMemo(() => {
    if (!exam) return [];
    return exam.questions
      .map((q, idx) => {
        const chosenId = answers[q.id];
        const chosenOpt = q.options.find((o) => o.id === chosenId);
        const status: 'correct' | 'wrong' | 'unanswered' = !chosenId
          ? 'unanswered'
          : chosenOpt?.isCorrect
          ? 'correct'
          : 'wrong';
        return { q, idx, chosenId, status };
      })
      .filter((item) => reviewFilter === 'all' || item.status === reviewFilter);
  }, [exam, answers, reviewFilter]);

  const activeQuestion = exam ? exam.questions[currentIndex] : null;
  const isTimeCritical = remainingSeconds <= 60;
  const isTimeWarning = remainingSeconds > 60 && remainingSeconds <= 180;

  return (
    <div className="dms-app-layout">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        subjects={subjects}
      />

      <div className="dms-workspace">
        <Header
          pageTitle="Thi thử"
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        <div className="dms-content-wrapper">
          <main className="dms-main-view">
            {/* ============================================================
                PHASE 1: EXAM SETUP (Clean, minimal exam configuration)
               ============================================================ */}
            {phase === 'setup' && (
              <div className="w-full space-y-5 pb-8">
                {/* Page Header */}
                <div className="pb-3 border-b border-border-subtle">
                  <h1 className="text-xl font-bold text-text-primary">
                    Thi thử
                  </h1>
                  <p className="text-xs sm:text-sm text-text-muted mt-0.5">
                    Chọn môn học, số lượng câu theo độ khó và thời gian làm bài để tạo đề thi mới.
                  </p>
                </div>

                {isLoadingSubjects ? (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
                    <div className="lg:col-span-8 h-96 rounded-xl bg-border-subtle" />
                    <div className="lg:col-span-4 h-72 rounded-xl bg-border-subtle" />
                  </div>
                ) : subjects.length === 0 ? (
                  <div className="bg-surface border border-border-default rounded-xl p-10 text-center">
                    <div className="w-11 h-11 rounded-xl bg-canvas border border-border-default text-text-secondary flex items-center justify-center mx-auto mb-3">
                      <BookOpen size={20} />
                    </div>
                    <h3 className="font-semibold text-base text-text-primary mb-1">
                      Chưa có môn học nào
                    </h3>
                    <p className="text-xs sm:text-sm text-text-muted mb-5 max-w-md mx-auto">
                      Hãy tạo môn học và tải lên tài liệu bài giảng trước để có dữ liệu tạo đề thi.
                    </p>
                    <Link href="/" className="btn btn-primary inline-flex items-center gap-2">
                      <UploadCloud size={15} />
                      <span>Về trang chủ tải tài liệu</span>
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left: Single unified clean configuration panel */}
                    <div className="lg:col-span-8 bg-surface border border-border-default rounded-xl divide-y divide-border-subtle">
                      {/* 1. Subject selection */}
                      <section className="p-5">
                        <div className="flex items-baseline justify-between gap-2 mb-3">
                          <h2 className="text-sm font-semibold text-text-primary">
                            Môn học
                          </h2>
                          <span className="text-xs text-text-muted">
                            Tổng hợp từ toàn bộ tài liệu đã tải lên của môn
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                          {subjects.map((sub) => {
                            const docCount = sub.totalDocuments ?? 0;
                            const isSelected = String(selectedSubjectId) === String(sub.id);
                            const hasDocs = docCount > 0;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => setSelectedSubjectId(String(sub.id))}
                                className={`text-left px-3.5 py-3 rounded-lg border transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-canvas border-primary ring-1 ring-primary'
                                    : 'bg-surface hover:bg-canvas border-border-default'
                                } ${!hasDocs ? 'opacity-60' : ''}`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: sub.colorHex || '#0D9488' }}
                                    />
                                    <span>{sub.code || 'MÔN'}</span>
                                  </span>
                                  <span className="text-[11px] text-text-muted tabular-nums">
                                    {docCount} tài liệu
                                  </span>
                                </div>
                                <div className="text-sm font-medium text-text-primary truncate mt-1">
                                  {sub.title}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </section>

                      {/* 2. Question count & difficulty breakdown */}
                      <section className="p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h2 className="text-sm font-semibold text-text-primary">
                              Số lượng câu hỏi
                            </h2>
                            <p className="text-xs text-text-muted mt-0.5 tabular-nums">
                              Tổng {totalQuestions} / 40 câu
                            </p>
                          </div>

                          {/* Clean segmented presets */}
                          <div className="inline-flex items-center rounded-lg border border-border-default bg-canvas p-0.5">
                            {TOTAL_PRESETS.map((preset) => {
                              const isPresetActive =
                                easyCount === preset.easy &&
                                mediumCount === preset.medium &&
                                hardCount === preset.hard;
                              return (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => {
                                    setEasyCount(preset.easy);
                                    setMediumCount(preset.medium);
                                    setHardCount(preset.hard);
                                  }}
                                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                    isPresetActive
                                      ? 'bg-surface text-text-primary shadow-2xs'
                                      : 'text-text-secondary hover:text-text-primary'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Neutral table-style difficulty rows */}
                        <div className="rounded-lg border border-border-default divide-y divide-border-subtle overflow-hidden">
                          {(
                            [
                              {
                                key: 'easy' as Difficulty,
                                label: 'Dễ',
                                desc: 'Nhận biết, định nghĩa, khái niệm cơ bản',
                                value: easyCount,
                                setter: setEasyCount,
                              },
                              {
                                key: 'medium' as Difficulty,
                                label: 'Trung bình',
                                desc: 'Thông hiểu, so sánh, phân tích tính chất',
                                value: mediumCount,
                                setter: setMediumCount,
                              },
                              {
                                key: 'hard' as Difficulty,
                                label: 'Khó',
                                desc: 'Vận dụng cao, bài tập tình huống, suy luận',
                                value: hardCount,
                                setter: setHardCount,
                              },
                            ]
                          ).map((item) => (
                            <div
                              key={item.key}
                              className="flex items-center justify-between gap-4 px-4 py-3 bg-surface"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-text-primary">
                                  {item.label}
                                </div>
                                <div className="text-xs text-text-muted truncate">
                                  {item.desc}
                                </div>
                              </div>

                              <div className="inline-flex items-center rounded-lg border border-border-default bg-canvas shrink-0">
                                <button
                                  type="button"
                                  onClick={() => adjustCount(item.key, -1)}
                                  disabled={item.value <= 0}
                                  className="w-8 h-8 flex items-center justify-center text-text-secondary hover:text-text-primary disabled:opacity-30 cursor-pointer"
                                  aria-label={`Giảm số câu ${item.label}`}
                                >
                                  <Minus size={14} />
                                </button>
                                <input
                                  type="number"
                                  min={0}
                                  max={30}
                                  value={item.value}
                                  onChange={(e) => {
                                    const parsed = Math.max(
                                      0,
                                      Math.min(30, parseInt(e.target.value || '0', 10) || 0)
                                    );
                                    const others = totalQuestions - item.value;
                                    if (parsed + others <= 40) {
                                      item.setter(parsed);
                                    }
                                  }}
                                  className="w-11 h-8 text-center text-sm font-semibold tabular-nums text-text-primary bg-surface border-x border-border-default focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => adjustCount(item.key, 1)}
                                  disabled={totalQuestions >= 40 || item.value >= 30}
                                  className="w-8 h-8 flex items-center justify-center text-text-secondary hover:text-text-primary disabled:opacity-30 cursor-pointer"
                                  aria-label={`Tăng số câu ${item.label}`}
                                >
                                  <Plus size={14} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>

                      {/* 3. Time limit */}
                      <section className="p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h2 className="text-sm font-semibold text-text-primary">
                              Thời gian làm bài
                            </h2>
                            <p className="text-xs text-text-muted mt-0.5">
                              Đồng hồ đếm ngược, tự động nộp bài khi hết giờ
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex items-center rounded-lg border border-border-default bg-canvas p-0.5">
                              {TIME_PRESETS.map((mins) => (
                                <button
                                  key={mins}
                                  type="button"
                                  onClick={() => setDurationMinutes(mins)}
                                  className={`px-2.5 py-1 rounded-md text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                                    durationMinutes === mins
                                      ? 'bg-surface text-text-primary shadow-2xs'
                                      : 'text-text-secondary hover:text-text-primary'
                                  }`}
                                >
                                  {mins}p
                                </button>
                              ))}
                            </div>

                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border-default bg-surface">
                              <input
                                id="custom-duration"
                                type="number"
                                min={1}
                                max={180}
                                value={durationMinutes}
                                onChange={(e) =>
                                  setDurationMinutes(
                                    Math.max(1, Math.min(180, parseInt(e.target.value || '1', 10) || 1))
                                  )
                                }
                                className="w-12 text-center text-xs font-semibold tabular-nums text-text-primary bg-transparent focus:outline-none"
                              />
                              <span className="text-xs text-text-muted">phút</span>
                            </div>
                          </div>
                        </div>
                      </section>
                    </div>

                    {/* Right: Minimal Exam Summary Ticket */}
                    <aside className="lg:col-span-4 bg-surface border border-border-default rounded-xl p-5 space-y-5">
                      <div>
                        <h2 className="text-sm font-semibold text-text-primary">
                          Thông tin đề thi
                        </h2>
                        <p className="text-xs text-text-muted mt-0.5">
                          Kiểm tra cấu hình trước khi bắt đầu tính giờ.
                        </p>
                      </div>

                      <dl className="space-y-3 text-sm border-y border-border-subtle py-4">
                        <div className="flex items-start justify-between gap-3">
                          <dt className="text-xs text-text-muted shrink-0">Môn thi</dt>
                          <dd className="text-xs font-semibold text-text-primary text-right">
                            {selectedSubject ? selectedSubject.title : 'Chưa chọn'}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-xs text-text-muted">Tổng số câu</dt>
                          <dd className="text-xs font-semibold text-text-primary tabular-nums">
                            {totalQuestions} câu
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-xs text-text-muted">Cơ cấu</dt>
                          <dd className="text-xs text-text-secondary tabular-nums">
                            {easyCount} dễ · {mediumCount} TB · {hardCount} khó
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-xs text-text-muted">Thời gian</dt>
                          <dd className="text-xs font-semibold text-text-primary tabular-nums">
                            {durationMinutes} phút
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-xs text-text-muted">Hình thức</dt>
                          <dd className="text-xs text-text-secondary">
                            Trắc nghiệm 4 đáp án
                          </dd>
                        </div>
                      </dl>

                      <div className="space-y-2.5">
                        <button
                          type="button"
                          onClick={handleStartExam}
                          disabled={
                            isGenerating ||
                            !selectedSubject ||
                            (selectedSubject.totalDocuments ?? 0) === 0 ||
                            totalQuestions < 1
                          }
                          className="btn btn-primary w-full py-2.5 text-sm font-semibold justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isGenerating ? (
                            <>
                              <Loader2 size={16} className="animate-spin" />
                              <span>Đang tạo đề thi...</span>
                            </>
                          ) : (
                            <>
                              <Play size={15} />
                              <span>Tạo đề &amp; Bắt đầu thi</span>
                            </>
                          )}
                        </button>

                        {selectedSubject && (selectedSubject.totalDocuments ?? 0) === 0 && (
                          <p className="text-xs text-rose-600 dark:text-rose-400 text-center">
                            Môn học này chưa có tài liệu. Hãy tải tài liệu lên trước.
                          </p>
                        )}
                      </div>
                    </aside>
                  </div>
                )}
              </div>
            )}

            {/* ============================================================
                PHASE 2: LIVE EXAM MODE
               ============================================================ */}
            {phase === 'taking' && exam && activeQuestion && (
              <div className="w-full min-h-[calc(100vh-112px)] flex flex-col gap-4">
                {/* Sticky Exam Header Bar */}
                <div className="sticky top-0 z-20 bg-surface/95 backdrop-blur-xs border border-border-default rounded-2xl px-4 sm:px-5 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-bold text-text-primary truncate">
                      {exam.subjectTitle}
                    </h2>
                    <p className="text-xs text-text-muted mt-0.5">
                      Đã làm <strong className="text-text-primary">{answeredCount}/{exam.totalQuestions}</strong> câu
                      {flaggedIds.size > 0 && (
                        <> · Đánh dấu xem lại: <strong className="text-amber-600">{flaggedIds.size}</strong></>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {/* Live Countdown Timer */}
                    <div
                      className={`px-3.5 py-2 rounded-xl border font-mono text-base font-bold inline-flex items-center gap-2 transition-colors ${
                        isTimeCritical
                          ? 'bg-rose-500/10 border-rose-500/40 text-rose-600 dark:text-rose-400 animate-pulse'
                          : isTimeWarning
                          ? 'bg-amber-500/10 border-amber-500/40 text-amber-600 dark:text-amber-400'
                          : 'bg-canvas border-border-default text-text-primary'
                      }`}
                    >
                      <Clock size={16} />
                      <span>{formatTime(remainingSeconds)}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsSubmitModalOpen(true)}
                      className="btn btn-primary px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      Nộp bài
                    </button>
                  </div>
                </div>

                {/* Full-height 2-Column Exam Workspace */}
                <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Left: Full-screen Current Question Card */}
                  <div className="lg:col-span-9 xl:col-span-9 bg-surface border border-border-default rounded-2xl p-6 sm:p-8 shadow-2xs flex flex-col justify-between gap-6">
                    <div className="space-y-6">
                      {/* Question Meta (không hiện mức độ Dễ/TB/Khó lúc đang làm bài) */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border-subtle">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="text-base font-bold text-primary">
                            Câu {currentIndex + 1} / {exam.totalQuestions}
                          </span>
                          <span className="text-xs text-text-muted inline-flex items-center gap-1 max-w-[280px] truncate">
                            <FileText size={12} className="shrink-0" />
                            <span className="truncate">{activeQuestion.documentTitle}</span>
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleFlag(activeQuestion.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                            flaggedIds.has(activeQuestion.id)
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                              : 'bg-canvas text-text-secondary hover:text-text-primary border-border-default'
                          }`}
                        >
                          <Flag size={13} />
                          <span>
                            {flaggedIds.has(activeQuestion.id) ? 'Đã đánh dấu' : 'Đánh dấu xem lại'}
                          </span>
                        </button>
                      </div>

                      {/* Question Stem */}
                      <div className="text-base sm:text-lg font-medium text-text-primary leading-relaxed">
                        <RichText content={activeQuestion.question} className="text-base sm:text-[17px] leading-8" />
                      </div>

                      {/* Options A / B / C / D */}
                      <div className="space-y-3">
                        {activeQuestion.options.map((opt, idx) => {
                          const letter = String.fromCharCode(65 + idx);
                          const isChosen = answers[activeQuestion.id] === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleSelectOption(activeQuestion.id, opt.id)}
                              className={`w-full text-left p-4 sm:p-5 rounded-xl border transition-all cursor-pointer flex items-start gap-3.5 ${
                                isChosen
                                  ? 'bg-primary-subtle/70 border-primary ring-2 ring-primary-500/15'
                                  : 'bg-canvas hover:bg-surface-hover border-border-default'
                              }`}
                            >
                              <span
                                className={`w-8 h-8 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                  isChosen
                                    ? 'bg-primary text-white'
                                    : 'bg-surface text-text-secondary border border-border-default'
                                }`}
                              >
                                {letter}
                              </span>
                              <div className="flex-1 text-sm sm:text-[15px] text-text-primary pt-0.5">
                                <RichText content={opt.text} className="text-sm sm:text-[15px] leading-6" />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Prev / Next Navigation anchored at bottom */}
                    <div className="flex items-center justify-between pt-5 border-t border-border-subtle">
                      <button
                        type="button"
                        onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                        disabled={currentIndex === 0}
                        className="btn btn-secondary px-4 py-2.5 text-xs sm:text-sm font-semibold gap-1.5 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft size={16} />
                        <span>Câu trước</span>
                      </button>

                      {currentIndex < exam.totalQuestions - 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentIndex((prev) => Math.min(exam.totalQuestions - 1, prev + 1))
                          }
                          className="btn btn-primary px-5 py-2.5 text-xs sm:text-sm font-semibold gap-1.5 cursor-pointer"
                        >
                          <span>Câu tiếp theo</span>
                          <ChevronRight size={16} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsSubmitModalOpen(true)}
                          className="btn btn-primary px-5 py-2.5 text-xs sm:text-sm font-semibold gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 size={16} />
                          <span>Hoàn thành &amp; Nộp bài</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right: Question Navigator Grid */}
                  <aside className="lg:col-span-3 xl:col-span-3 bg-surface border border-border-default rounded-2xl p-5 shadow-2xs flex flex-col justify-between gap-4">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                          Bảng câu hỏi
                        </h3>
                        <span className="text-xs font-semibold text-primary">
                          {answeredCount}/{exam.totalQuestions}
                        </span>
                      </div>

                      <div className="grid grid-cols-5 gap-2">
                        {exam.questions.map((q, idx) => {
                          const isCurrent = idx === currentIndex;
                          const isAnswered = Boolean(answers[q.id]);
                          const isFlagged = flaggedIds.has(q.id);
                          return (
                            <button
                              key={q.id}
                              type="button"
                              onClick={() => setCurrentIndex(idx)}
                              className={`relative h-10 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center justify-center ${
                                isCurrent
                                  ? 'bg-primary text-white border-primary ring-2 ring-primary-500/30'
                                  : isAnswered
                                  ? 'bg-primary-subtle text-primary border-primary/40'
                                  : 'bg-canvas text-text-secondary hover:text-text-primary border-border-default'
                              }`}
                            >
                              {idx + 1}
                              {isFlagged && (
                                <span
                                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-surface"
                                  title="Đã đánh dấu xem lại"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Legend */}
                    <div className="pt-4 border-t border-border-subtle space-y-2 text-xs text-text-muted">
                      <div className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 rounded bg-primary-subtle border border-primary/40 inline-block" />
                        <span>Đã trả lời ({answeredCount})</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 rounded bg-canvas border border-border-default inline-block" />
                        <span>Chưa làm ({exam.totalQuestions - answeredCount})</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
                        <span>Đánh dấu xem lại ({flaggedIds.size})</span>
                      </div>
                    </div>
                  </aside>
                </div>
              </div>
            )}

            {/* ============================================================
                PHASE 3: RESULT & DETAILED REVIEW
               ============================================================ */}
            {phase === 'result' && exam && (
              <div className="max-w-5xl mx-auto w-full space-y-6 pb-10">
                {/* Score Summary Card */}
                <section className="bg-surface border border-border-default rounded-2xl p-6 shadow-xs">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-primary-subtle text-primary flex items-center justify-center shrink-0">
                        <Trophy size={30} />
                      </div>
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                          Kết quả bài thi thử · {exam.subjectTitle}
                        </div>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="text-3xl font-extrabold text-primary">
                            {resultStats.score10.toFixed(2)}
                          </span>
                          <span className="text-sm font-medium text-text-muted">/ 10 điểm</span>
                          <span className="ml-2 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary-subtle text-primary">
                            {resultStats.percent}% chính xác
                          </span>
                        </div>
                        <div className="text-xs text-text-muted mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span>
                            Thời gian làm:{' '}
                            <strong className="text-text-primary">
                              {formatTime(elapsedSeconds)} / {exam.durationMinutes}:00
                            </strong>
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            Đúng: {resultStats.correct}
                          </span>
                          <span className="text-rose-600 dark:text-rose-400 font-medium">
                            Sai: {resultStats.wrong}
                          </span>
                          <span>Bỏ trống: {resultStats.unanswered}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleRetakeSameExam}
                        className="btn btn-secondary px-4 py-2 text-xs font-semibold gap-1.5 cursor-pointer"
                      >
                        <RotateCcw size={14} />
                        <span>Làm lại đề này</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleNewExam}
                        className="btn btn-primary px-4 py-2 text-xs font-semibold gap-1.5 cursor-pointer"
                      >
                        <Sparkles size={14} />
                        <span>Tạo đề mới</span>
                      </button>
                    </div>
                  </div>

                  {/* Difficulty Breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-5 border-t border-border-subtle">
                    {(['easy', 'medium', 'hard'] as Difficulty[]).map((diff) => {
                      const stat = resultStats.byDiff[diff];
                      const meta = DIFFICULTY_META[diff];
                      const pct = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
                      return (
                        <div
                          key={diff}
                          className="p-3 rounded-xl bg-canvas border border-border-subtle flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2">
                            <span className={`w-2.5 h-2.5 rounded-full ${meta.dotClass}`} />
                            <span className="text-xs font-semibold text-text-primary">
                              Mức {meta.label}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-text-primary">
                            {stat.correct}/{stat.total}{' '}
                            <span className="text-text-muted font-normal">({pct}%)</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Review Filter Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-base font-bold text-text-primary">
                    Chi tiết đáp án &amp; giải thích
                  </h3>
                  <div className="flex items-center gap-1.5 bg-surface p-1 rounded-xl border border-border-default">
                    {(
                      [
                        { id: 'all' as ReviewFilter, label: `Tất cả (${exam.totalQuestions})` },
                        { id: 'wrong' as ReviewFilter, label: `Làm sai (${resultStats.wrong})` },
                        { id: 'correct' as ReviewFilter, label: `Làm đúng (${resultStats.correct})` },
                        { id: 'unanswered' as ReviewFilter, label: `Bỏ trống (${resultStats.unanswered})` },
                      ]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setReviewFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          reviewFilter === tab.id
                            ? 'bg-primary text-white'
                            : 'text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Detailed Questions List */}
                <div className="space-y-4">
                  {filteredReviewQuestions.length === 0 ? (
                    <div className="bg-surface border border-border-default rounded-2xl p-8 text-center text-sm text-text-muted">
                      Không có câu hỏi nào trong mục lọc này.
                    </div>
                  ) : (
                    filteredReviewQuestions.map(({ q, idx, chosenId, status }) => (
                      <article
                        key={q.id}
                        className="bg-surface border border-border-default rounded-2xl p-5 shadow-2xs space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-text-primary">
                              Câu {idx + 1}
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                                DIFFICULTY_META[q.difficulty].badgeClass
                              }`}
                            >
                              {DIFFICULTY_META[q.difficulty].label}
                            </span>
                            {status === 'correct' && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 size={14} /> Chính xác
                              </span>
                            )}
                            {status === 'wrong' && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                                <XCircle size={14} /> Chưa chính xác
                              </span>
                            )}
                            {status === 'unanswered' && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                                <AlertTriangle size={14} /> Chưa chọn đáp án
                              </span>
                            )}
                          </div>

                          <Link
                            href={`/documents/${q.documentId}`}
                            className="text-[11px] text-primary hover:underline inline-flex items-center gap-1 max-w-[220px] truncate"
                          >
                            <FileText size={11} className="shrink-0" />
                            <span className="truncate">{q.documentTitle}</span>
                          </Link>
                        </div>

                        <RichText content={q.question} className="text-sm font-medium text-text-primary leading-6" />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, optIdx) => {
                            const letter = String.fromCharCode(65 + optIdx);
                            const isUserPick = chosenId === opt.id;
                            const isRight = opt.isCorrect;

                            let optionStyle =
                              'bg-canvas border-border-subtle text-text-secondary';
                            if (isRight) {
                              optionStyle =
                                'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-200 font-medium';
                            } else if (isUserPick && !isRight) {
                              optionStyle =
                                'bg-rose-500/10 border-rose-500/40 text-rose-800 dark:text-rose-200 font-medium';
                            }

                            return (
                              <div
                                key={opt.id}
                                className={`p-3 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 ${optionStyle}`}
                              >
                                <span className="font-bold shrink-0">{letter}.</span>
                                <div className="flex-1">
                                  <RichText content={opt.text} className="text-xs sm:text-sm leading-5" />
                                </div>
                                {isRight && (
                                  <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                                )}
                                {isUserPick && !isRight && (
                                  <XCircle size={15} className="text-rose-600 shrink-0 mt-0.5" />
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {q.explanation && (
                          <div className="p-3.5 rounded-xl bg-primary-subtle/40 border border-primary/20 text-xs sm:text-sm">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-primary mb-1">
                              Giải thích chi tiết
                            </div>
                            <RichText content={q.explanation} className="text-xs sm:text-sm text-text-primary leading-6" />
                          </div>
                        )}
                      </article>
                    ))
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Confirm Submit Modal */}
      <ConfirmModal
        isOpen={isSubmitModalOpen}
        title="Xác nhận nộp bài thi?"
        description={
          exam
            ? answeredCount < exam.totalQuestions
              ? `Bạn mới hoàn thành ${answeredCount}/${exam.totalQuestions} câu (còn ${
                  exam.totalQuestions - answeredCount
                } câu chưa chọn đáp án). Bạn có chắc chắn muốn nộp bài ngay bây giờ?`
              : `Bạn đã hoàn thành toàn bộ ${exam.totalQuestions}/${exam.totalQuestions} câu hỏi. Xác nhận nộp bài để xem điểm và lời giải chi tiết?`
            : ''
        }
        confirmLabel="Nộp bài ngay"
        variant="primary"
        onConfirm={() => finishExam(false)}
        onCancel={() => setIsSubmitModalOpen(false)}
      />
    </div>
  );
}
