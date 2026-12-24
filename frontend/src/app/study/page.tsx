'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Play,
  Pause,
  RotateCcw,
  Square,
  Plus,
  Check,
  Trash2,
  Clock,
  Target,
  Flame,
  Search,
  X,
  Sparkles,
  MessageSquare,
  StickyNote,
  Headphones,
  Volume2,
  VolumeX,
  PanelRightClose,
  PanelRightOpen,
  Coffee,
  Bell,
  Loader2,
  CheckCircle2,
  CloudRain,
  Waves,
  Users,
  ArrowLeft,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { DocumentViewer } from '@/components/document-workspace/DocumentViewer';
import { SummaryTab } from '@/components/document-workspace/SummaryTab';
import { ChatRagTab } from '@/components/document-workspace/ChatRagTab';
import { useSessionNotes } from '@/components/study/useSessionNotes';
import { FileTypeVisual } from '@/components/FileTypeVisual';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { aiApi, documentsApi, studyApi, subjectsApi } from '@/lib/api';
import {
  ambientAudio,
  playSoftBellChime,
  type AmbientSoundType,
} from '@/lib/ambientAudio';
import type {
  ChatMessage,
  Document,
  StudySessionSaveResult,
  StudyStats,
  Subject,
  Summary,
} from '@/types';

type StudyPhase = 'setup' | 'focus';
type DurationPreset = '25' | '50' | 'custom';
type FocusRightTab = 'summary' | 'chat' | 'notes';
type TopbarPopover = null | 'pomodoro' | 'sound' | 'goals';
type TimerKind = 'focus' | 'break';

interface StudyTask {
  id: string;
  text: string;
  completed: boolean;
}

interface DocWorkspaceCache {
  extractedText: string | null;
  summary: Summary | null;
  messages: ChatMessage[];
  loaded: boolean;
}

