'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Clock,
  Play,
  Loader2,
  Check,
  CheckCircle2,
  X,
  XCircle,
  Flag,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Plus,
  Minus,
  BookOpen,
  FileText,
  AlertTriangle,
  UploadCloud,
  History,
  ArrowLeft,
  RefreshCw,
  Infinity as InfinityIcon,
  Target,
  MinusCircle,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { RichText } from '@/components/common/RichText';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { ExamHistoryPanel } from '@/components/mock-exam/ExamHistoryPanel';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import type { MockExamAttemptSummary, Subject } from '@/types';
import { aiApi, documentsApi, subjectsApi } from '@/lib/api';
import { getSubjectColor } from '@/lib/subjectColors';

type ExamPhase = 'setup' | 'taking' | 'result';
type MockExamViewTab = 'create' | 'history';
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
  { easy: 4, medium: 4, hard: 2 },
  { easy: 5, medium: 6, hard: 4 },
  { easy: 8, medium: 8, hard: 4 },
  { easy: 12, medium: 12, hard: 6 },
];

const TIME_PRESETS = [5, 10, 15, 30, 45, 60];

const DIFFICULTY_BADGE_CLASS =
  'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100/90 text-slate-700 border border-slate-200/70 dark:bg-zinc-800/80 dark:text-zinc-300 dark:border-zinc-700/70';

const DIFFICULTY_META: Record<
  Difficulty,
  { setupTone: string; dotClass: string }
> = {
  easy: {
    setupTone: 'bg-sky-500 dark:bg-sky-400',
    dotClass: 'bg-sky-500',
  },
  medium: {
    setupTone: 'bg-indigo-500 dark:bg-indigo-400',
    dotClass: 'bg-indigo-500',
  },
  hard: {
    setupTone: 'bg-amber-500 dark:bg-amber-400',
    dotClass: 'bg-amber-500',
  },
};

const card = 'bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] p-6 shadow-xs';
const hint = 'text-xs text-zinc-500 dark:text-zinc-400';
const counterButton = 'grid size-9 place-items-center rounded-lg cursor-pointer enabled:hover:bg-black/5 dark:enabled:hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed';

function SubjectDot({ subject }: { subject: Subject }) {
  return <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: getSubjectColor(subject) }} />;
}