const TASKS_STORAGE_KEY = 'docunest_study_tasks_v1';
const INTERACTION_THROTTLE_MS = 10_000;
const IDLE_TIMEOUT_MS = 3 * 60 * 1000; // 3 minutes
const HIDDEN_TAB_TIMEOUT_MS = 60 * 1000; // 60 seconds
const MIN_INTERACTIONS_FOR_STREAK = 3;

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function StudySpacePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramDocId = searchParams.get('docId');
  const paramSource = searchParams.get('source');
  const shouldAutoStart = Boolean(
    paramDocId && searchParams.get('autoStart') !== 'false'
  );
  const { user, isLoading: isAuthLoading } = useAuth();
  const { showToast } = useToast();
  const { t, lang } = useLanguage();

  // Shell & library states
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [sharedDocs, setSharedDocs] = useState<Record<string, Document>>({});
  const [sharedDocRoles, setSharedDocRoles] = useState<
    Record<string, 'owner' | 'learner' | 'viewer'>
  >({});
  const [studyStats, setStudyStats] = useState<StudyStats | null>(null);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(true);
  const [isBootstrappingDoc, setIsBootstrappingDoc] = useState<boolean>(shouldAutoStart);
  const preloadedParamDocRef = useRef<string | null>(null);

  // Step 1: Setup states
  const [phase, setPhase] = useState<StudyPhase>('setup');
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [taskInput, setTaskInput] = useState('');
  const [tasksHydrated, setTasksHydrated] = useState(false);

  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [docSearch, setDocSearch] = useState('');
  const [docSubjectFilter, setDocSubjectFilter] = useState('all');

  const [durationPreset, setDurationPreset] = useState<DurationPreset>('25');
  const [customMinutes, setCustomMinutes] = useState<number>(35);

  // Step 2: Focus session states
  const [timerKind, setTimerKind] = useState<TimerKind>('focus');
  const [sessionTotalSeconds, setSessionTotalSeconds] = useState(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [totalFocusElapsed, setTotalFocusElapsed] = useState(0); // total across session
  const [unsavedFocusSeconds, setUnsavedFocusSeconds] = useState(0); // since last DB flush
  const [isRunning, setIsRunning] = useState(false);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [showBreakScreen, setShowBreakScreen] = useState(false);
  const [isSavingSession, setIsSavingSession] = useState(false);

  // Anti-Idle & Genuine Study Interaction Tracking
  const [interactionCount, setInteractionCount] = useState(0);
  const [hasSubstantiveAction, setHasSubstantiveAction] = useState(false);
  const [isIdlePaused, setIsIdlePaused] = useState(false);
  const interactionCountRef = useRef(0);
  const hasSubstantiveActionRef = useRef(false);
  const isIdlePausedRef = useRef(false);
  const lastActiveAtRef = useRef<number>(Date.now());
  const lastThrottledEventAtRef = useRef<number>(0);
  const hiddenSinceRef = useRef<number | null>(null);
  const focusWorkspaceRef = useRef<HTMLDivElement>(null);
  isIdlePausedRef.current = isIdlePaused;

  // Popovers & Ambient Sound
  const [activePopover, setActivePopover] = useState<TopbarPopover>(null);
  const [ambientType, setAmbientType] = useState<AmbientSoundType>('off');
  const [ambientVolume, setAmbientVolume] = useState(0.45);
  const topbarRef = useRef<HTMLElement>(null);

  // Split Pane Resize & Collapse
  const [leftPanePercent, setLeftPanePercent] = useState<number | null>(null);
  const [isRightPaneCollapsed, setIsRightPaneCollapsed] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [mobileFocusPane, setMobileFocusPane] = useState<'viewer' | 'tools'>('viewer');
  const splitContainerRef = useRef<HTMLDivElement>(null);

  // Active document & cached AI workspace inside Focus Mode
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [focusRightTab, setFocusRightTab] = useState<FocusRightTab>('summary');
  const [docCache, setDocCache] = useState<Record<string, DocWorkspaceCache>>({});
  const [isDocCacheLoading, setIsDocCacheLoading] = useState(false);
  const [isSummaryLoading, setIsSummaryLoading] = useState(false);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [targetPage, setTargetPage] = useState<number | undefined>(undefined);

  // Session Summary Modal state
  const [summaryModalData, setSummaryModalData] = useState<{
    durationSeconds: number;
    result: StudySessionSaveResult;
    completedGoals: string[];
    unfinishedGoals: StudyTask[];
  } | null>(null);
  const [keepUnfinishedGoals, setKeepUnfinishedGoals] = useState(true);

  const streakToastFiredRef = useRef(false);
  const finishingRef = useRef(false);
  const unsavedFocusRef = useRef(0);
  const totalFocusRef = useRef(0);
  const chimeEnabledRef = useRef(true);
  const flushedGoalIdsRef = useRef<Set<string>>(new Set());
  unsavedFocusRef.current = unsavedFocusSeconds;
  totalFocusRef.current = totalFocusElapsed;
  chimeEnabledRef.current = chimeEnabled;

  // Stop ambient audio on page unmount
  useEffect(() => {
    return () => {
      ambientAudio.stop();
    };
  }, []);

  // Close open topbar popovers on outside click or ESC
  useEffect(() => {
    if (!activePopover) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (topbarRef.current && !topbarRef.current.contains(e.target as Node)) {
        setActivePopover(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePopover(null);
    };
    window.document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activePopover]);

  // Hydrate checklist tasks from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(TASKS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setTasks(parsed);
      }
    } catch {
      // Ignore malformed storage
    }
    setTasksHydrated(true);
  }, []);

  useEffect(() => {
    if (!tasksHydrated) return;
    try {
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota
    }
  }, [tasks, tasksHydrated]);

  // Load real subjects, documents & streak stats from Backend
  useEffect(() => {
    if (!user) return;
    let active = true;
    setIsLoadingLibrary(true);
    Promise.all([
      subjectsApi.getAll().catch(() => []),
      documentsApi.getAll().catch(() => []),
      studyApi.getStats().catch(() => null),
    ])
      .then(([subs, docs, stats]) => {
        if (!active) return;
        const countBySub = docs.reduce<Record<string, number>>((acc, d) => {
          acc[d.subjectId] = (acc[d.subjectId] || 0) + 1;
          return acc;
        }, {});
        setSubjects(
          subs.map((s) => ({ ...s, totalDocuments: countBySub[s.id] || 0 }))
        );
        setDocuments(docs);
        if (stats) setStudyStats(stats);
      })
      .finally(() => {
        if (active) setIsLoadingLibrary(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  // Auto-load & launch Study Focus Mode when navigated via ?docId=<id> (supports both own & shared "Học cùng" docs)
  useEffect(() => {
    if (!shouldAutoStart || !paramDocId) {
      setIsBootstrappingDoc(false);
      return;
    }
    if (isAuthLoading) return;
    if (!user) {
      setIsBootstrappingDoc(false);
      router.replace('/login');
      return;
    }
    if (preloadedParamDocRef.current === paramDocId) {
      setIsBootstrappingDoc(false);
      return;
    }

    let active = true;
    setIsBootstrappingDoc(true);

    documentsApi
      .getById(paramDocId)
      .then((detail) => {
        if (!active) return;

        // Strictly block "Chỉ xem" (viewer) from entering the interactive Study Workspace
        if (detail.accessRole === 'viewer') {
          preloadedParamDocRef.current = paramDocId;
          showToast(t('study.sharedViewerRedirectToast'), 'error');
          router.replace(`/documents/${paramDocId}`);
          return;
        }

        preloadedParamDocRef.current = paramDocId;
        setSharedDocs((prev) => ({ ...prev, [detail.id]: detail }));
        setSharedDocRoles((prev) => ({
          ...prev,
          [detail.id]: detail.accessRole,
        }));

        const totalSecs = 25 * 60;
        setTimerKind('focus');
        setSessionTotalSeconds(totalSecs);
        setSecondsLeft(totalSecs);
        setTotalFocusElapsed(0);
        setUnsavedFocusSeconds(0);
        totalFocusRef.current = 0;
        unsavedFocusRef.current = 0;
        interactionCountRef.current = 0;
        hasSubstantiveActionRef.current = false;
        isIdlePausedRef.current = false;
        lastActiveAtRef.current = Date.now();
        lastThrottledEventAtRef.current = 0;
        hiddenSinceRef.current = null;
        setInteractionCount(0);
        setHasSubstantiveAction(false);
        setIsIdlePaused(false);
        flushedGoalIdsRef.current = new Set();
        streakToastFiredRef.current = Boolean(studyStats?.today_completed);
        finishingRef.current = false;
        setShowBreakScreen(false);
        setSummaryModalData(null);
        setActivePopover(null);
        setIsRightPaneCollapsed(false);
        setTargetPage(undefined);
        setSelectedDocIds([detail.id]);
        setActiveDocId(detail.id);
        setFocusRightTab('summary');
        sessionNotes.reset();
        setPhase('focus');
        setIsRunning(true);
        setIsBootstrappingDoc(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        preloadedParamDocRef.current = paramDocId;
        showToast(
          err instanceof Error ? err.message : t('common.errorGeneric'),
          'error'
        );
        router.replace('/shared');
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isAuthLoading, paramDocId, shouldAutoStart]);

  const subjectMap = useMemo(() => {
    const map: Record<string, Subject> = {};
    for (const s of subjects) map[s.id] = s;
    return map;
  }, [subjects]);

  const docMap = useMemo(() => {
    const map: Record<string, Document> = { ...sharedDocs };
    for (const d of documents) map[d.id] = d;
    return map;
  }, [documents, sharedDocs]);

  const activeDoc = activeDocId ? docMap[activeDocId] || null : null;
  const isSharedDoc = Boolean(
    activeDoc &&
      (sharedDocRoles[activeDoc.id] === 'learner' ||
        Boolean(user && activeDoc.userId && activeDoc.userId !== user.id) ||
        (paramSource === 'shared' && activeDoc.id === paramDocId))
  );

  const selectedDocs = useMemo(
    () => selectedDocIds.map((id) => docMap[id]).filter(Boolean),
    [selectedDocIds, docMap]
  );

  // Smart quick goal suggestions based on selected documents (only show ones not yet added)
  const goalSuggestions = useMemo(() => {
    if (selectedDocs.length === 0) return [];
    const firstDocTitle =
      selectedDocs[0].title.length > 42
        ? `${selectedDocs[0].title.slice(0, 42).trim()}…`
        : selectedDocs[0].title;
    const candidates = [
      t('study.goalSuggestReadSummarize', { doc: firstDocTitle }),
      t('study.goalSuggestNotesFormulas'),
      t('study.goalSuggestQuizQA'),
    ];
    const existingSet = new Set(tasks.map((item) => item.text.trim().toLowerCase()));
    return candidates.filter((text) => !existingSet.has(text.trim().toLowerCase()));
  }, [selectedDocs, tasks, t]);

  const filteredSetupDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return documents.filter((doc) => {
      if (docSubjectFilter !== 'all' && doc.subjectId !== docSubjectFilter) {
        return false;
      }
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.originalName.toLowerCase().includes(q) ||
        (subjectMap[doc.subjectId]?.title || '').toLowerCase().includes(q)
      );
    });
  }, [documents, docSearch, docSubjectFilter, subjectMap]);

  const resolvedDurationMinutes = useMemo(() => {
    if (durationPreset === '25') return 25;
    if (durationPreset === '50') return 50;
    return Math.min(180, Math.max(1, Number(customMinutes) || 25));
  }, [durationPreset, customMinutes]);

  const buildCombinedGoal = useCallback(() => {
    const pendingDraft = taskInput.trim();
    const goalParts = [
      ...tasks.map((item) => item.text),
      ...(pendingDraft && !tasks.some((tItem) => tItem.text === pendingDraft)
        ? [pendingDraft]
        : []),
    ];
    return goalParts.join(' · ').slice(0, 480) || null;
  }, [tasks, taskInput]);

  // Record throttled study interaction (max 1 passive event per 10s; substantive actions always qualify)
  const recordStudyInteraction = useCallback(
    (substantive = false, autoResumeIfIdle = false) => {
      const now = Date.now();
      lastActiveAtRef.current = now;

      if (substantive && !hasSubstantiveActionRef.current) {
        hasSubstantiveActionRef.current = true;
        setHasSubstantiveAction(true);
      }

      if (substantive || now - lastThrottledEventAtRef.current >= INTERACTION_THROTTLE_MS) {
        lastThrottledEventAtRef.current = now;
        interactionCountRef.current += 1;
        setInteractionCount(interactionCountRef.current);
      }

      if (autoResumeIfIdle && isIdlePausedRef.current) {
        isIdlePausedRef.current = false;
        setIsIdlePaused(false);
        setIsRunning(true);
      }
    },
    []
  );

  // Track real workspace activity (mouse, keyboard, wheel, scroll) while in Focus Mode (including silent Shared Mode)
  useEffect(() => {
    if (phase !== 'focus') return;
    const container = focusWorkspaceRef.current;
    if (!container) return;

    const handlePassiveActivity = () => {
      recordStudyInteraction(false, false);
    };
    const handleActiveResume = () => {
      recordStudyInteraction(false, true);
    };
    const handleScrollActivity = () => {
      recordStudyInteraction(true, true);
    };

    container.addEventListener('mousemove', handlePassiveActivity, { passive: true });
    container.addEventListener('pointerdown', handleActiveResume, { passive: true });
    container.addEventListener('wheel', handleScrollActivity, { passive: true });
    container.addEventListener('scroll', handleScrollActivity, { capture: true, passive: true });
    window.addEventListener('keydown', handleActiveResume);

    return () => {
      container.removeEventListener('mousemove', handlePassiveActivity);
      container.removeEventListener('pointerdown', handleActiveResume);
      container.removeEventListener('wheel', handleScrollActivity);
      container.removeEventListener('scroll', handleScrollActivity, true);
      window.removeEventListener('keydown', handleActiveResume);
    };
  }, [phase, recordStudyInteraction]);

  // Tab Visibility (>60s hidden) & Inactivity (>3 min idle) Auto-Pause Guard
  useEffect(() => {
    if (phase !== 'focus') {
      hiddenSinceRef.current = null;
      return;
    }

    const triggerIdlePause = () => {
      setIsRunning(false);
      isIdlePausedRef.current = true;
      setIsIdlePaused(true);
      if (!isSharedDoc) {
        showToast(t('study.idlePausedToast'), 'info');
      }
    };

    const handleVisibilityChange = () => {
      if (window.document.hidden) {
        hiddenSinceRef.current = Date.now();
      } else {
        const hiddenSince = hiddenSinceRef.current;
        hiddenSinceRef.current = null;
        if (
          hiddenSince !== null &&
          Date.now() - hiddenSince >= HIDDEN_TAB_TIMEOUT_MS &&
          isRunning &&
          timerKind === 'focus'
        ) {
          triggerIdlePause();
        } else {
          lastActiveAtRef.current = Date.now();
        }
      }
    };

    window.document.addEventListener('visibilitychange', handleVisibilityChange);

    const idleCheckInterval = window.setInterval(() => {
      if (!isRunning || timerKind !== 'focus') return;
      const now = Date.now();
      const hiddenElapsed =
        hiddenSinceRef.current !== null ? now - hiddenSinceRef.current : 0;
      const idleElapsed = now - lastActiveAtRef.current;

      if (idleElapsed >= IDLE_TIMEOUT_MS || hiddenElapsed >= HIDDEN_TAB_TIMEOUT_MS) {
        triggerIdlePause();
      }
    }, 5000);

    return () => {
      window.document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(idleCheckInterval);
    };
  }, [phase, isSharedDoc, isRunning, timerKind, showToast, t]);

  // Flush unsaved focus seconds to Backend without leaving Focus Mode (used on Break Screen)
  const sessionNotes = useSessionNotes(phase === 'focus', activeDocId,
    (activeDocId && docMap[activeDocId]?.title) || `${lang === 'vi' ? 'Ghi chú phiên học' : 'Study session notes'} — ${new Date().toLocaleDateString('en-GB')}`);
  const flushNotesRef = useRef(sessionNotes.flush);
  flushNotesRef.current = sessionNotes.flush;
  const notesField = useRef<HTMLTextAreaElement>(null);
  const sessionEditor = (
    <section className="w-full max-w-4xl mx-auto p-5 rounded-2xl border border-slate-200/70 bg-white dark:border-zinc-800 dark:bg-zinc-900 text-left">
      <div className="flex justify-between gap-2 mb-3"><strong>{lang === 'vi' ? 'Ghi chú phiên học' : 'Study session notes'}</strong>
        <span role="status" className="text-xs text-zinc-500">{t(sessionNotes.draft?.status === 'saving' ? 'common.saving' : sessionNotes.draft?.status === 'error' ? 'notes.saveError' : sessionNotes.draft?.status === 'saved' ? 'notes.savedStatus' : 'common.loading')}</span>
      </div>
      <div className="my-3 flex flex-wrap gap-1 border-y border-slate-100 py-2 dark:border-zinc-800">
        {[
          ['Heading', 'Tiêu đề', '## ', ''], ['Bold', 'In đậm', '**', '**'],
          ['Italic', 'In nghiêng', '*', '*'], ['List', 'Danh sách', '- ', ''], ['Checklist', 'Checklist', '- [ ] ', ''],
        ].map(([en, vi, prefix, suffix]) => (
          <button key={en} disabled={isSavingSession || !sessionNotes.draft || sessionNotes.draft.status === 'loading'}
            className="rounded-md px-2 py-1 text-xs hover:bg-slate-100 dark:hover:bg-zinc-800" onClick={() => {
              const field = notesField.current;
              if (!field) return;
              const { value, selectionStart: start, selectionEnd: end } = field;
              const lead = !suffix && start && value[start - 1] !== '\n' ? '\n' + prefix : prefix;
              recordStudyInteraction(true, true);
              sessionNotes.edit(value.slice(0, start) + lead + value.slice(start, end) + suffix + value.slice(end));
              requestAnimationFrame(() => { field.focus(); field.setSelectionRange(start + lead.length, end + lead.length); });
            }}>{lang === 'vi' ? vi : en}</button>
        ))}
      </div>
      <textarea ref={notesField} aria-label={t('nav.notes')} placeholder={t('notes.contentPlaceholder')} disabled={isSavingSession || !sessionNotes.draft || sessionNotes.draft.status === 'loading'} value={sessionNotes.draft?.content ?? ''} onChange={e => { recordStudyInteraction(true, true); sessionNotes.edit(e.target.value); }} className="w-full min-h-40 bg-transparent text-[15px] leading-7" />
    </section>
  );

  // End entire Focus Session & show Summary Modal
  const finishSession = useCallback(async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setIsRunning(false);
    setShowBreakScreen(false);
    setActivePopover(null);
    ambientAudio.stop();
    setAmbientType('off');
    setIsSavingSession(true);

    const remainingUnsaved = unsavedFocusRef.current;
    const grandTotal = totalFocusRef.current;
    const completedSnapshot = tasks.filter((item) => item.completed).map((item) => item.text);
    const unfinishedSnapshot = tasks.filter((item) => !item.completed);
    const newlyCompletedTasks = tasks.filter(
      (item) => item.completed && !flushedGoalIdsRef.current.has(item.id)
    );

    try {
      await flushNotesRef.current();
      let result: StudySessionSaveResult;
      if (remainingUnsaved > 0) {
        result = await studyApi.recordSession({
          durationSeconds: remainingUnsaved,
          activeSeconds: remainingUnsaved,
          interactionCount: interactionCountRef.current,
          hasSubstantiveAction: hasSubstantiveActionRef.current,
          goal: buildCombinedGoal(),
          completedGoals: newlyCompletedTasks.map((item) => item.text),
          documentIds: selectedDocIds,
        });
        setStudyStats(result.stats);
        setUnsavedFocusSeconds(0);
        unsavedFocusRef.current = 0;
        if (result.saved) {
          newlyCompletedTasks.forEach((item) => flushedGoalIdsRef.current.add(item.id));
        } else if (result.disqualified_reason === 'insufficient_interaction') {
          showToast(t('study.insufficientInteractionDesc'), 'info');
        }
      } else {
        const freshStats = studyStats || (await studyApi.getStats());
        setStudyStats(freshStats);
        result = {
          saved: false,
          qualified: false,
          disqualified_reason: grandTotal >= 60 ? 'insufficient_interaction' : 'too_short',
          session: null,
          stats: freshStats,
        };
      }
      setKeepUnfinishedGoals(true);
      setSummaryModalData({
        durationSeconds: grandTotal,
        result,
        completedGoals: completedSnapshot,
        unfinishedGoals: unfinishedSnapshot,
      });
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsSavingSession(false);
      finishingRef.current = false;
    }
  }, [buildCombinedGoal, selectedDocIds, studyStats, tasks, showToast, t]);

  // Handle timer reaching 00:00
  const handleTimerZero = useCallback(
    async (kind: TimerKind) => {
      setIsRunning(false);
      if (chimeEnabledRef.current) {
        playSoftBellChime();
      }
      if (kind === 'focus') {
        await finishSession();
      } else {
        showToast(t('study.breakCompleteToast'), 'info');
        const nextFocusSecs = resolvedDurationMinutes * 60;
        setTimerKind('focus');
        setSessionTotalSeconds(nextFocusSecs);
        setSecondsLeft(nextFocusSecs);
      }
    },
    [finishSession, resolvedDurationMinutes, showToast, t]
  );

  // Live Pomodoro countdown tick (and silent active-seconds tracking in Shared Mode)
  useEffect(() => {
    if (phase !== 'focus' || !isRunning) return;

    const interval = window.setInterval(() => {
      if (timerKind === 'focus') {
        setTotalFocusElapsed((prev) => prev + 1);
        setUnsavedFocusSeconds((prev) => prev + 1);
      }
      if (!isSharedDoc) {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            window.clearInterval(interval);
            window.setTimeout(() => void handleTimerZero(timerKind), 0);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [phase, isRunning, isSharedDoc, timerKind, handleTimerZero]);

  // Silent background streak persistence for Shared Mode (auto-credit on threshold or on exit)
  const silentFlushingRef = useRef(false);
  const flushSilentSharedSession = useCallback(async () => {
    if (!isSharedDoc || silentFlushingRef.current) return;
    const secs = unsavedFocusRef.current;
    const qualified =
      interactionCountRef.current >= MIN_INTERACTIONS_FOR_STREAK ||
      hasSubstantiveActionRef.current;
    if (secs < 60 || !qualified) return;

    silentFlushingRef.current = true;
    try {
      const result = await studyApi.recordSession({
        durationSeconds: secs,
        activeSeconds: secs,
        interactionCount: interactionCountRef.current,
        hasSubstantiveAction: hasSubstantiveActionRef.current,
        goal: null,
        completedGoals: [],
        documentIds: selectedDocIds,
      });
      setStudyStats(result.stats);
      setUnsavedFocusSeconds(0);
      unsavedFocusRef.current = 0;
      if (
        result.saved &&
        result.stats.today_completed &&
        !streakToastFiredRef.current
      ) {
        streakToastFiredRef.current = true;
        showToast(
          t('study.streakKeptBadge', {
            threshold: result.stats.streak_threshold_minutes ?? 5,
          }),
          'success'
        );
      }
    } catch {
      // Silent background sync — do not interrupt reading
    } finally {
      silentFlushingRef.current = false;
    }
  }, [isSharedDoc, selectedDocIds, showToast, t]);

  // Live Streak Ring progress calculation (only counts live session time once genuine interaction occurred)
  const isSessionInteractionQualified =
    interactionCount >= MIN_INTERACTIONS_FOR_STREAK || hasSubstantiveAction;
  const thresholdMinutes = studyStats?.streak_threshold_minutes ?? 5;
  const thresholdSeconds = thresholdMinutes * 60;
  const liveTodaySeconds =
    (studyStats?.today_seconds ?? 0) +
    (phase === 'focus' && isSessionInteractionQualified ? unsavedFocusSeconds : 0);
  const liveTodayMinutes = Math.floor(liveTodaySeconds / 60);
  const liveTodayCompleted = liveTodaySeconds >= thresholdSeconds;
  const liveStreakRatio = Math.min(1, liveTodaySeconds / Math.max(1, thresholdSeconds));
  const liveRemainingMinutes = Math.max(
    1,
    Math.ceil((thresholdSeconds - liveTodaySeconds) / 60)
  );

  // Auto-credit streak in Shared Mode as soon as threshold + interaction are met
  useEffect(() => {
    if (
      phase === 'focus' &&
      isSharedDoc &&
      isSessionInteractionQualified &&
      !studyStats?.today_completed &&
      liveTodayCompleted &&
      unsavedFocusSeconds >= 60
    ) {
      void flushSilentSharedSession();
    }
  }, [
    phase,
    isSharedDoc,
    isSessionInteractionQualified,
    studyStats?.today_completed,
    liveTodayCompleted,
    unsavedFocusSeconds,
    flushSilentSharedSession,
  ]);

  // Flush silent Shared Mode session on pagehide / unmount
  useEffect(() => {
    if (phase !== 'focus' || !isSharedDoc) return;
    const handlePageHide = () => {
      void flushSilentSharedSession();
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      void flushSilentSharedSession();
    };
  }, [phase, isSharedDoc, flushSilentSharedSession]);

  // Celebrate crossing 5-minute threshold once per session
  useEffect(() => {
    if (
      phase === 'focus' &&
      !isSharedDoc &&
      !studyStats?.today_completed &&
      liveTodayCompleted &&
      !streakToastFiredRef.current
    ) {
      streakToastFiredRef.current = true;
      showToast(
        t('study.streakKeptBadge', { threshold: thresholdMinutes }),
        'success'
      );
    }
  }, [phase, isSharedDoc, studyStats?.today_completed, liveTodayCompleted, thresholdMinutes, showToast, t]);

  // Browser tab title live countdown
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (phase === 'focus' && isRunning && !isSharedDoc) {
      window.document.title = `${formatClock(secondsLeft)} · DocuNest`;
    } else {
      window.document.title = 'DocuNest — Quản lý tài liệu & Ôn tập học phần';
    }
    return () => {
      window.document.title = 'DocuNest — Quản lý tài liệu & Ôn tập học phần';
    };
  }, [phase, isRunning, isSharedDoc, secondsLeft]);

  // Load details + summary + RAG chat for active document in Focus Mode (with cache)
  useEffect(() => {
    if (phase !== 'focus' || !activeDocId) return;
    if (docCache[activeDocId]?.loaded) return;

    let active = true;
    setIsDocCacheLoading(true);
    Promise.all([
      documentsApi.getById(activeDocId).catch(() => null),
      aiApi.getDocumentSummary(activeDocId).catch(() => null),
      aiApi.listChatMessages({ documentId: activeDocId }).catch(() => []),
    ])
      .then(([detail, sumRes, chatRes]) => {
        if (!active) return;
        setDocCache((prev) => ({
          ...prev,
          [activeDocId]: {
            extractedText: detail?.extractedText ?? null,
            summary: sumRes,
            messages: chatRes,
            loaded: true,
          },
        }));
      })
      .finally(() => {
        if (active) setIsDocCacheLoading(false);
      });

    return () => {
      active = false;
    };
  }, [phase, activeDocId, docCache]);

  // Resizable Split Pane pointer drag handler
  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsResizing(true);

    const onPointerMove = (moveEvent: PointerEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((moveEvent.clientX - rect.left) / rect.width) * 100;
      setLeftPanePercent(Math.min(75, Math.max(32, pct)));
    };

    const onPointerUp = () => {
      setIsResizing(false);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  // Pomodoro Popover Controls
  const handleAddFiveMinutes = () => {
    setSecondsLeft((prev) => prev + 5 * 60);
    setSessionTotalSeconds((prev) => prev + 5 * 60);
    showToast(t('study.pomoAddedToast'), 'info');
  };

  const handleResetCurrentTimer = () => {
    setIsRunning(false);
    const resetSecs = timerKind === 'break' ? 5 * 60 : resolvedDurationMinutes * 60;
    setSessionTotalSeconds(resetSecs);
    setSecondsLeft(resetSecs);
  };

  const handleSwitchTimerKind = (nextKind: TimerKind, autoStart = true) => {
    const secs = nextKind === 'break' ? 5 * 60 : resolvedDurationMinutes * 60;
    setTimerKind(nextKind);
    setSessionTotalSeconds(secs);
    setSecondsLeft(secs);
    setShowBreakScreen(false);
    setActivePopover(null);
    setIsRunning(autoStart);
  };

  // Ambient Sound Controls
  const handleSelectAmbient = (nextType: AmbientSoundType) => {
    setAmbientType(nextType);
    ambientAudio.setSound(nextType, ambientVolume);
  };

  const handleChangeAmbientVolume = (val: number) => {
    setAmbientVolume(val);
    if (ambientType !== 'off') {
      ambientAudio.setVolume(val);
    }
  };

  const handleToggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleStartSession = () => {
    const draft = taskInput.trim();
    if (draft) {
      setTasks((prev) => [
        ...prev,
        {
          id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          text: draft,
          completed: false,
        },
      ]);
      setTaskInput('');
    }
    const totalSecs = resolvedDurationMinutes * 60;
    setTimerKind('focus');
    setSessionTotalSeconds(totalSecs);
    setSecondsLeft(totalSecs);
    setTotalFocusElapsed(0);
    setUnsavedFocusSeconds(0);
    totalFocusRef.current = 0;
    unsavedFocusRef.current = 0;
    interactionCountRef.current = 0;
    hasSubstantiveActionRef.current = false;
    isIdlePausedRef.current = false;
    lastActiveAtRef.current = Date.now();
    lastThrottledEventAtRef.current = 0;
    hiddenSinceRef.current = null;
    setInteractionCount(0);
    setHasSubstantiveAction(false);
    setIsIdlePaused(false);
    flushedGoalIdsRef.current = new Set();
    streakToastFiredRef.current = Boolean(studyStats?.today_completed);
    finishingRef.current = false;
    setShowBreakScreen(false);
    setSummaryModalData(null);
    setActivePopover(null);
    setIsRightPaneCollapsed(false);
    setTargetPage(undefined);
    setActiveDocId(selectedDocIds[0] ?? null);
    setFocusRightTab('summary');
    sessionNotes.reset();
    setPhase('focus');
    setIsRunning(true);
  };

  // Checklist actions
  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = taskInput.trim();
    if (!cleaned) return;
    setTasks((prev) => [
      ...prev,
      {
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: cleaned,
        completed: false,
      },
    ]);
    setTaskInput('');
  };

  const handleAddSuggestion = (suggestionText: string) => {
    const cleaned = suggestionText.trim();
    if (!cleaned) return;
    setTasks((prev) => {
      if (prev.some((item) => item.text.trim().toLowerCase() === cleaned.toLowerCase())) {
        return prev;
      }
      return [
        ...prev,
        {
          id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          text: cleaned,
          completed: false,
        },
      ];
    });
  };

  const applyCarryOverTasks = () => {
    if (!summaryModalData) return;
    const nextTasks = keepUnfinishedGoals
      ? summaryModalData.unfinishedGoals.map((item) => ({
          ...item,
          completed: false,
        }))
      : [];
    setTasks(nextTasks);
    try {
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(nextTasks));
    } catch {
      // Ignore storage quota
    }
  };

  const handleToggleTask = (id: string) => {
    if (phase === 'focus') recordStudyInteraction(true, true);
    setTasks((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((item) => item.id !== id));
  };

  // Active Document AI Actions inside Focus Mode
  const activeCache = activeDocId ? docCache[activeDocId] : undefined;

  const handleRegenerateSummary = async () => {
    if (!activeDocId) return;
    recordStudyInteraction(true, true);
    try {
      setIsSummaryLoading(true);
      const created = await aiApi.generateSummary(activeDocId);
      setDocCache((prev) => ({
        ...prev,
        [activeDocId]: {
          extractedText: prev[activeDocId]?.extractedText ?? null,
          messages: prev[activeDocId]?.messages ?? [],
          loaded: true,
          summary: created,
        },
      }));
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsSummaryLoading(false);
    }
  };

  const handleSendChatMessage = async (query: string) => {
    if (!activeDocId || !query.trim()) return;
    recordStudyInteraction(true, true);
    try {
      setIsChatLoading(true);
      const res = await aiApi.sendChatMessage({
        query: query.trim(),
        documentId: activeDocId,
        subjectId: activeDoc?.subjectId,
      });
      setDocCache((prev) => ({
        ...prev,
        [activeDocId]: {
          extractedText: prev[activeDocId]?.extractedText ?? null,
          summary: prev[activeDocId]?.summary ?? null,
          loaded: true,
          messages: [
            ...(prev[activeDocId]?.messages ?? []),
            res.userMessage,
            res.assistantMessage,
          ],
        },
      }));
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : t('common.errorGeneric'),
        'error'
      );
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleAskFromSelection = (text: string) => {
    setIsRightPaneCollapsed(false);
    setFocusRightTab('chat');
    setMobileFocusPane('tools');
    void handleSendChatMessage(`Giải thích đoạn sau trong tài liệu: "${text}"`);
  };

  const completedTasksCount = tasks.filter((item) => item.completed).length;

  // Show clean loading spinner while bootstrapping ?docId=<id> (never flash setup lobby)
  if (isBootstrappingDoc && phase !== 'focus') {
    return (
      <div className="h-dvh w-full flex flex-col items-center justify-center gap-3 bg-[#F4F7FB] dark:bg-zinc-950 text-slate-500 dark:text-zinc-400">
        <Loader2 size={24} className="animate-spin text-sky-500" />
        <span className="text-sm font-medium">{t('common.loading')}</span>
      </div>
    );
  }

  // =========================================================================
  // RENDER STEP 2: PREMIUM DISTRACTION-FREE FOCUS MODE
  // =========================================================================
  if (phase === 'focus') {
    const progressRatio =
      sessionTotalSeconds > 0
        ? Math.min(1, Math.max(0, (sessionTotalSeconds - secondsLeft) / sessionTotalSeconds))
        : 0;
    const miniRingR = 13;
    const miniRingC = 2 * Math.PI * miniRingR;
    const pomoPopoverR = 26;
    const pomoPopoverC = 2 * Math.PI * pomoPopoverR;
    const freeRingR = 104;
    const freeRingC = 2 * Math.PI * freeRingR;

    const streakTooltip = liveTodayCompleted
      ? t('study.streakRingTooltipDone', { minutes: liveTodayMinutes })
      : t('study.streakRingTooltipTodo', {
          current: liveTodayMinutes,
          target: thresholdMinutes,
          remaining: liveRemainingMinutes,
        });

    const ambientOptions: {
      id: AmbientSoundType;
      label: string;
      icon: React.ComponentType<{ size?: number; className?: string }>;
    }[] = [
      { id: 'off', label: t('study.ambientOff'), icon: VolumeX },
      { id: 'rain', label: t('study.ambientRain'), icon: CloudRain },
      { id: 'brown', label: t('study.ambientBrown'), icon: Waves },
      { id: 'cafe', label: t('study.ambientCafe'), icon: Coffee },
    ];

    return (
      <div
        ref={focusWorkspaceRef}
        className="h-dvh w-full overflow-hidden flex flex-col bg-[#F4F7FB] dark:bg-zinc-950 text-text-primary"
      >
        {/* Balanced 3-Zone Focus Topbar */}
        <header
          ref={topbarRef}
          className="h-14 px-2 sm:px-4 bg-white dark:bg-zinc-900/90 border-b border-zinc-200 dark:border-white/[0.08] flex items-center justify-between gap-3 relative shrink-0 z-30"
        >
          {/* ZONE 1 (Left): Back button (Shared Mode) + Neutral Linear/Notion-style Document Tabs */}
          <div
            className={`flex items-center gap-1.5 min-w-0 overflow-x-auto thin-scrollbar ${
              isSharedDoc
                ? 'flex-1 max-w-none'
                : selectedDocs.length === 1
                  ? 'max-w-[45%] md:max-w-[38vw]'
                  : 'max-w-[36%] md:max-w-[38%]'
            }`}
          >
            {isSharedDoc && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void (async () => {
                      await flushNotesRef.current().catch(() => {});
                      await flushSilentSharedSession();
                      router.push('/shared');
                    })();
                  }}
                  className="h-8 px-2.5 rounded-lg border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft size={14} />
                  <span>{t('common.back')}</span>
                </button>
                <span className="h-4 w-px bg-slate-200 dark:bg-white/[0.08] mx-0.5 shrink-0" />
              </>
            )}

            {selectedDocs.length > 0 ? (
              <>
                {selectedDocs.map((doc) => {
                  const isActive = doc.id === activeDocId;
                  const isSingleDoc = selectedDocs.length === 1;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => {
                        recordStudyInteraction(true, true);
                        setActiveDocId(doc.id);
                        setTargetPage(undefined);
                      }}
                      title={doc.title}
                      className={`rounded-md px-2.5 py-1 text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                        isSharedDoc
                          ? 'max-w-[420px] md:max-w-[45vw]'
                          : isSingleDoc
                            ? 'max-w-[320px] md:max-w-[26vw]'
                            : 'max-w-[240px]'
                      } ${
                        isActive
                          ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 font-medium'
                          : 'text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100/60 dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-zinc-800/50'
                      }`}
                    >
                      <FileTypeVisual fileType={doc.fileType} size="sm" />
                      <span className="truncate">{doc.title}</span>
                    </button>
                  );
                })}
                {isSharedDoc && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25 shrink-0">
                    <Users size={11} />
                    <span>{t('study.sharedLearnerBadge')}</span>
                  </span>
                )}
              </>
            ) : (
              <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400 truncate max-w-[340px]">
                <Clock size={14} className="text-zinc-400 shrink-0" />
                <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                  {tasks.find((item) => !item.completed)?.text ||
                    tasks[0]?.text ||
                    t('study.focusNoDocsTitle')}
                </span>
              </div>
            )}
          </div>

          {/* ZONE 2 (Center Focal Point): Pomodoro Clock + Play/Pause + Reset + Popover (Hidden in Shared Mode) */}
          {!isSharedDoc && (
          <div className="lg:absolute lg:left-1/2 lg:-translate-x-1/2 flex items-center gap-1 shrink-0">
            <div className="relative flex items-center h-9 rounded-full bg-slate-100/90 dark:bg-zinc-800/80 px-1 gap-0.5">
              {/* Clickable Clock Trigger for Pomodoro Popover */}
              <button
                type="button"
                onClick={() =>
                  setActivePopover((prev) => (prev === 'pomodoro' ? null : 'pomodoro'))
                }
                title={
                  isRunning && !isIdlePaused && timerKind === 'focus'
                    ? t('study.trackingActiveTooltip', { count: interactionCount })
                    : t('study.trackingPausedTooltip')
                }
                className="h-7 px-2 rounded-md hover:bg-surface-hover dark:hover:bg-zinc-800/80 inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span
                  title={
                    isRunning && !isIdlePaused && timerKind === 'focus'
                      ? t('study.trackingActiveTooltip', { count: interactionCount })
                      : t('study.trackingPausedTooltip')
                  }
                  className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
                    isRunning && !isIdlePaused && timerKind === 'focus'
                      ? 'bg-emerald-500 motion-safe:animate-pulse'
                      : 'bg-amber-500'
                  }`}
                />
                <span className="text-base font-semibold font-mono tabular-nums text-text-primary leading-none">
                  {formatClock(secondsLeft)}
                </span>
                {timerKind === 'break' && (
                  <span className="hidden sm:inline text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300 leading-none">
                    5m
                  </span>
                )}
              </button>

              <span className="h-4 w-px bg-zinc-200 dark:bg-white/[0.08] mx-0.5" />

              {/* Play / Pause */}
              <button
                type="button"
                onClick={() => {
                  setIsRunning((prev) => {
                    const next = !prev;
                    if (next) {
                      lastActiveAtRef.current = Date.now();
                      isIdlePausedRef.current = false;
                      setIsIdlePaused(false);
                    }
                    return next;
                  });
                }}
                title={isRunning ? t('study.pauseBtn') : t('study.resumeBtn')}
                aria-label={isRunning ? t('study.pauseBtn') : t('study.resumeBtn')}
                className="h-7 w-7 rounded-md text-text-secondary hover:text-text-primary hover:bg-surface-hover dark:hover:bg-zinc-800/80 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                {isRunning ? <Pause size={14} /> : <Play size={14} />}
              </button>

              {/* Compact Reset */}
              <button
                type="button"
                onClick={handleResetCurrentTimer}
                title={t('study.resetBtn')}
                aria-label={t('study.resetBtn')}
                className="h-7 w-7 rounded-md text-text-muted hover:text-text-primary hover:bg-surface-hover dark:hover:bg-zinc-800/80 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <RotateCcw size={13} />
              </button>

              {/* Pomodoro Control Popover */}
              {activePopover === 'pomodoro' && (
                <div className="absolute left-1/2 -translate-x-1/2 top-full mt-2.5 w-72 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-surface dark:bg-zinc-900 shadow-2xl p-4 z-50 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-text-primary">
                      {t('study.pomoPopoverTitle')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActivePopover(null)}
                      className="p-1 text-text-muted hover:text-text-primary cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  {/* Mini Progress Ring + Status */}
                  <div className="flex items-center gap-3.5 p-3 rounded-lg bg-canvas dark:bg-zinc-950/70 border border-zinc-200/80 dark:border-white/[0.06]">
                    <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 60 60">
                        <circle
                          cx="30"
                          cy="30"
                          r={pomoPopoverR}
                          fill="none"
                          className="stroke-zinc-200 dark:stroke-white/[0.08]"
                          strokeWidth="3"
                        />
                        <circle
                          cx="30"
                          cy="30"
                          r={pomoPopoverR}
                          fill="none"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeDasharray={pomoPopoverC}
                          strokeDashoffset={pomoPopoverC * (1 - progressRatio)}
                          className={
                            timerKind === 'break'
                              ? 'stroke-amber-500'
                              : 'stroke-zinc-900 dark:stroke-zinc-100'
                          }
                        />
                      </svg>
                      <span className="absolute text-[11px] font-mono font-semibold tabular-nums text-text-primary">
                        {Math.round(progressRatio * 100)}%
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-semibold font-mono tabular-nums text-text-primary">
                        {formatClock(secondsLeft)}
                      </p>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        {timerKind === 'break'
                          ? t('study.statusBreak')
                          : isRunning
                            ? t('study.statusFocus')
                            : t('study.statusPaused')}
                      </p>
                    </div>
                  </div>

                  {/* Quick Actions: +5 min & Switch Break/Focus */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleAddFiveMinutes}
                      className="h-8 px-2.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950 hover:bg-surface-hover text-xs font-medium text-text-primary inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <Plus size={12} />
                      <span>{t('study.pomoAdd5Min')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleSwitchTimerKind(timerKind === 'break' ? 'focus' : 'break', true)
                      }
                      className="h-8 px-2.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950 hover:bg-surface-hover text-xs font-medium text-text-primary inline-flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                    >
                      <Coffee size={12} className="shrink-0 text-amber-500" />
                      <span className="truncate">
                        {timerKind === 'break'
                          ? t('study.pomoSwitchFocus')
                          : t('study.pomoSwitchBreak')}
                      </span>
                    </button>
                  </div>

                  {/* Chime Toggle */}
                  <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
                      <Bell size={13} className="text-zinc-400" />
                      <span>{t('study.pomoChimeLabel')}</span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={chimeEnabled}
                      onClick={() => setChimeEnabled((prev) => !prev)}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                        chimeEnabled ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                          chimeEnabled
                            ? 'translate-x-[18px] bg-white dark:bg-zinc-950'
                            : 'translate-x-0.5 bg-white'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
          )}

          {/* ZONE 3 (Right): Mini Streak Ring, Ambient Sound, Goals, Collapse Right, End Session */}
          <div className="flex items-center gap-1.5 shrink-0 relative">
            {/* Compact Streak Progress Ring with Hover Tooltip */}
            <div className="relative group" title={streakTooltip}>
              <div className="w-8 h-8 relative flex items-center justify-center cursor-default">
                <svg className="w-8 h-8 -rotate-90" viewBox="0 0 32 32" aria-hidden="true">
                  <circle
                    cx="16"
                    cy="16"
                    r={miniRingR}
                    fill="none"
                    className="stroke-zinc-200 dark:stroke-white/[0.08]"
                    strokeWidth="2.2"
                  />
                  <circle
                    cx="16"
                    cy="16"
                    r={miniRingR}
                    fill="none"
                    stroke={liveTodayCompleted ? '#F59E0B' : '#71717A'}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeDasharray={miniRingC}
                    strokeDashoffset={miniRingC * (1 - liveStreakRatio)}
                    className="transition-[stroke-dashoffset] duration-500"
                  />
                </svg>
                <Flame
                  size={13}
                  className={`absolute transition-colors ${
                    liveTodayCompleted ? 'text-amber-500' : 'text-zinc-400'
                  }`}
                />
              </div>

              {/* Hover Tooltip */}
              <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute right-0 top-full mt-2 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-surface dark:bg-zinc-900 shadow-lg text-[11px] text-text-primary whitespace-nowrap z-50">
                {streakTooltip}
              </div>
            </div>

            {/* Ambient Sound Popover Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setActivePopover((prev) => (prev === 'sound' ? null : 'sound'))
                }
                title={t('study.ambientTitle')}
                aria-label={t('study.ambientTitle')}
                className={`h-8 w-8 rounded-md border inline-flex items-center justify-center transition-colors cursor-pointer ${
                  ambientType !== 'off' || activePopover === 'sound'
                    ? 'border-zinc-900 dark:border-zinc-200 bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                    : 'border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950 text-text-secondary hover:text-text-primary'
                }`}
              >
                <Headphones size={14} />
              </button>

              {activePopover === 'sound' && (
                <div className="absolute right-0 top-full mt-2.5 w-64 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-surface dark:bg-zinc-900 shadow-2xl p-4 z-50 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-text-primary">
                      {t('study.ambientTitle')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActivePopover(null)}
                      className="p-1 text-text-muted hover:text-text-primary cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  <div className="space-y-1">
                    {ambientOptions.map((opt) => {
                      const Icon = opt.icon;
                      const active = ambientType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectAmbient(opt.id)}
                          className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            active
                              ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-semibold'
                              : 'text-text-secondary hover:bg-surface-hover dark:hover:bg-zinc-800/70 hover:text-text-primary'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <Icon
                              size={14}
                              className={active ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400'}
                            />
                            <span>{opt.label}</span>
                          </span>
                          {active && <Check size={13} className="text-zinc-900 dark:text-zinc-100" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Volume Slider */}
                  <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Volume2 size={12} />
                        <span>{t('study.ambientVolume')}</span>
                      </span>
                      <span className="font-mono tabular-nums">
                        {Math.round(ambientVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(ambientVolume * 100)}
                      onChange={(e) => handleChangeAmbientVolume(Number(e.target.value) / 100)}
                      className="w-full h-1.5 accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Session Goals Popover Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setActivePopover((prev) => (prev === 'goals' ? null : 'goals'))
                }
                className={`h-8 px-2.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activePopover === 'goals'
                    ? 'border-zinc-900 dark:border-zinc-200 bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                    : 'border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950 text-text-secondary hover:text-text-primary'
                }`}
              >
                <Target size={13} />
                <span className="hidden lg:inline">{t('study.goalsBtn')}</span>
                <span className="font-mono text-[10px] tabular-nums opacity-85">
                  {completedTasksCount}/{tasks.length}
                </span>
              </button>

              {activePopover === 'goals' && (
                <div className="absolute right-0 top-full mt-2.5 w-80 sm:w-96 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-surface dark:bg-zinc-900 shadow-2xl p-4 z-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-text-primary">
                      {t('study.tasksTitle')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActivePopover(null)}
                      className="p-1 text-text-muted hover:text-text-primary cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  <form onSubmit={handleAddTask} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={taskInput}
                      onChange={(e) => setTaskInput(e.target.value)}
                      placeholder={t('study.tasksPlaceholder')}
                      className="flex-1 h-8 px-2.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                    />
                    <button
                      type="submit"
                      disabled={!taskInput.trim()}
                      className="h-8 px-2.5 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-medium cursor-pointer disabled:opacity-40"
                    >
                      <Plus size={13} />
                    </button>
                  </form>

                  {tasks.length === 0 ? (
                    <p className="text-xs text-text-muted text-center py-3">
                      {t('study.tasksEmpty')}
                    </p>
                  ) : (
                    <ul className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] max-h-56 overflow-y-auto thin-scrollbar">
                      {tasks.map((task) => (
                        <li
                          key={task.id}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleTask(task.id)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <span
                              className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
                                task.completed
                                  ? 'bg-zinc-900 border-zinc-900 text-white dark:bg-zinc-100 dark:border-zinc-100 dark:text-zinc-950'
                                  : 'border-zinc-300 dark:border-zinc-700'
                              }`}
                            >
                              {task.completed && <Check size={10} strokeWidth={3} />}
                            </span>
                            <span
                              className={`text-xs truncate ${
                                task.completed
                                  ? 'line-through text-text-muted'
                                  : 'text-text-primary'
                              }`}
                            >
                              {task.text}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task.id)}
                            className="p-1 text-text-muted hover:text-red-500 cursor-pointer shrink-0"
                          >
                            <Trash2 size={12} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Collapse / Expand Right Tools Pane (Desktop, when doc active) */}
            {activeDoc && (
              <button
                type="button"
                onClick={() => setIsRightPaneCollapsed((prev) => !prev)}
                title={
                  isRightPaneCollapsed
                    ? t('study.expandRightPane')
                    : t('study.collapseRightPane')
                }
                aria-label={
                  isRightPaneCollapsed
                    ? t('study.expandRightPane')
                    : t('study.collapseRightPane')
                }
                className="hidden md:inline-flex h-8 w-8 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950 text-text-secondary hover:text-text-primary items-center justify-center transition-colors cursor-pointer"
              >
                {isRightPaneCollapsed ? (
                  <PanelRightOpen size={14} />
                ) : (
                  <PanelRightClose size={14} />
                )}
              </button>
            )}

            {/* End Session Button (Hidden in Shared Mode) */}
            {!isSharedDoc && (
              <button
                type="button"
                disabled={isSavingSession}
                onClick={() => void finishSession()}
                className="h-8 px-2 sm:px-3 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/70 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSavingSession ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Square size={10} />
                )}
                <span className="sr-only sm:not-sr-only">{t('study.endSessionBtn')}</span>
              </button>
            )}
          </div>

          {/* 2px Pomodoro Progress Hairline along bottom edge of Topbar (Hidden in Shared Mode) */}
          {!isSharedDoc && (
            <div className="absolute left-0 right-0 bottom-0 h-[2px] bg-zinc-200/50 dark:bg-white/[0.04] pointer-events-none">
              <div
                className={`h-full transition-[width] duration-700 ${
                  timerKind === 'break' ? 'bg-amber-500' : 'bg-zinc-900 dark:bg-zinc-100'
                }`}
                style={{ width: `${Math.round(progressRatio * 100)}%` }}
              />
            </div>
          )}
        </header>

        {/* Subtle Non-Intrusive Idle Auto-Pause Banner (Hidden in Shared Mode) */}
        {!isSharedDoc && isIdlePaused && (
          <div className="px-4 py-2 bg-amber-50/90 dark:bg-amber-500/10 border-b border-amber-200/70 dark:border-amber-500/20 flex items-center justify-center gap-3 text-xs text-amber-800 dark:text-amber-300 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
            <span>{t('study.idlePausedToast')}</span>
            <button
              type="button"
              onClick={() => {
                lastActiveAtRef.current = Date.now();
                isIdlePausedRef.current = false;
                setIsIdlePaused(false);
                setIsRunning(true);
              }}
              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-medium transition-colors cursor-pointer shrink-0"
            >
              {t('study.idleResumeBtn')}
            </button>
          </div>
        )}

        {/* Main Focus Workspace Body */}
        {activeDoc ? (
          <>
            {/* Mobile Pane Switcher */}
            <div className="md:hidden px-3 py-2 border-b border-zinc-200 dark:border-white/[0.08] bg-surface flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMobileFocusPane('viewer')}
                className={`flex-1 h-8 rounded-md text-xs font-medium cursor-pointer ${
                  mobileFocusPane === 'viewer'
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 font-semibold'
                    : 'text-text-muted'
                }`}
              >
                {t('study.stepDocsLabel').replace(/^\d+\.\s*/, '')}
              </button>
              <button
                type="button"
                onClick={() => setMobileFocusPane('tools')}
                className={`flex-1 h-8 rounded-md text-xs font-medium cursor-pointer ${
                  mobileFocusPane === 'tools'
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 font-semibold'
                    : 'text-text-muted'
                }`}
              >
                {t('nav.summaries')} · {t('nav.chat')} · {t('study.tabNotes')}
              </button>
            </div>

            <div
              ref={splitContainerRef}
              style={{ '--focus-left': leftPanePercent ? `${leftPanePercent}%` : undefined } as React.CSSProperties}
              className="flex-1 flex gap-3 p-3 overflow-hidden min-h-0 relative"
            >
              {/* Drag Shield over PDF iframe while resizing */}
              {isResizing && (
                <div className="fixed inset-0 z-50 cursor-col-resize select-none" />
              )}

              {/* Left Pane: Clean Document Viewer (h-10 toolbar, #toolbar=0 PDF) */}
              <div
                className={`h-full min-w-0 overflow-hidden rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06] shadow-xs ${
                  isResizing ? 'pointer-events-none' : ''
                } ${
                  isRightPaneCollapsed
                    ? 'md:flex-1'
                    : leftPanePercent ? 'md:w-[var(--focus-left)] md:flex-none' : 'md:flex-1'
                } ${mobileFocusPane === 'viewer' ? 'block w-full' : 'hidden md:block'}`}
              >
                {isDocCacheLoading && !activeCache?.loaded ? (
                  <div className="h-full flex items-center justify-center text-xs text-text-muted gap-2">
                    <Loader2 size={15} className="animate-spin" />
                    <span>{t('common.loading')}</span>
                  </div>
                ) : (
                  <DocumentViewer
                    document={activeDoc}
                    extractedText={activeCache?.extractedText ?? null}
                    targetPage={targetPage}
                    hidePdfToolbar
                    compactToolbar
                    hideFilename
                    onAskAIFromSelection={handleAskFromSelection}
                    onCreateFlashcardFromSelection={() => {}}
                  />
                )}
              </div>

              {/* Resizable Split Handle */}
              {!isRightPaneCollapsed && (
                <div
                  role="separator"
                  aria-orientation="vertical"
                  onPointerDown={handleResizePointerDown}
                  onDoubleClick={() => setLeftPanePercent(null)}
                  className="hidden md:block w-2 -mx-2.5 z-10 bg-transparent hover:bg-zinc-400/50 active:bg-zinc-500/60 cursor-col-resize transition-colors shrink-0"
                />
              )}

              {/* Right Pane: Summary | Q&A | Quick Notes */}
              {!isRightPaneCollapsed && (
                <div
                  className={`h-full flex-col rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-xs bg-white dark:bg-zinc-900 overflow-hidden min-w-0 ${leftPanePercent ? 'md:flex-1' : 'md:w-[420px] xl:w-[460px]'} ${
                    mobileFocusPane === 'tools' ? 'flex w-full' : 'hidden md:flex'
                  }`}
                >
                  <div className="m-3 mb-0 p-1 rounded-xl bg-slate-100/80 dark:bg-zinc-800/80 flex items-center shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        recordStudyInteraction(true, true);
                        setFocusRightTab('summary');
                      }}
                      className={`h-8 flex-1 justify-center rounded-lg px-2 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        focusRightTab === 'summary'
                          ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 font-semibold'
                          : 'border-transparent text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <Sparkles size={13} />
                      <span>{t('documents.tabSummary')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFocusRightTab('chat')}
                      className={`h-8 flex-1 justify-center rounded-lg px-2 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        focusRightTab === 'chat'
                          ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 font-semibold'
                          : 'border-transparent text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <MessageSquare size={13} />
                      <span>{t('documents.tabChat')}</span>
                      {(activeCache?.messages.length ?? 0) > 0 && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-canvas text-text-muted">
                          {activeCache?.messages.length}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setFocusRightTab('notes')}
                      className={`h-8 flex-1 justify-center rounded-lg px-2 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        focusRightTab === 'notes'
                          ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 font-semibold'
                          : 'border-transparent text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      <StickyNote size={13} />
                      <span>{t('study.tabNotes')}</span>
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto min-h-0">
                    {focusRightTab === 'summary' && (
                      <SummaryTab
                        summary={activeCache?.summary ?? null}
                        isLoading={
                          isSummaryLoading || (isDocCacheLoading && !activeCache?.loaded)
                        }
                        onRegenerate={() => void handleRegenerateSummary()}
                        onJumpToPage={(page) => {
                          recordStudyInteraction(true, true);
                          setTargetPage(page);
                        }}
                      />
                    )}
                    {focusRightTab === 'chat' && (
                      <ChatRagTab
                        documentId={activeDoc.id}
                        messages={activeCache?.messages ?? []}
                        isLoading={isChatLoading}
                        onSendMessage={(msg) => void handleSendChatMessage(msg)}
                        onJumpToPage={(page) => {
                          recordStudyInteraction(true, true);
                          setTargetPage(page);
                        }}
                      />
                    )}
                    {focusRightTab === 'notes' && sessionEditor}
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          /* Open Focus Mode (No Documents Attached) */
          <div className="flex-1 overflow-y-auto flex flex-col items-center p-6 text-center space-y-6 bg-[#F4F7FB] dark:bg-zinc-950">
            <div className="relative shrink-0 w-60 h-60 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 232 232" aria-hidden="true">
                <circle
                  cx="116"
                  cy="116"
                  r={freeRingR}
                  fill="none"
                  className="stroke-zinc-200 dark:stroke-white/[0.07]"
                  strokeWidth="2.5"
                />
                <circle
                  cx="116"
                  cy="116"
                  r={freeRingR}
                  fill="none"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={freeRingC}
                  strokeDashoffset={freeRingC * (1 - progressRatio)}
                  className={`transition-[stroke-dashoffset] duration-500 ${
                    timerKind === 'break'
                      ? 'stroke-amber-500'
                      : 'stroke-zinc-900 dark:stroke-zinc-100'
                  }`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-5xl font-semibold font-mono tabular-nums text-text-primary">
                  {formatClock(secondsLeft)}
                </span>
                <span className="mt-2 text-xs text-text-muted">
                  {timerKind === 'break'
                    ? t('study.statusBreak')
                    : isRunning
                      ? t('study.statusFocus')
                      : t('study.statusPaused')}
                </span>
              </div>
            </div>

            <div className="max-w-md space-y-1.5">
              <h2 className="text-base font-semibold text-text-primary">
                {tasks.find((item) => !item.completed)?.text ||
                  tasks[0]?.text ||
                  t('study.focusNoDocsTitle')}
              </h2>
              <p className="text-xs text-text-secondary">
                {t('study.focusNoDocsDesc')}
              </p>
            </div>
            {sessionEditor}
          </div>
        )}

        {/* Calm Break Screen Overlay when Focus Pomodoro Completes */}
        {showBreakScreen && !summaryModalData && (
          <div className="fixed inset-0 z-[240] bg-canvas/85 dark:bg-zinc-950/88 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in duration-200">
            <div className="w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-surface dark:bg-zinc-900 shadow-2xl p-7 text-center space-y-5">
              <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 flex items-center justify-center mx-auto">
                <Coffee size={22} />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-text-primary">
                  {t('study.breakTitle')}
                </h2>
                <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                  {t('study.breakSubtitle')}
                </p>
              </div>

              {studyStats && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950 text-xs">
                  <Flame
                    size={13}
                    className={
                      studyStats.today_completed ? 'text-amber-500' : 'text-zinc-400'
                    }
                  />
                  <span className="font-medium text-text-primary tabular-nums">
                    {t('study.streakDaysLabel', { count: studyStats.current_streak })}
                  </span>
                  <span className="text-text-muted">·</span>
                  <span className="font-mono text-zinc-900 dark:text-zinc-100 font-semibold tabular-nums">
                    {t('study.minutesUnit', { count: studyStats.today_minutes })}
                  </span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleSwitchTimerKind('break', true)}
                  className="w-full sm:w-auto h-10 px-5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Coffee size={15} />
                  <span>{t('study.breakStart5mBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchTimerKind('focus', true)}
                  className="w-full sm:w-auto h-10 px-4 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950 hover:bg-surface-hover text-sm font-medium text-text-primary inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Play size={14} />
                  <span>{t('study.breakContinueBtn')}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => void finishSession()}
                className="text-xs text-text-muted hover:text-text-primary underline underline-offset-4 cursor-pointer"
              >
                {t('study.breakFinishLink')}
              </button>
            </div>
          </div>
        )}

        {/* Session Summary Modal */}
        {summaryModalData && (
          <div className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-black/65 backdrop-blur-[2px] animate-in fade-in duration-150">
            <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-zinc-200 dark:border-white/[0.08] bg-surface dark:bg-zinc-900 shadow-2xl p-6 space-y-5">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                    summaryModalData.result.stats.today_completed
                      ? 'bg-amber-500/10 border-amber-500/25 text-amber-500'
                      : 'bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {summaryModalData.result.stats.today_completed ? (
                    <Flame size={20} />
                  ) : (
                    <CheckCircle2 size={20} />
                  )}
                </div>
                <div>
                  <h2 className="text-base font-semibold text-text-primary">
                    {t('study.summaryModalTitle')}
                  </h2>
                  <p className="mt-1 text-xs text-text-secondary leading-relaxed">
                    {summaryModalData.result.saved
                      ? t('study.summaryModalSavedDesc')
                      : summaryModalData.result.disqualified_reason ===
                          'insufficient_interaction'
                        ? t('study.insufficientInteractionDesc')
                        : t('study.summaryModalShortDesc')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-canvas dark:bg-zinc-950/70">
                  <p className="text-[11px] text-text-muted">
                    {t('study.summaryStudiedLabel')}
                  </p>
                  <p className="mt-1 text-sm font-semibold font-mono tabular-nums text-text-primary">
                    {t('study.summaryMinutesSeconds', {
                      mins: Math.floor(summaryModalData.durationSeconds / 60),
                      secs: summaryModalData.durationSeconds % 60,
                    })}
                  </p>
                </div>

                <div className="p-3 rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-canvas dark:bg-zinc-950/70">
                  <p className="text-[11px] text-text-muted">
                    {t('study.summaryTodayTotalLabel')}
                  </p>
                  <p className="mt-1 text-sm font-semibold font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                    {t('study.minutesUnit', {
                      count: summaryModalData.result.stats.today_minutes,
                    })}
                  </p>
                </div>

                <div className="p-3 rounded-lg border border-zinc-200/80 dark:border-white/[0.06] bg-canvas dark:bg-zinc-950/70">
                  <p className="text-[11px] text-text-muted">
                    {t('study.summaryCurrentStreakLabel')}
                  </p>
                  <p className="mt-1 text-sm font-semibold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                    {t('study.summaryDaysCount', {
                      count: summaryModalData.result.stats.current_streak,
                    })}
                  </p>
                </div>
              </div>

              {/* Completed & Unfinished Goals Breakdown + Carry-over Option */}
              {(summaryModalData.completedGoals.length > 0 ||
                summaryModalData.unfinishedGoals.length > 0) && (
                <div className="space-y-3 pt-1 border-t border-zinc-200/70 dark:border-white/[0.06]">
                  {summaryModalData.completedGoals.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                        {t('study.summaryCompletedGoalsTitle', {
                          count: summaryModalData.completedGoals.length,
                        })}
                      </p>
                      <ul className="space-y-1 max-h-28 overflow-y-auto thin-scrollbar">
                        {summaryModalData.completedGoals.map((goalText, idx) => (
                          <li
                            key={`done-${idx}`}
                            className="flex items-start gap-2 text-xs text-text-primary"
                          >
                            <Check
                              size={13}
                              strokeWidth={2.5}
                              className="text-sky-500 shrink-0 mt-0.5"
                            />
                            <span className="leading-snug">{goalText}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {summaryModalData.unfinishedGoals.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        {t('study.summaryUnfinishedGoalsTitle', {
                          count: summaryModalData.unfinishedGoals.length,
                        })}
                      </p>
                      <ul className="space-y-1 max-h-24 overflow-y-auto thin-scrollbar">
                        {summaryModalData.unfinishedGoals.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-start gap-2 text-xs text-text-secondary"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-600 shrink-0 mt-1.5" />
                            <span className="leading-snug">{item.text}</span>
                          </li>
                        ))}
                      </ul>

                      <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-zinc-200/80 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950/60 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={keepUnfinishedGoals}
                          onChange={(e) => setKeepUnfinishedGoals(e.target.checked)}
                          className="w-4 h-4 rounded accent-zinc-900 dark:accent-zinc-100 cursor-pointer shrink-0"
                        />
                        <span className="text-xs font-medium text-text-primary">
                          {t('study.summaryKeepUnfinishedLabel')}
                        </span>
                      </label>
                    </div>
                  )}
                </div>
              )}

              {sessionNotes.records.map(note => (
                <Link key={note.id} href={`/notes?noteId=${encodeURIComponent(note.id)}`} className="flex justify-between gap-3 rounded-xl bg-sky-50 p-3 text-sm dark:bg-sky-500/10"><strong>{note.title}</strong><span>{lang === 'vi' ? 'Xem trong Ghi chú →' : 'View in Notes →'}</span></Link>
              ))}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    applyCarryOverTasks();
                    setSummaryModalData(null);
                    setPhase('setup');
                  }}
                  className="h-9 px-3.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950 hover:bg-surface-hover text-xs font-medium text-text-primary transition-colors cursor-pointer"
                >
                  {t('study.summaryBackSetupBtn')}
                </button>
                <Link
                  href="/dashboard"
                  onClick={() => {
                    applyCarryOverTasks();
                  }}
                  className="h-9 px-4 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-medium inline-flex items-center transition-colors"
                >
                  {t('study.summaryGoDashboardBtn')}
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // RENDER STEP 1: STUDY SESSION SETUP VIEW
  // =========================================================================
  return (
    <div className="dms-app-layout">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        subjects={subjects}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      <div className="dms-workspace">
        <Header
          pageTitle={t('nav.study')}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        <div className="dms-content-wrapper bg-[#F4F7FB] dark:bg-zinc-950">
          <main className="dms-main-view bg-[#F4F7FB] dark:bg-zinc-950">
            <div className="w-full max-w-none space-y-7 pb-12">
              {/* Header Row + Live Streak Status Pill */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-text-primary">
                    {t('study.pageTitle')}
                  </h1>
                  <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                    {t('study.setupSubtitle')}
                  </p>
                </div>

                {studyStats && (
                  <div className="inline-flex items-center gap-2.5 h-10 px-3.5 rounded-lg border border-amber-200/70 bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300 text-xs sm:text-sm self-start sm:self-auto shrink-0">
                    <Flame
                      size={15}
                      className={
                        studyStats.today_completed ? 'text-amber-500' : 'text-zinc-400'
                      }
                    />
                    <span className="font-semibold text-text-primary tabular-nums">
                      {t('study.streakDaysLabel', { count: studyStats.current_streak })}
                    </span>
                    <span className="h-4 w-px bg-zinc-200 dark:bg-white/[0.08]" />
                    <span className="font-mono text-xs text-text-muted tabular-nums">
                      {t('study.streakGoalProgress', {
                        current: studyStats.today_minutes,
                        target: studyStats.streak_threshold_minutes,
                      })}
                    </span>
                  </div>
                )}
              </div>

              {/* Spacious 2-Column Setup Layout (flex-1 + fixed w-96 sticky) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start w-full">
                {/* Left: Single Goal List + Spacious Document Picker */}
                <div className="lg:col-span-8 min-w-0 w-full space-y-5">
                  {/* 1. Unified Session Goals (Single Input + Clean Preparation List) */}
                  <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06] shadow-sm p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-semibold text-text-primary">
                        <span className="inline-grid place-items-center size-6 rounded-full bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300 text-xs mr-2">01</span>{t('study.stepGoalLabel').replace(/^\d+\.\s*/, '')}
                      </h2>
                      {tasks.length > 0 && (
                        <span className="text-xs font-mono tabular-nums text-text-muted">
                          {tasks.length}
                        </span>
                      )}
                    </div>

                    <form onSubmit={handleAddTask} className="flex items-center gap-2.5">
                      <input
                        type="text"
                        value={taskInput}
                        onChange={(e) => setTaskInput(e.target.value)}
                        placeholder={t('study.tasksPlaceholder')}
                        maxLength={160}
                        className="flex-1 h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-zinc-50/60 dark:bg-zinc-950/70 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 focus:bg-white dark:focus:bg-zinc-950 transition-colors"
                      />
                      <button
                        type="submit"
                        disabled={!taskInput.trim()}
                        className="h-11 px-4 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-900 hover:bg-surface-hover dark:hover:border-white/[0.14] text-sm font-medium text-text-primary inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                      >
                        <Plus size={15} />
                        <span>{t('study.tasksAddBtn')}</span>
                      </button>
                    </form>

                    {/* Quick Goal Suggestions based on selected documents */}
                    {goalSuggestions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[11px] text-text-muted mr-0.5">
                          {t('study.goalSuggestionsLabel')}
                        </span>
                        {goalSuggestions.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => handleAddSuggestion(suggestion)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950/60 hover:border-zinc-300 dark:hover:border-zinc-600 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100 text-xs text-text-secondary transition-colors cursor-pointer max-w-full"
                          >
                            <Plus size={11} className="shrink-0 text-zinc-400" />
                            <span className="truncate">{suggestion}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {tasks.length === 0 ? (
                      <p className="text-xs text-text-muted pt-1">
                        {t('study.tasksEmpty')}
                      </p>
                    ) : (
                      <ul className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] max-h-56 overflow-y-auto thin-scrollbar pt-1">
                        {tasks.map((task) => (
                          <li
                            key={task.id}
                            className="group py-2.5 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <input type="checkbox" aria-label={task.text} checked={task.completed} onChange={() => handleToggleTask(task.id)} className="accent-sky-600" />
                              <span className="text-sm text-text-primary truncate">
                                {task.text}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              aria-label={t('common.delete')}
                              className="p-1.5 rounded-md text-text-muted opacity-100 [@media(hover:hover)]:opacity-0 group-hover:!opacity-100 focus-visible:!opacity-100 hover:text-red-500 hover:bg-red-500/10 transition-all cursor-pointer shrink-0"
                            >
                              <X size={14} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* 2. Spacious Multi-Document Selector */}
                  <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06] shadow-sm p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-semibold text-text-primary">
                          <span className="inline-grid place-items-center size-6 rounded-full bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300 text-xs mr-2">02</span>{t('study.stepDocsLabel').replace(/^\d+\.\s*/, '')}
                        </h2>
                        <p className="text-xs text-text-muted mt-1">
                          {t('study.stepDocsHint')}
                        </p>
                      </div>
                      {selectedDocs.length > 0 && (
                        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 shrink-0">
                          {t('study.stepDocsSelectedCount', { count: selectedDocs.length })}
                        </span>
                      )}
                    </div>

                    {/* Selected Chips */}
                    {selectedDocs.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {selectedDocs.map((doc) => (
                          <span
                            key={doc.id}
                            className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1 rounded-md bg-zinc-100 text-zinc-700 border border-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700 text-xs font-medium max-w-[260px]"
                          >
                            <span className="truncate">{doc.title}</span>
                            <button
                              type="button"
                              onClick={() => handleToggleDocSelection(doc.id)}
                              className="p-0.5 rounded hover:bg-zinc-200/80 dark:hover:bg-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer shrink-0 transition-colors"
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Search & Subject Filter */}
                    {documents.length > 0 && (
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <div className="relative flex-1">
                          <Search
                            size={15}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
                          />
                          <input
                            type="text"
                            value={docSearch}
                            onChange={(e) => setDocSearch(e.target.value)}
                            placeholder={t('study.stepDocsSearchPlaceholder')}
                            className="w-full h-10 pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-zinc-50/60 dark:bg-zinc-950/70 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 focus:bg-white dark:focus:bg-zinc-950 transition-colors"
                          />
                        </div>
                        <select
                          value={docSubjectFilter}
                          onChange={(e) => setDocSubjectFilter(e.target.value)}
                          className="h-10 px-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-zinc-50/60 dark:bg-zinc-950/70 text-sm text-text-primary focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 cursor-pointer sm:min-w-[180px]"
                        >
                          <option value="all">{t('study.stepDocsAllSubjects')}</option>
                          {subjects.map((sub) => (
                            <option key={sub.id} value={sub.id}>
                              {sub.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Document Checklist */}
                    {isLoadingLibrary ? (
                      <div className="space-y-2.5 animate-pulse py-2">
                        {[1, 2, 3, 4].map((i) => (
                          <div
                            key={i}
                            className="h-14 rounded-lg bg-zinc-100 dark:bg-zinc-800/50"
                          />
                        ))}
                      </div>
                    ) : documents.length === 0 ? (
                      <div className="py-8 px-4 rounded-lg border border-dashed border-zinc-200 dark:border-white/[0.08] text-center text-sm text-text-muted">
                        {t('study.stepDocsEmpty')}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.06] divide-y divide-zinc-200/70 dark:divide-white/[0.06] max-h-[420px] overflow-y-auto thin-scrollbar bg-canvas/40 dark:bg-zinc-950/40">
                        {filteredSetupDocs.map((doc) => {
                          const checked = selectedDocIds.includes(doc.id);
                          const sub = subjectMap[doc.subjectId];
                          return (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={() => handleToggleDocSelection(doc.id)}
                              className={`w-full py-3 px-3.5 flex items-center gap-3.5 text-left transition-colors cursor-pointer ${
                                checked
                                  ? 'bg-sky-50/70 border border-sky-300 dark:bg-sky-500/10 dark:border-sky-500/40'
                                  : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                              }`}
                            >
                              <span
                                className={`w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                                  checked
                                    ? 'bg-zinc-900 border-zinc-900 text-white dark:bg-zinc-100 dark:border-zinc-100 dark:text-zinc-950'
                                    : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                                }`}
                              >
                                {checked && <Check size={11} strokeWidth={3} />}
                              </span>
                              <FileTypeVisual fileType={doc.fileType} size="sm" />
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-text-primary truncate">
                                  {doc.title}
                                </p>
                                <p className="text-xs text-text-muted truncate mt-0.5">
                                  <span className="uppercase font-mono text-[10px]">
                                    {doc.fileType}
                                  </span>
                                  {sub ? ` · ${sub.title}` : ''}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>

                {/* Right (Sticky w-96): Pomodoro Duration & Session Summary */}
                <aside className="w-full lg:col-span-4 lg:sticky lg:top-6 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.06] shadow-sm p-6 space-y-6">
                  {/* Duration Selector */}
                  <div className="space-y-3">
                    <h2 className="text-base font-semibold text-text-primary">
                      <span className="inline-grid place-items-center size-6 rounded-full bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300 text-xs mr-2">03</span>{t('study.stepDurationLabel').replace(/^\d+\.\s*/, '')}
                    </h2>

                    <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-white/[0.06]">
                      {(
                        [
                          { id: '25' as const, label: t('study.durationPreset25') },
                          { id: '50' as const, label: t('study.durationPreset50') },
                          { id: 'custom' as const, label: t('study.durationCustom') },
                        ]
                      ).map((opt) => {
                        const active = durationPreset === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setDurationPreset(opt.id)}
                            className={`h-9 rounded-md text-xs sm:text-sm transition-all cursor-pointer ${
                              active
                                ? 'bg-white text-zinc-900 font-semibold shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 font-medium'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {durationPreset === 'custom' && (
                      <div className="flex items-center gap-2.5 pt-1">
                        <input
                          type="number"
                          min={1}
                          max={180}
                          value={customMinutes}
                          onChange={(e) => setCustomMinutes(Number(e.target.value))}
                          className="w-24 h-10 px-3 rounded-lg border border-zinc-200 dark:border-white/[0.08] bg-zinc-50/60 dark:bg-zinc-950 text-sm font-mono tabular-nums text-text-primary text-right focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500"
                        />
                        <span className="text-xs text-text-muted">
                          {t('study.durationMinutesUnit')} (1–180)
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Clean Session Preview */}
                  <div className="pt-4 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-text-muted">
                        {t('study.stepDurationLabel').replace(/^\d+\.\s*/, '')}
                      </span>
                      <span className="text-sm font-mono font-semibold text-text-primary tabular-nums">
                        {resolvedDurationMinutes} {t('study.durationMinutesUnit')}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-text-muted">
                          {t('study.stepDocsLabel').replace(/^\d+\.\s*/, '')}
                        </span>
                        <span className="text-xs font-mono font-medium text-text-primary tabular-nums">
                          {selectedDocs.length}
                        </span>
                      </div>
                      {selectedDocs.length > 0 && (
                        <ul className="space-y-1 pt-0.5">
                          {selectedDocs.slice(0, 3).map((doc) => (
                            <li
                              key={doc.id}
                              className="flex items-center gap-1.5 text-xs text-text-secondary truncate"
                            >
                              <FileTypeVisual fileType={doc.fileType} size="sm" />
                              <span className="truncate">{doc.title}</span>
                            </li>
                          ))}
                          {selectedDocs.length > 3 && (
                            <li className="text-[11px] text-text-muted pl-4">
                              +{selectedDocs.length - 3}
                            </li>
                          )}
                        </ul>
                      )}
                    </div>

                    <div className="pt-2 border-t border-zinc-200/60 dark:border-white/[0.05] flex items-center gap-2 text-xs text-text-secondary">
                      <Flame
                        size={13}
                        className={
                          studyStats?.today_completed ? 'text-amber-500 shrink-0' : 'text-zinc-400 shrink-0'
                        }
                      />
                      <span className="truncate">
                        {studyStats?.today_completed
                          ? t('study.streakKeptToday')
                          : t('study.streakNeedMore', {
                              minutes: Math.max(
                                0,
                                (studyStats?.streak_threshold_minutes ?? 5) -
                                  (studyStats?.today_minutes ?? 0)
                              ),
                            })}
                      </span>
                    </div>
                  </div>

                  {/* Neutral Primary Start CTA */}
                  <button
                    type="button"
                    onClick={handleStartSession}
                    className="w-full h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-sm sm:text-base font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Play size={16} />
                    <span>{t('study.startSessionBtn')}</span>
                  </button>
                </aside>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

export default function StudySpacePage() {
  return (
    <Suspense fallback={null}>
      <StudySpacePageContent />
    </Suspense>
  );
}