function Step({ number, title, subtitle }: { number: string; title: string; subtitle?: string }) {
  return (
    <div>
      <h2 className="flex items-center gap-2 font-semibold">
        <span className="grid w-6 h-6 place-items-center rounded-full bg-sky-50 text-sky-600 text-xs font-bold dark:bg-sky-500/10 dark:text-sky-300">
          {number}
        </span>
        {title}
      </h2>
      {subtitle && <p className={`ml-8 mt-1 ${hint}`}>{subtitle}</p>}
    </div>
  );
}

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function MockExamPageContent() {
  const { showToast } = useToast();
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const searchParams = useSearchParams();
  const paramSubjectId = searchParams.get('subjectId');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const paramDocId = searchParams.get('docId');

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
  const [activeView, setActiveView] = useState<MockExamViewTab>('create');
  const [phase, setPhase] = useState<ExamPhase>('setup');
  const [exam, setExam] = useState<MockExamData | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState<boolean>(false);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  // Exam History & Retry state
  const [attempts, setAttempts] = useState<MockExamAttemptSummary[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(true);
  const [reviewingAttemptId, setReviewingAttemptId] = useState<string | null>(null);
  const [retryingAttemptId, setRetryingAttemptId] = useState<string | null>(null);
  const [isReviewingFromHistory, setIsReviewingFromHistory] = useState<boolean>(false);
  const [isRetrySession, setIsRetrySession] = useState<boolean>(false);
  const [isUntimedPractice, setIsUntimedPractice] = useState<boolean>(false);
  const [pendingDeleteAttempt, setPendingDeleteAttempt] =
    useState<MockExamAttemptSummary | null>(null);
  const [isDeletingAttempt, setIsDeletingAttempt] = useState<boolean>(false);

  // Refs to ensure auto-save always has fresh values and never double-saves
  const hasSavedAttemptRef = useRef<boolean>(false);
  const answersRef = useRef<Record<string, string>>({});
  const elapsedRef = useRef<number>(0);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    elapsedRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  const fetchHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const list = await aiApi.listMockExamAttempts();
      setAttempts(list);
    } catch {
      setAttempts([]);
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void fetchHistory();
  }, [user, fetchHistory]);

  useEffect(() => {
    if (activeView === 'history' && user) {
      void fetchHistory();
    }
  }, [activeView, user, fetchHistory]);

  useEffect(() => {
    let cancelled = false;
    setIsLoadingSubjects(true);
    const subjectId = !paramSubjectId && paramDocId
      ? documentsApi.getById(encodeURIComponent(paramDocId)).then((doc) => doc.subjectId).catch(() => null)
      : paramSubjectId;

    Promise.all([subjectsApi.getAll(), subjectId])
      .then(([list, requestedId]) => {
        if (cancelled) return;
        setSubjects(list);
        const available = list.filter((subject) => (subject.totalDocuments ?? 0) > 0);
        const initial = available.find((subject) => String(subject.id) === String(requestedId)) ?? available[0];
        setSelectedSubjectId(initial ? String(initial.id) : '');
      })
      .catch(() => { if (!cancelled) setSubjects([]); })
      .finally(() => { if (!cancelled) setIsLoadingSubjects(false); });
    return () => { cancelled = true; };
  }, [paramSubjectId, paramDocId]);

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

  const levels = [
    { key: 'easy', value: easyCount, description: t('quiz.mockEasyDesc') },
    { key: 'medium', value: mediumCount, description: t('quiz.mockMediumDesc') },
    { key: 'hard', value: hardCount, description: t('quiz.mockHardDesc') },
  ] as const;

  const selectedSubject = useMemo(
    () => subjects.find((s) => String(s.id) === String(selectedSubjectId)) || null,
    [subjects, selectedSubjectId]
  );

  const finishExam = useCallback(
    (autoSubmitted = false) => {
      setIsSubmitModalOpen(false);
      setIsReviewingFromHistory(false);
      setPhase('result');
      setReviewFilter('all');
      if (autoSubmitted) {
        showToast(t('quiz.mockTimeUpToast'), 'info');
      } else {
        showToast(t('quiz.mockSubmitSuccessToast'), 'success');
      }

      if (exam && !hasSavedAttemptRef.current) {
        hasSavedAttemptRef.current = true;
        const timeSpent = autoSubmitted
          ? exam.durationMinutes * 60
          : elapsedRef.current;
        aiApi
          .saveMockExamAttempt({
            subjectId: exam.subjectId || null,
            subjectName: exam.subjectTitle,
            durationMinutes: exam.durationMinutes,
            isRetry: isRetrySession,
            timeSpentSeconds: timeSpent,
            questions: exam.questions,
            userAnswers: answersRef.current,
          })
          .then((saved) => {
            setAttempts((prev) => [
              saved,
              ...prev.filter((item) => item.id !== saved.id),
            ]);
          })
          .catch((err: unknown) => {
            console.error('Failed to save mock exam attempt:', err);
            hasSavedAttemptRef.current = false;
            showToast(
              err instanceof Error ? err.message : t('quiz.mockHistoryLoadError'),
              'error'
            );
          });
      }
    },
    [exam, isRetrySession, showToast, t]
  );

  // Live countdown timer during exam (or elapsed stopwatch when untimed practice is active)
  useEffect(() => {
    if (phase !== 'taking' || !exam) return;

    const timer = window.setInterval(() => {
      if (!isUntimedPractice) {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            window.clearInterval(timer);
            setElapsedSeconds(exam.durationMinutes * 60);
            finishExam(true);
            return 0;
          }
          return prev - 1;
        });
      }
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, exam, isUntimedPractice, finishExam]);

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
      showToast(t('quiz.mockSubjectLabel'), 'error');
      return;
    }
    if (totalQuestions < 1) {
      showToast(t('quiz.mockMin'), 'error');
      return;
    }
    if (totalQuestions > 40) {
      showToast(t('quiz.mockMax'), 'error');
      return;
    }
    if (durationMinutes < 1 || durationMinutes > 180) {
      showToast(t('quiz.mockInvalidTime'), 'error');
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
      hasSavedAttemptRef.current = false;
      setIsReviewingFromHistory(false);
      setIsRetrySession(false);
      setIsUntimedPractice(false);
      setPhase('taking');
      showToast(
        t('quiz.mockReady', { count: generated.totalQuestions, subject: generated.subjectTitle }),
        'success'
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : t('quiz.mockFailed');
      showToast(msg, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const startRetryWrongSession = useCallback(
    (sourceExam: MockExamData, sourceAnswers: Record<string, string>) => {
      const missed = sourceExam.questions.filter((q) => {
        const chosenId = sourceAnswers[q.id];
        if (!chosenId) return true;
        const chosenOpt = q.options.find((o) => o.id === chosenId);
        return !chosenOpt?.isCorrect;
      });
      if (missed.length === 0) return;

      const shuffledQuestions = shuffleArray(missed).map((q) => ({
        ...q,
        options: shuffleArray(q.options),
      }));
      const scaledMinutes = Math.max(5, Math.ceil(shuffledQuestions.length * 1.5));

      setExam({
        examId: `retry_${Date.now()}`,
        subjectId: sourceExam.subjectId,
        subjectTitle: sourceExam.subjectTitle,
        durationMinutes: scaledMinutes,
        totalQuestions: shuffledQuestions.length,
        easyCount: shuffledQuestions.filter((q) => q.difficulty === 'easy').length,
        mediumCount: shuffledQuestions.filter((q) => q.difficulty === 'medium').length,
        hardCount: shuffledQuestions.filter((q) => q.difficulty === 'hard').length,
        questions: shuffledQuestions,
      });
      setAnswers({});
      setFlaggedIds(new Set());
      setCurrentIndex(0);
      setRemainingSeconds(scaledMinutes * 60);
      setElapsedSeconds(0);
      hasSavedAttemptRef.current = false;
      setIsReviewingFromHistory(false);
      setIsRetrySession(true);
      setIsUntimedPractice(false);
      setPhase('taking');
      showToast(
        t('quiz.mockRetryStartedToast', { count: shuffledQuestions.length }),
        'info'
      );
    },
    [showToast, t]
  );

  const handleRetryWrongFromHistory = async (attempt: MockExamAttemptSummary) => {
    try {
      setRetryingAttemptId(attempt.id);
      const detail = await aiApi.getMockExamAttempt(attempt.id);
      const loadedExam: MockExamData = {
        examId: detail.id,
        subjectId: detail.subjectId || '',
        subjectTitle: detail.subjectName,
        durationMinutes: detail.durationMinutes,
        totalQuestions: detail.totalQuestions,
        easyCount: detail.difficultyBreakdown.easy,
        mediumCount: detail.difficultyBreakdown.medium,
        hardCount: detail.difficultyBreakdown.hard,
        questions: detail.questions,
      };
      startRetryWrongSession(loadedExam, detail.userAnswers || {});
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('quiz.mockHistoryReviewError'),
        'error'
      );
    } finally {
      setRetryingAttemptId(null);
    }
  };

  const handleRetakeSameExam = () => {
    if (!exam) return;
    setAnswers({});
    setFlaggedIds(new Set());
    setCurrentIndex(0);
    setRemainingSeconds(exam.durationMinutes * 60);
    setElapsedSeconds(0);
    hasSavedAttemptRef.current = false;
    setIsReviewingFromHistory(false);
    setIsUntimedPractice(false);
    setPhase('taking');
  };

  const handleNewExam = () => {
    setExam(null);
    setAnswers({});
    setFlaggedIds(new Set());
    setCurrentIndex(0);
    setIsReviewingFromHistory(false);
    setIsRetrySession(false);
    setIsUntimedPractice(false);
    setActiveView('create');
    setPhase('setup');
  };

  const handleBackToHistory = () => {
    setExam(null);
    setAnswers({});
    setFlaggedIds(new Set());
    setCurrentIndex(0);
    setIsReviewingFromHistory(false);
    setIsRetrySession(false);
    setIsUntimedPractice(false);
    setActiveView('history');
    setPhase('setup');
  };

  const handleReviewAttempt = async (attempt: MockExamAttemptSummary) => {
    try {
      setReviewingAttemptId(attempt.id);
      const detail = await aiApi.getMockExamAttempt(attempt.id);
      setExam({
        examId: detail.id,
        subjectId: detail.subjectId || '',
        subjectTitle: detail.subjectName,
        durationMinutes: detail.durationMinutes,
        totalQuestions: detail.totalQuestions,
        easyCount: detail.difficultyBreakdown.easy,
        mediumCount: detail.difficultyBreakdown.medium,
        hardCount: detail.difficultyBreakdown.hard,
        questions: detail.questions,
      });
      setAnswers(detail.userAnswers || {});
      setFlaggedIds(new Set());
      setElapsedSeconds(detail.timeSpentSeconds);
      setReviewFilter('all');
      setIsReviewingFromHistory(true);
      setIsRetrySession(detail.isRetry);
      hasSavedAttemptRef.current = true;
      setPhase('result');
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('quiz.mockHistoryReviewError'),
        'error'
      );
    } finally {
      setReviewingAttemptId(null);
    }
  };

  const handleRetakeFromHistory = (attempt: MockExamAttemptSummary) => {
    if (
      attempt.subjectId &&
      subjects.some(
        (s) =>
          String(s.id) === String(attempt.subjectId) &&
          (s.totalDocuments ?? 0) > 0
      )
    ) {
      setSelectedSubjectId(String(attempt.subjectId));
    }
    setEasyCount(attempt.difficultyBreakdown.easy);
    setMediumCount(attempt.difficultyBreakdown.medium);
    setHardCount(attempt.difficultyBreakdown.hard);
    setDurationMinutes(attempt.durationMinutes || 15);
    setActiveView('create');
    setPhase('setup');
    showToast(
      t('quiz.mockHistoryRetakeReady', { subject: attempt.subjectName }),
      'info'
    );
  };

  const handleConfirmDeleteAttempt = async () => {
    if (!pendingDeleteAttempt) return;
    try {
      setIsDeletingAttempt(true);
      await aiApi.deleteMockExamAttempt(pendingDeleteAttempt.id);
      setAttempts((prev) => prev.filter((a) => a.id !== pendingDeleteAttempt.id));
      setPendingDeleteAttempt(null);
      showToast(t('quiz.mockHistoryDeletedToast'), 'success');
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsDeletingAttempt(false);
    }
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
          pageTitle={t('nav.mockExam')}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        <div className="dms-content-wrapper bg-[#F4F7FB] dark:bg-zinc-950">
          <main className="dms-main-view bg-[#F4F7FB] dark:bg-zinc-950">
            {/* ============================================================
                PHASE 1: EXAM SETUP & EXAM HISTORY
               ============================================================ */}
            {phase === 'setup' && (
              <div className="w-full max-w-none space-y-6 pb-8">
                {/* Page Header + Top Segmented Pill Switch (Create Exam | Exam History) */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/70 dark:border-white/[0.06]">
                  <div className="min-w-0">
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
                      {t('quiz.mockExamTitle')}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
                      {t('quiz.mockExamSubtitle')}
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06] shadow-sm self-start sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveView('create')}
                      className={`h-8 px-3.5 rounded-lg text-xs inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                        activeView === 'create'
                          ? 'bg-sky-50 text-sky-700 font-semibold dark:bg-sky-500/15 dark:text-sky-300'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 font-medium'
                      }`}
                    >
                      <Plus size={13} />
                      <span>{t('quiz.mockTabCreate')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveView('history')}
                      className={`h-8 px-3.5 rounded-lg text-xs inline-flex items-center gap-2 transition-all cursor-pointer ${
                        activeView === 'history'
                          ? 'bg-sky-50 text-sky-700 font-semibold dark:bg-sky-500/15 dark:text-sky-300'
                          : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 font-medium'
                      }`}
                    >
                      <History size={13} />
                      <span>{t('quiz.mockTabHistory')}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums leading-none ${
                          activeView === 'history'
                            ? 'bg-white/90 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200'
                            : 'bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {attempts.length}
                      </span>
                    </button>
                  </div>
                </div>

                {activeView === 'history' ? (
                  <ExamHistoryPanel
                    attempts={attempts}
                    subjects={subjects}
                    isLoading={isLoadingHistory}
                    reviewingId={reviewingAttemptId}
                    retryingId={retryingAttemptId}
                    onReview={(item) => void handleReviewAttempt(item)}
                    onRetryWrong={(item) => void handleRetryWrongFromHistory(item)}
                    onRetake={handleRetakeFromHistory}
                    onRequestDelete={(item) => setPendingDeleteAttempt(item)}
                    onGoCreate={() => setActiveView('create')}
                  />
                ) : isLoadingSubjects ? (
                  <div className="flex flex-col lg:flex-row gap-6 animate-pulse w-full">
                    <div className="flex-1 h-96 rounded-xl bg-zinc-200/70 dark:bg-zinc-800/60" />
                    <div className="w-full lg:w-96 shrink-0 h-72 rounded-xl bg-zinc-200/70 dark:bg-zinc-800/60" />
                  </div>
                ) : subjects.length === 0 ? (
                  <div className="bg-white dark:bg-zinc-900/70 border border-zinc-200/90 dark:border-white/[0.08] rounded-xl p-10 text-center">
                    <div className="w-11 h-11 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-white/[0.06] text-zinc-500 dark:text-zinc-400 flex items-center justify-center mx-auto mb-3">
                      <BookOpen size={20} />
                    </div>
                    <h3 className="font-semibold text-base text-zinc-900 dark:text-zinc-100 mb-1">
                      {t('quiz.mockEmpty')}
                    </h3>
                    <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mb-5 max-w-md mx-auto">
                      {t('quiz.mockEmptyHint')}
                    </p>
                    <Link
                      href="/dashboard"
                      className="h-9 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors"
                    >
                      <UploadCloud size={15} />
                      <span>{t('quiz.mockUpload')}</span>
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-sm text-zinc-900 dark:text-zinc-100">
                    <fieldset disabled={isGenerating} className="min-w-0 lg:col-span-8 space-y-5">
                      <section className={card}>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <Step number="01" title={t('quiz.mockSubjectLabel')} />
                          <p className={hint}>{t('quiz.mockSubjectHint')}</p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                          {subjects.map((subject) => {
                            const count = subject.totalDocuments ?? 0;
                            const selected = selectedSubjectId === String(subject.id);
                            return (
                              <button
                                key={subject.id}
                                disabled={!count}
                                aria-pressed={selected}
                                onClick={() => setSelectedSubjectId(String(subject.id))}
                                className={`rounded-xl border p-3 text-left transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                                  selected
                                    ? 'bg-sky-50/70 border-sky-500 ring-1 ring-sky-500/20 dark:bg-sky-500/10 dark:border-sky-400'
                                    : 'border-slate-200 dark:border-white/10 enabled:hover:border-sky-300 dark:enabled:hover:border-sky-600'
                                }`}
                              >
                                <span className="flex items-center gap-2 font-semibold">
                                  <SubjectDot subject={subject} />
                                  <span className="truncate" title={subject.title}>{subject.title}</span>
                                  {selected && <CheckCircle2 size={16} className="ml-auto shrink-0 text-sky-600 dark:text-sky-400" />}
                                </span>
                                <span className={`mt-1.5 block truncate pl-4 ${hint}`}>
                                  {subject.code && subject.code !== 'SUB' && `${subject.code} · `}
                                  {count ? t('common.documentsCount', { count }) : t('quiz.mockNoDocs')}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </section>

                      <section className={card}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <Step number="02" title={t('quiz.mockCountLabel')} subtitle={t('quiz.mockTotalLimit', { total: totalQuestions })} />
                          <div className="inline-flex rounded-full bg-slate-100 p-1 dark:bg-zinc-800">
                            {TOTAL_PRESETS.map(({ easy, medium, hard }) => {
                              const count = easy + medium + hard;
                              const active = easyCount === easy && mediumCount === medium && hardCount === hard;
                              return (
                                <button
                                  key={count}
                                  aria-pressed={active}
                                  aria-label={t('quiz.mockQuestions', { count })}
                                  onClick={() => {
                                    setEasyCount(easy);
                                    setMediumCount(medium);
                                    setHardCount(hard);
                                  }}
                                  className={`h-8 px-2.5 sm:px-3 rounded-full text-xs font-semibold transition cursor-pointer ${
                                    active ? 'bg-white shadow-xs dark:bg-zinc-700' : 'text-slate-600 dark:text-zinc-400 hover:text-sky-600'
                                  }`}
                                >
                                  {count === 30 ? t('quiz.mockQuestions', { count }) : count}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div aria-hidden="true" className="h-2 rounded-full overflow-hidden flex gap-0.5 my-4 bg-slate-100 dark:bg-zinc-800">
                          {levels.map(({ key, value }) => value > 0 && (
                            <span key={key} style={{ flexGrow: value }} className={`basis-0 motion-safe:transition-[flex-grow] duration-300 ${DIFFICULTY_META[key].setupTone}`} />
                          ))}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                          {levels.map(({ key, value, description }) => {
                            const meta = DIFFICULTY_META[key];
                            const label = t(`quiz.${key}`);
                            return (
                              <div key={key} className="rounded-xl p-3 bg-slate-50/70 border border-slate-200/80 hover:border-slate-300 transition dark:bg-zinc-800/40 dark:border-zinc-800 dark:hover:border-zinc-700">
                                <div className="flex items-center gap-2 font-semibold">
                                  <span className={`size-2.5 rounded-full ${meta.setupTone}`} />
                                  {label}
                                </div>
                                <p className={`mt-1 mb-3 ${hint}`}>{description}</p>
                                <div className="flex h-9 items-center rounded-lg border border-slate-200/90 bg-white dark:border-zinc-700 dark:bg-zinc-900">
                                  <button className={counterButton} aria-label={t('quiz.mockDecrease', { label })}
                                    disabled={!value} onClick={() => adjustCount(key, -1)}>
                                    <Minus size={15} />
                                  </button>
                                  <input
                                    type="number" min={0} max={Math.min(30, 40 - totalQuestions + value)}
                                    aria-label={label} value={value}
                                    onChange={(e) => adjustCount(key, (parseInt(e.target.value, 10) || 0) - value)}
                                    className="h-full min-w-0 flex-1 bg-transparent text-center font-semibold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                  <button className={counterButton} aria-label={t('quiz.mockIncrease', { label })}
                                    disabled={totalQuestions >= 40 || value >= 30} onClick={() => adjustCount(key, 1)}>
                                    <Plus size={15} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>

                      <section className={`${card} flex flex-wrap items-center justify-between gap-3`}>
                        <Step number="03" title={t('quiz.mockTimeLabel')} subtitle={t('quiz.mockTimeHint')} />
                        <div className="flex flex-wrap items-center gap-1.5">
                          {TIME_PRESETS.map((minutes) => (
                            <button
                              key={minutes}
                              aria-pressed={minutes === durationMinutes}
                              onClick={() => setDurationMinutes(minutes)}
                              className={`h-9 rounded-full border px-2.5 text-xs cursor-pointer transition ${
                                minutes === durationMinutes
                                  ? 'bg-sky-50 text-sky-700 border-sky-200 font-semibold dark:bg-sky-500/10 dark:border-sky-500/40 dark:text-sky-300'
                                  : 'border-slate-200 hover:border-sky-400 dark:border-white/10 dark:hover:border-sky-500'
                              }`}
                            >
                              {minutes}{t('quiz.mockMinuteShort')}
                            </button>
                          ))}
                          <label className="flex h-9 items-center rounded-lg border border-slate-200 dark:border-white/10 px-2 focus-within:border-sky-500">
                            <input type="number" min={1} max={180} value={durationMinutes}
                              aria-label={t('quiz.mockTimeLabel')}
                              onChange={(e) => setDurationMinutes(Math.max(1, Math.min(180, parseInt(e.target.value, 10) || 1)))}
                              className="w-11 bg-transparent text-center font-semibold outline-none" />
                            <span className={hint}>{t('common.minutes')}</span>
                          </label>
                        </div>
                      </section>
                    </fieldset>

                    <aside className={`${card} lg:col-span-4 lg:sticky lg:top-6`}>
                      <h2 className="text-base font-semibold">{t('quiz.mockSummaryTitle')}</h2>
                      <dl className="my-5 space-y-4 border-y border-slate-100 py-5 dark:border-white/[0.06] [&_dt]:text-zinc-500 dark:[&_dt]:text-zinc-400">
                        <div className="flex flex-wrap justify-between gap-2">
                          <dt>{t('quiz.mockSummarySubject')}</dt>
                          <dd className="flex items-center gap-2 font-semibold min-w-0">
                            {selectedSubject && <SubjectDot subject={selectedSubject} />}
                            <span className="break-words min-w-0">{selectedSubject?.title ?? '—'}</span>
                          </dd>
                        </div>
                        <div className="flex items-center justify-between">
                          <dt>{t('quiz.mockSummaryTotal')}</dt>
                          <dd className="text-lg font-bold tabular-nums">{totalQuestions}</dd>
                        </div>
                        <div className="flex items-center justify-between">
                          <dt>{t('quiz.mockSummaryDuration')}</dt>
                          <dd className="font-semibold">{durationMinutes} {t('common.minutes')}</dd>
                        </div>
                        <div>
                          <dt>{t('quiz.mockSummaryBreakdown')}</dt>
                          <dd className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                            {levels.map(({ key, value }) => (
                              <span key={key} className="inline-flex items-center gap-1.5 text-sm font-medium tabular-nums">
                                <span className={`size-2.5 rounded-full ${DIFFICULTY_META[key].setupTone}`} />
                                {value} {key === 'medium' ? t('quiz.mockMediumShort') : t(`quiz.${key}`)}
                              </span>
                            ))}
                          </dd>
                        </div>
                      </dl>
                      {!selectedSubject && <p className="mb-4 text-xs text-amber-700 dark:text-amber-300">{t('quiz.mockNoDocsWarning')}</p>}
                      <button
                        onClick={handleStartExam}
                        disabled={isGenerating || !selectedSubject || totalQuestions < 1}
                        aria-busy={isGenerating}
                        className="flex items-center justify-center gap-2 w-full h-11 rounded-xl font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {isGenerating ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                        {t(isGenerating ? 'quiz.mockGenerating' : 'quiz.mockStartButton')}
                      </button>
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
                <div className="sticky top-0 z-20 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xs border border-zinc-200/90 dark:border-white/[0.08] rounded-2xl px-4 sm:px-5 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {exam.subjectTitle}
                      </h2>
                      {isRetrySession && (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/70 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/25 shrink-0 tabular-nums">
                          {t('quiz.mockRetryModeBadge', { count: exam.totalQuestions })}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                      {t('quiz.mockAnswered', { answered: answeredCount, total: exam.totalQuestions })}
                      {flaggedIds.size > 0 && (
                        <> · {t('quiz.mockFlagged', { count: flaggedIds.size })}</>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {isRetrySession && (
                      <button
                        type="button"
                        onClick={() => setIsUntimedPractice((prev) => !prev)}
                        className={`h-10 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isUntimedPractice
                            ? 'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30'
                            : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border-slate-200/80 dark:border-white/[0.08] hover:bg-slate-50 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <InfinityIcon size={14} />
                        <span>{t('quiz.mockRetryUntimedToggle')}</span>
                      </button>
                    )}

                    {/* Live Countdown Timer (or Elapsed Stopwatch in Untimed Mode) */}
                    <div
                      className={`px-3.5 py-2 rounded-xl border font-mono text-base font-bold tabular-nums inline-flex items-center gap-2 transition-colors ${
                        isUntimedPractice
                          ? 'bg-slate-50 dark:bg-zinc-950 border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-zinc-200'
                          : isTimeCritical
                            ? 'bg-rose-500/10 border-rose-500/40 text-rose-600 dark:text-rose-400 animate-pulse'
                            : isTimeWarning
                              ? 'bg-amber-500/10 border-amber-500/40 text-amber-600 dark:text-amber-400'
                              : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      <Clock size={16} />
                      <span>
                        {isUntimedPractice
                          ? formatTime(elapsedSeconds)
                          : formatTime(remainingSeconds)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsSubmitModalOpen(true)}
                      className="h-10 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                    >
                      {t('quiz.mockSubmit')}
                    </button>
                  </div>
                </div>

                {/* Full-height 2-Column Exam Workspace */}
                <div className="flex-1 flex flex-col lg:flex-row gap-5 items-stretch w-full">
                  {/* Left: Full-screen Current Question Card */}
                  <div className="flex-1 min-w-0 w-full bg-white dark:bg-zinc-900/70 border border-zinc-200/90 dark:border-white/[0.08] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
                    <div className="space-y-6">
                      {/* Question Meta (không hiện mức độ Dễ/TB/Khó lúc đang làm bài) */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-zinc-100 dark:border-white/[0.06]">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="text-base font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">
                            {t('quiz.mockQuestionOf', { current: currentIndex + 1, total: exam.totalQuestions })}
                          </span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1 max-w-[280px] truncate">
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
                              : 'bg-zinc-50 dark:bg-zinc-950/60 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 border-zinc-200 dark:border-white/[0.08]'
                          }`}
                        >
                          <Flag size={13} />
                          <span>
                            {flaggedIds.has(activeQuestion.id) ? t('quiz.mockFlaggedButton') : t('quiz.mockFlagButton')}
                          </span>
                        </button>
                      </div>

                      {/* Question Stem */}
                      <div className="text-base sm:text-lg font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed">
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
                                  ? 'bg-zinc-100/70 dark:bg-zinc-800/70 border-zinc-900 dark:border-zinc-200 ring-1 ring-zinc-900/15 dark:ring-zinc-200/20'
                                  : 'bg-zinc-50/60 dark:bg-zinc-950/50 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50 border-zinc-200 dark:border-white/[0.08]'
                              }`}
                            >
                              <span
                                className={`w-8 h-8 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                  isChosen
                                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                                    : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-white/[0.08]'
                                }`}
                              >
                                {letter}
                              </span>
                              <div className="flex-1 text-sm sm:text-[15px] text-zinc-900 dark:text-zinc-100 pt-0.5">
                                <RichText content={opt.text} className="text-sm sm:text-[15px] leading-6" />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Prev / Next Navigation anchored at bottom */}
                    <div className="flex items-center justify-between pt-5 border-t border-zinc-100 dark:border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                        disabled={currentIndex === 0}
                        className="h-10 px-4 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer transition-colors"
                      >
                        <ChevronLeft size={16} />
                        <span>{t('quiz.mockPrevQuestion')}</span>
                      </button>

                      {currentIndex < exam.totalQuestions - 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentIndex((prev) => Math.min(exam.totalQuestions - 1, prev + 1))
                          }
                          className="h-10 px-5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <span>{t('quiz.mockNextQuestion')}</span>
                          <ChevronRight size={16} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsSubmitModalOpen(true)}
                          className="h-10 px-5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <CheckCircle2 size={16} />
                          <span>{t('quiz.mockFinishSubmit')}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right: Question Navigator Grid */}
                  <aside className="w-full lg:w-80 xl:w-96 shrink-0 bg-white dark:bg-zinc-900/70 border border-zinc-200/90 dark:border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          {t('quiz.mockQuestionMap')}
                        </h3>
                        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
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
                              className={`relative h-10 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center justify-center tabular-nums ${
                                isCurrent
                                  ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100 ring-2 ring-zinc-900/20 dark:ring-zinc-100/25'
                                  : isAnswered
                                  ? 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border-zinc-300 dark:border-zinc-700'
                                  : 'bg-zinc-50 dark:bg-zinc-950/60 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 border-zinc-200 dark:border-white/[0.08]'
                              }`}
                            >
                              {idx + 1}
                              {isFlagged && (
                                <span
                                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-white dark:border-zinc-900"
                                  title={t('quiz.mockFlaggedButton')}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Legend */}
                    <div className="pt-4 border-t border-zinc-100 dark:border-white/[0.06] space-y-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <div className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 rounded bg-zinc-200/80 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 inline-block" />
                        <span>{t('quiz.mockLegendAnswered', { count: answeredCount })}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 rounded bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-white/[0.08] inline-block" />
                        <span>{t('quiz.mockLegendUnanswered', { count: exam.totalQuestions - answeredCount })}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
                        <span>{t('quiz.mockLegendFlagged', { count: flaggedIds.size })}</span>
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
              <div className="w-full max-w-none space-y-6 pb-10">
                {/* Score Summary Card — Tight 2-Row Clean SaaS Layout */}
                <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm p-5 space-y-4">
                  {/* Top Row: Visual Score Ring + Meta (Left) | Compact Icon Stat Strip (Right) */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="flex items-center gap-5 min-w-0">
                      {/* Larger, Sharper Circular SVG Progress Ring (w-20 h-20) */}
                      <div className="relative w-20 h-20 shrink-0">
                        <svg viewBox="0 0 80 80" className="w-20 h-20 -rotate-90 overflow-visible">
                          <circle
                            cx="40"
                            cy="40"
                            r="32"
                            fill="none"
                            strokeWidth={6.5}
                            className="stroke-slate-100 dark:stroke-zinc-800"
                          />
                          <circle
                            cx="40"
                            cy="40"
                            r="32"
                            fill="none"
                            strokeWidth={6.5}
                            strokeLinecap="round"
                            strokeDasharray={2 * Math.PI * 32}
                            strokeDashoffset={
                              2 * Math.PI * 32 * (1 - resultStats.percent / 100)
                            }
                            className={`transition-all duration-500 ${
                              resultStats.percent >= 80
                                ? 'stroke-sky-500 drop-shadow-[0_2px_6px_rgba(14,165,233,0.35)]'
                                : resultStats.percent >= 50
                                  ? 'stroke-amber-500 drop-shadow-[0_2px_6px_rgba(245,158,11,0.35)]'
                                  : 'stroke-rose-500 drop-shadow-[0_2px_6px_rgba(244,63,94,0.32)]'
                            }`}
                          />
                        </svg>
                        <span className="absolute inset-0 flex items-center justify-center text-base font-extrabold tabular-nums text-slate-900 dark:text-white">
                          {resultStats.percent}%
                        </span>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100/90 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 border border-slate-200/70 dark:border-zinc-700/70">
                            <BookOpen size={13} className="text-sky-600 dark:text-sky-400 shrink-0" />
                            <span className="truncate max-w-[240px]">{exam.subjectTitle}</span>
                          </span>
                          {isRetrySession && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/70 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/25">
                              {t('quiz.mockRetryHistoryBadge')}
                            </span>
                          )}
                        </div>

                        <div className="flex items-baseline gap-2 flex-wrap mt-2">
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-5xl font-black tracking-tight tabular-nums text-slate-900 dark:text-white leading-none">
                              {resultStats.score10.toFixed(1)}
                            </span>
                            <span className="text-xl font-semibold text-slate-400 dark:text-zinc-500">
                              / 10
                            </span>
                          </div>

                          <span
                            className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border self-center ${
                              resultStats.percent >= 80
                                ? 'bg-sky-50 text-sky-700 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25'
                                : resultStats.percent >= 50
                                  ? 'bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25'
                                  : 'bg-rose-50 text-rose-600 border-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25'
                            }`}
                          >
                            {resultStats.percent >= 80
                              ? lang === 'en'
                                ? 'Excellent'
                                : 'Xuất sắc'
                              : resultStats.percent >= 50
                                ? lang === 'en'
                                  ? 'Good'
                                  : 'Khá'
                                : lang === 'en'
                                  ? 'Needs review'
                                  : 'Cần ôn thêm'}
                          </span>
                        </div>

                        <div className="text-sm text-slate-500 dark:text-zinc-400 flex flex-wrap items-center gap-3 mt-1.5 tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock size={14} className="text-slate-400 dark:text-zinc-500 shrink-0" />
                            <span>
                              {formatTime(elapsedSeconds)} / {exam.durationMinutes}:00
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Target size={14} className="text-slate-400 dark:text-zinc-500 shrink-0" />
                            <span>
                              {lang === 'en'
                                ? `${resultStats.correct}/${exam.totalQuestions} correct`
                                : `${resultStats.correct}/${exam.totalQuestions} câu đúng`}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Compact 3-Column Stat Strip with Icons */}
                    <div className="grid grid-cols-3 divide-x divide-slate-200/70 dark:divide-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40 rounded-xl border border-slate-200/60 dark:border-zinc-800 px-2 py-2.5 lg:min-w-[290px] shrink-0">
                      <div className="px-3 text-center">
                        <div className="inline-flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-zinc-400">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span>{lang === 'en' ? 'Correct' : 'Đúng'}</span>
                        </div>
                        <div className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-zinc-100 leading-none">
                          {resultStats.correct}
                        </div>
                      </div>

                      <div className="px-3 text-center">
                        <div className="inline-flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-zinc-400">
                          <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          <span>{lang === 'en' ? 'Wrong' : 'Sai'}</span>
                        </div>
                        <div className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-zinc-100 leading-none">
                          {resultStats.wrong}
                        </div>
                      </div>

                      <div className="px-3 text-center">
                        <div className="inline-flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-zinc-400">
                          <MinusCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{lang === 'en' ? 'Skipped' : 'Bỏ trống'}</span>
                        </div>
                        <div className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-zinc-100 leading-none">
                          {resultStats.unanswered}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Row: Compact Difficulty Pills (Left) | Action Buttons (Right) */}
                  <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {(['easy', 'medium', 'hard'] as Difficulty[]).map((diff) => {
                        const stat = resultStats.byDiff[diff];
                        const meta = DIFFICULTY_META[diff];
                        const pct =
                          stat.total > 0
                            ? Math.round((stat.correct / stat.total) * 100)
                            : 0;
                        return (
                          <div
                            key={diff}
                            className="bg-slate-50 dark:bg-zinc-800/50 border border-slate-200/70 dark:border-zinc-700/70 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-2 text-xs"
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
                            />
                            <span className="font-medium text-slate-600 dark:text-zinc-300">
                              {t(`quiz.${diff}`)}
                            </span>
                            <span className="w-10 h-1.5 rounded-full bg-slate-200/80 dark:bg-zinc-700 overflow-hidden shrink-0">
                              <span
                                style={{ width: `${pct}%` }}
                                className={`block h-full rounded-full transition-all duration-300 ${meta.dotClass}`}
                              />
                            </span>
                            <span className="font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                              {stat.correct}/{stat.total}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {resultStats.wrong + resultStats.unanswered > 0 && (
                        <button
                          type="button"
                          onClick={() => startRetryWrongSession(exam, answers)}
                          className="bg-gradient-to-b from-sky-400 to-sky-500 hover:to-sky-600 text-white shadow-sm shadow-sky-500/20 rounded-xl h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                          <RotateCcw size={13} />
                          <span>
                            {t('quiz.mockRetryWrongBtn', {
                              count: resultStats.wrong + resultStats.unanswered,
                            })}
                          </span>
                        </button>
                      )}
                      {isReviewingFromHistory && (
                        <button
                          type="button"
                          onClick={handleBackToHistory}
                          className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 rounded-xl h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <ArrowLeft size={13} />
                          <span>{t('quiz.mockHistoryBackBtn')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleRetakeSameExam}
                        className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 rounded-xl h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RefreshCw size={13} />
                        <span>{t('quiz.mockRetakeSame')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleNewExam}
                        className="bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 rounded-xl h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>{t('quiz.mockCreateNew')}</span>
                      </button>
                    </div>
                  </div>
                </section>

                {/* Review Filter Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    {t('quiz.mockReviewTitle')}
                  </h3>
                  <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-900 p-1 rounded-lg border border-zinc-200/80 dark:border-white/[0.06]">
                    {(
                      [
                        { id: 'all' as ReviewFilter, label: t('quiz.mockFilterAll', { count: exam.totalQuestions }) },
                        { id: 'wrong' as ReviewFilter, label: t('quiz.mockFilterWrong', { count: resultStats.wrong }) },
                        { id: 'correct' as ReviewFilter, label: t('quiz.mockFilterCorrect', { count: resultStats.correct }) },
                        { id: 'unanswered' as ReviewFilter, label: t('quiz.mockFilterUnanswered', { count: resultStats.unanswered }) },
                      ]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setReviewFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-md text-xs transition-all cursor-pointer ${
                          reviewFilter === tab.id
                            ? 'bg-white text-zinc-900 font-semibold shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 font-medium'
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
                    <div className="bg-white dark:bg-zinc-900/70 border border-zinc-200/90 dark:border-white/[0.08] rounded-2xl p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
                      {t('dashboard.commandNoResults')}
                    </div>
                  ) : (
                    filteredReviewQuestions.map(({ q, idx, chosenId, status }) => (
                      <article
                        key={q.id}
                        className="bg-white dark:bg-zinc-900/70 border border-zinc-200/90 dark:border-white/[0.08] rounded-2xl p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">
                              {t('quiz.mockQuestionOf', { current: idx + 1, total: exam.totalQuestions })}
                            </span>
                            <span className={DIFFICULTY_BADGE_CLASS}>
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${DIFFICULTY_META[q.difficulty].dotClass}`}
                              />
                              <span>{t(`quiz.${q.difficulty}`)}</span>
                            </span>
                            {status === 'correct' && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 size={14} /> {t('quiz.mockStatusCorrect')}
                              </span>
                            )}
                            {status === 'wrong' && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                                <XCircle size={14} /> {t('quiz.mockStatusWrong')}
                              </span>
                            )}
                            {status === 'unanswered' && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                                <AlertTriangle size={14} /> {t('quiz.mockStatusUnanswered')}
                              </span>
                            )}
                          </div>

                          <Link
                            href={`/documents/${q.documentId}`}
                            className="text-[11px] text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100 hover:underline inline-flex items-center gap-1 max-w-[220px] truncate transition-colors"
                          >
                            <FileText size={11} className="shrink-0" />
                            <span className="truncate">{q.documentTitle}</span>
                          </Link>
                        </div>

                        <RichText content={q.question} className="text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-6" />

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {q.options.map((opt, optIdx) => {
                            const letter = String.fromCharCode(65 + optIdx);
                            const isUserPick = chosenId === opt.id;
                            const isRight = opt.isCorrect;

                            const containerClass = isRight
                              ? 'bg-white dark:bg-zinc-900 border-emerald-500/40 dark:border-emerald-500/30 shadow-sm'
                              : isUserPick
                                ? 'bg-white dark:bg-zinc-900 border-rose-300/80 dark:border-rose-500/30'
                                : 'bg-slate-50/50 dark:bg-zinc-900/40 border-slate-200/60 dark:border-zinc-800/60 opacity-[0.65]';

                            const letterBadgeClass = isRight
                              ? 'bg-emerald-600 text-white'
                              : isUserPick
                                ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                                : 'bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400';

                            const textClass = isRight
                              ? 'text-slate-800 dark:text-zinc-200 font-medium'
                              : 'text-slate-600 dark:text-zinc-400';

                            return (
                              <div
                                key={opt.id}
                                className={`flex items-start gap-3 p-3.5 rounded-xl border transition ${containerClass}`}
                              >
                                <span
                                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${letterBadgeClass}`}
                                >
                                  {letter}
                                </span>
                                <div className={`flex-1 min-w-0 pt-0.5 ${textClass}`}>
                                  <RichText content={opt.text} className="text-xs sm:text-sm leading-5" />
                                </div>
                                {isRight && (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 shrink-0 pt-1 whitespace-nowrap">
                                    <Check size={14} strokeWidth={2.5} />
                                    <span>{lang === 'en' ? 'Correct' : 'Đáp án đúng'}</span>
                                  </span>
                                )}
                                {isUserPick && !isRight && (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 dark:text-rose-400 shrink-0 pt-1 whitespace-nowrap">
                                    <X size={14} strokeWidth={2.5} />
                                    <span>{lang === 'en' ? 'Your answer' : 'Bạn chọn'}</span>
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {q.explanation && (
                          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-white/[0.08] text-xs sm:text-sm">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1">
                              {t('quiz.explanation')}
                            </div>
                            <RichText content={q.explanation} className="text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 leading-6" />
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
        title={t('quiz.mockConfirmTitle')}
        description={
          exam ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50/90 dark:bg-zinc-800/60 border border-slate-200/70 dark:border-white/[0.06] px-3.5 py-2.5">
                <span className="text-xs font-medium text-slate-600 dark:text-zinc-300">
                  {lang === 'en' ? 'Answered questions' : 'Tiến độ làm bài'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                    answeredCount < exam.totalQuestions
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                  }`}
                >
                  {answeredCount}/{exam.totalQuestions}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {answeredCount < exam.totalQuestions
                  ? lang === 'en'
                    ? `${exam.totalQuestions - answeredCount} unanswered question(s) remaining. Submit anyway?`
                    : `Còn ${exam.totalQuestions - answeredCount} câu chưa chọn đáp án. Bạn vẫn muốn nộp bài chứ?`
                  : lang === 'en'
                    ? 'You have answered all questions and are ready to submit.'
                    : 'Bạn đã hoàn thành toàn bộ câu hỏi và sẵn sàng nộp bài.'}
              </p>
            </div>
          ) : (
            ''
          )
        }
        confirmLabel={t('quiz.mockConfirmSubmitNow')}
        cancelLabel={t('common.cancel')}
        variant={
          exam && answeredCount < exam.totalQuestions ? 'warning' : 'primary'
        }
        onConfirm={() => finishExam(false)}
        onCancel={() => setIsSubmitModalOpen(false)}
      />

      {/* Confirm Delete Exam Attempt Modal */}
      <ConfirmModal
        isOpen={Boolean(pendingDeleteAttempt)}
        title={t('quiz.mockHistoryDeleteTitle')}
        description={
          pendingDeleteAttempt
            ? t('quiz.mockHistoryDeleteDesc', {
                subject: pendingDeleteAttempt.subjectName,
              })
            : ''
        }
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        variant="danger"
        isLoading={isDeletingAttempt}
        onConfirm={() => void handleConfirmDeleteAttempt()}
        onCancel={() => !isDeletingAttempt && setPendingDeleteAttempt(null)}
      />
    </div>
  );
}

export default function MockExamPage() {
  return (
    <Suspense fallback={null}>
      <MockExamPageContent />
    </Suspense>
  );
}
