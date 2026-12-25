'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback, Suspense } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import {
  MessageSquare,
  ArrowUp,
  UploadCloud,
  BookOpen,
  FileText,
  Trash2,
  Copy,
  Check,
  Loader2,
  AlertTriangle,
  ArrowRightLeft,
  Globe,
  SquarePen,
  PanelLeft,
  Eye,
  ExternalLink,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { EmptyState } from '@/components/common/EmptyState';
import { RichText } from '@/components/common/RichText';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { CitationPreviewModal } from '@/components/chat/CitationPreviewModal';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Subject, Document, ChatMessage, ChatSession, Citation } from '@/types';
import { aiApi, documentsApi, subjectsApi, notesApi } from '@/lib/api';
import { getSubjectColor } from '@/lib/subjectColors';

const SUGGESTED_PROMPT_KEYS = [
  'chat.suggestion1',
  'chat.suggestion2',
  'chat.suggestion3',
];

function deduplicateCitations(citations?: Citation[]): Citation[] {
  if (!citations || citations.length === 0) return [];
  const seen = new Set<string>();
  const result: Citation[] = [];
  for (const cite of citations) {
    const isWeb = cite.sourceType === 'web' || Boolean(cite.url);
    const key = isWeb
      ? `web:${cite.url || ''}`
      : `doc:${cite.documentId}:${cite.pageNumber ?? 0}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cite);
    }
  }
  return result;
}

function ChatPageContent() {
  const { showToast } = useToast();
  const { lang, t } = useLanguage();
  const searchParams = useSearchParams();
  const paramDocId = searchParams.get('docId');
  const paramSubjectId = searchParams.get('subjectId');

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState(paramSubjectId || 'all');
  const [inputValue, setInputValue] = useState('');

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isLoadingSessions, setIsLoadingSessions] = useState<boolean>(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingDeleteSession, setPendingDeleteSession] = useState<ChatSession | null>(null);
  const [isDeletingSession, setIsDeletingSession] = useState<boolean>(false);
  const [previewCitation, setPreviewCitation] = useState<Citation | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    subjectsApi.getAll().then(setSubjects).catch(() => {});
    documentsApi.getAll().then(setDocuments).catch(() => {});
  }, []);

  // Load past multi-session conversations on mount
  useEffect(() => {
    let active = true;
    setIsLoadingSessions(true);
    aiApi
      .listChatSessions()
      .then((list) => {
        if (!active) return;
        setSessions(list);
      })
      .catch(() => {
        if (active) setSessions([]);
      })
      .finally(() => {
        if (active) setIsLoadingSessions(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Sync subject dropdown when navigating with ?subjectId=...
  useEffect(() => {
    if (paramSubjectId) {
      setSelectedSubjectId(paramSubjectId);
    }
  }, [paramSubjectId]);

  // If legacy ?docId=... was provided without subjectId, auto-resolve its subject
  useEffect(() => {
    if (!paramDocId || paramSubjectId || documents.length === 0) return;
    const matched = documents.find((d) => String(d.id) === String(paramDocId));
    if (matched?.subjectId) {
      setSelectedSubjectId(String(matched.subjectId));
    }
  }, [paramDocId, paramSubjectId, documents]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const subjectById = useMemo(() => {
    const map: Record<string, Subject> = {};
    for (const s of subjects) {
      map[String(s.id)] = s;
    }
    return map;
  }, [subjects]);

  const handleSelectSession = useCallback(async (session: ChatSession) => {
    setActiveSessionId(session.id);
    setSelectedSubjectId(session.subjectId || 'all');
    setIsLoadingMessages(true);
    try {
      const list = await aiApi.listSessionMessages(session.id);
      setMessages(list);
    } catch {
      setMessages([]);
    } finally {
      setIsLoadingMessages(false);
    }
  }, []);

  const handleNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setInputValue('');
    textarea.current?.focus();
  };

  const sendQuery = useCallback(
    async (
      rawQuery: string,
      options?: { allowGeneralKnowledge?: boolean; overrideSubjectId?: string }
    ) => {
      const query = rawQuery.trim();
      if (!query || isSending) return;

      const targetSubjectId = options?.overrideSubjectId ?? selectedSubjectId;
      const allowGeneralKnowledge = Boolean(options?.allowGeneralKnowledge);

      const optimisticMsg: ChatMessage = {
        id: `temp_${Date.now()}`,
        conversationId: activeSessionId ? `session:${activeSessionId}` : 'conv_direct',
        sender: 'user',
        content: query,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, optimisticMsg]);
      if (!options?.allowGeneralKnowledge && !options?.overrideSubjectId) {
        setInputValue('');
      }

      try {
        setIsSending(true);
        const { userMessage, assistantMessage, session } = await aiApi.sendChatMessage({
          query,
          subjectId: targetSubjectId !== 'all' ? targetSubjectId : undefined,
          sessionId: activeSessionId,
          allowGeneralKnowledge,
          lang,
        });

        if (session) {
          setActiveSessionId(session.id);
          setSessions((prev) => [
            session,
            ...prev.filter((item) => item.id !== session.id),
          ]);
        }

        setMessages((prev) => [
          ...prev.filter((m) => m.id !== optimisticMsg.id),
          userMessage,
          assistantMessage,
        ]);
      } catch (err: unknown) {
        const errorText =
          err instanceof Error ? err.message : t('chat.connectError');
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            conversationId: 'conv_direct',
            sender: 'assistant',
            content: errorText,
            createdAt: new Date().toISOString(),
          },
        ]);
      } finally {
        setIsSending(false);
      }
    },
    [activeSessionId, isSending, lang, selectedSubjectId, t]
  );

  const handleSwitchSubjectAndAsk = (targetSubjectId: string, promptText: string) => {
    if (!promptText.trim() || isSending) return;
    setSelectedSubjectId(String(targetSubjectId));
    void sendQuery(promptText, { overrideSubjectId: String(targetSubjectId) });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendQuery(inputValue);
  };

  const handleCopy = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      showToast(t('chat.copiedAnswer'), 'success');
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      showToast(t('common.copyFailed'), 'error');
    }
  };

  const handleConfirmDeleteSession = async () => {
    if (!pendingDeleteSession) return;
    try {
      setIsDeletingSession(true);
      await aiApi.deleteChatSession(pendingDeleteSession.id);
      setSessions((prev) => prev.filter((s) => s.id !== pendingDeleteSession.id));
      if (activeSessionId === pendingDeleteSession.id) {
        setActiveSessionId(null);
        setMessages([]);
      }
      setPendingDeleteSession(null);
      showToast(t('chat.deleteSessionSuccess'), 'success');
    } catch {
      showToast(t('chat.clearHistoryError'), 'error');
    } finally {
      setIsDeletingSession(false);
    }
  };

  const saving = useRef(new Set<string>());
  const [busyNotes, setBusyNotes] = useState<string[]>([]);

  useEffect(() => {
    const field = textarea.current;
    if (field) {
      field.style.height = 'auto';
      field.style.height = Math.min(field.scrollHeight, 120) + 'px';
    }
  }, [inputValue]);

  async function saveAnswer(message: ChatMessage) {
    if (saving.current.has(message.id)) return;
    saving.current.add(message.id);
    setBusyNotes([...saving.current]);
    try {
      await notesApi.create({
        title: message.content.replace(/^[#*\s]+/, '').split('\n')[0].slice(0, 160),
        content: message.content,
        documentId: null,
        subjectId: selectedSubjectId === 'all' ? null : selectedSubjectId,
      });
      showToast(t('chat.noteSaved'), 'success');
    } catch {
      showToast(t('notes.createError'), 'error');
    } finally {
      saving.current.delete(message.id);
      setBusyNotes([...saving.current]);
    }
  }

  const hasContext = documents.length > 0;
  const activeSubject = useMemo(
    () =>
      subjects.find(
        (subject) => String(subject.id) === String(selectedSubjectId)
      ) || null,
    [selectedSubjectId, subjects]
  );
  const scopeLabel = activeSubject?.title || t('dashboard.allSubjects');
  const scopeDotColor = activeSubject ? getSubjectColor(activeSubject) : '#0ea5e9';
  const isSubjectFiltered = selectedSubjectId !== 'all';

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
          pageTitle={t('nav.chat')}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        <div className="dms-content-wrapper bg-[#F4F7FB] dark:bg-zinc-950 p-2 sm:p-4">
          <div className="flex flex-1 min-w-0 min-h-0 h-[calc(100vh-5.5rem)] max-h-full bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-sm overflow-hidden">
            {/* Collapsible Left Conversation History Panel */}
            <aside
              aria-hidden={!showHistory}
              className={`hidden md:flex shrink-0 bg-slate-50/60 dark:bg-zinc-950/40 border-slate-200/70 dark:border-white/[0.06] overflow-hidden transition-all duration-200 ease-out ${
                showHistory
                  ? 'w-64 opacity-100 border-r'
                  : 'w-0 opacity-0 border-r-0 pointer-events-none'
              }`}
            >
              <div className="w-64 h-full flex flex-col p-3 shrink-0">
                {/* New Chat CTA */}
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="w-full h-9 px-3 rounded-xl bg-white/90 hover:bg-slate-100/80 text-slate-700 border border-slate-200/80 dark:bg-zinc-800/60 dark:hover:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700/80 text-[13px] font-medium flex items-center gap-2 transition shrink-0 cursor-pointer"
                >
                  <SquarePen className="w-4 h-4 text-slate-500 dark:text-zinc-400 shrink-0" />
                  <span className="truncate">{t('chat.newChatBtn')}</span>
                </button>

                {/* Section Label */}
                <div className="px-2.5 pt-4 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 shrink-0">
                  {t('chat.historyTitle')}
                </div>

                {/* Past Sessions List */}
                <div className="flex-1 min-h-0 overflow-y-auto thin-scrollbar flex flex-col">
                  {isLoadingSessions ? (
                    <div className="space-y-1.5 animate-pulse">
                      {[1, 2, 3, 4].map((i) => (
                        <div
                          key={i}
                          className="h-9 rounded-xl bg-slate-100 dark:bg-zinc-800/60"
                        />
                      ))}
                    </div>
                  ) : sessions.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center px-4 pb-12">
                      <div className="w-9 h-9 rounded-xl bg-slate-100/80 dark:bg-zinc-800/60 text-slate-400 dark:text-zinc-500 flex items-center justify-center mb-2.5">
                        <MessageSquare size={16} />
                      </div>
                      <p className="text-xs text-slate-400 dark:text-zinc-500 leading-relaxed">
                        {t('chat.historyEmpty')}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      {sessions.map((session) => {
                        const isActive = activeSessionId === session.id;
                        const sessionSubject = session.subjectId
                          ? subjectById[String(session.subjectId)]
                          : null;
                        const dotColor = sessionSubject
                          ? getSubjectColor(sessionSubject)
                          : '#0ea5e9';

                        return (
                          <div
                            key={session.id}
                            className={`group/session relative flex items-center gap-2 px-2.5 py-2 rounded-xl text-[13px] transition ${
                              isActive
                                ? 'bg-slate-100 text-slate-900 font-medium dark:bg-zinc-800 dark:text-white'
                                : 'text-slate-600 dark:text-zinc-300 hover:bg-slate-100/80 dark:hover:bg-zinc-800/70'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => void handleSelectSession(session)}
                              title={session.title}
                              className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: dotColor }}
                              />
                              <span className="truncate leading-snug">
                                {session.title}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPendingDeleteSession(session);
                              }}
                              title={t('common.delete')}
                              aria-label={t('common.delete')}
                              className="p-1 rounded-lg opacity-0 group-hover/session:opacity-100 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-all cursor-pointer shrink-0"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </aside>

            {/* Main Chat Pane */}
            <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full bg-white dark:bg-zinc-900">
              {/* Slim Full-Width Subject-Only Context Toolbar */}
              <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 dark:border-zinc-800/80 shrink-0">
                <div className="w-full flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowHistory((prev) => !prev)}
                      title={t('chat.historyTitle')}
                      aria-label={t('chat.historyTitle')}
                      aria-expanded={showHistory}
                      className={`hidden md:inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                        showHistory
                          ? 'bg-sky-50 text-sky-700 border-sky-200/70 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25'
                          : 'bg-white dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100'
                      }`}
                    >
                      <PanelLeft size={15} />
                    </button>

                    <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 truncate">
                      {t('chat.pageTitle')}
                    </h1>
                    <span
                      title={scopeLabel}
                      className="inline-flex min-w-0 items-center gap-2 rounded-lg bg-sky-50 dark:bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-700 dark:text-sky-300"
                    >
                      <span
                        className="w-1.5 h-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: scopeDotColor }}
                      />
                      <span className="truncate max-w-[220px]">{scopeLabel}</span>
                    </span>
                  </div>

                  {/* Subject-Only Selector + Mobile New Chat */}
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <button
                      type="button"
                      onClick={handleNewChat}
                      className="md:hidden h-9 px-3 rounded-xl bg-slate-50/90 hover:bg-slate-100 text-slate-700 border border-slate-200/80 dark:bg-zinc-800/60 dark:hover:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700/80 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <SquarePen className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
                      <span>{t('chat.newChatBtn')}</span>
                    </button>

                    <div className="relative flex items-center">
                      <BookOpen
                        size={14}
                        className="absolute left-3 text-slate-400 dark:text-zinc-500 pointer-events-none"
                      />
                      <select
                        value={selectedSubjectId}
                        onChange={(e) => setSelectedSubjectId(e.target.value)}
                        aria-label={t('dashboard.filterAllSubjects')}
                        className={`h-9 pl-8 pr-7 rounded-xl text-xs sm:text-sm font-medium border focus:outline-none focus:border-sky-400 dark:focus:border-sky-500 cursor-pointer transition-colors max-w-[260px] truncate ${
                          isSubjectFiltered
                            ? 'bg-sky-50/60 dark:bg-sky-500/10 text-slate-900 dark:text-zinc-100 border-sky-200/80 dark:border-sky-500/30'
                            : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <option value="all">
                          {t('chat.allSubjects', { count: subjects.length })}
                        </option>
                        {subjects.map((sub) => (
                          <option key={sub.id} value={sub.id}>
                            {sub.code ? `[${sub.code}] ` : ''}
                            {sub.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Empty Context State */}
              {!hasContext && !isLoadingMessages ? (
                <div className="flex-1 flex items-center justify-center p-6">
                  <EmptyState
                    icon={MessageSquare}
                    title={t('chat.emptyContextTitle')}
                    description={t('chat.emptyContextDesc')}
                    actionLabel={t('chat.emptyContextAction')}
                    actionIcon={UploadCloud}
                    onAction={() => (window.location.href = '/dashboard')}
                  />
                </div>
              ) : (
                /* Seamless Centered Reading Stream */
                <>
                  <div className="flex-1 overflow-y-auto thin-scrollbar px-4 sm:px-6 lg:px-8 py-8">
                    <div className="max-w-4xl mx-auto w-full space-y-6">
                      {isLoadingMessages ? (
                        <div className="space-y-6 animate-pulse py-4">
                          <div className="h-10 bg-slate-100 dark:bg-zinc-800/70 rounded-2xl w-2/5 ml-auto" />
                          <div className="space-y-2.5 w-11/12">
                            <div className="h-4 bg-slate-100 dark:bg-zinc-800/70 rounded w-3/4" />
                            <div className="h-4 bg-slate-100 dark:bg-zinc-800/70 rounded w-full" />
                            <div className="h-4 bg-slate-100 dark:bg-zinc-800/70 rounded w-5/6" />
                          </div>
                        </div>
                      ) : messages.length === 0 ? (
                        <div className="py-12 sm:py-16 flex flex-col items-center justify-center text-center">
                          <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-zinc-800 border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-center mb-4">
                            <Image
                              width={24}
                              height={24}
                              src="/brand/docunest-mark.png"
                              alt=""
                              className="w-6 h-6 object-contain"
                            />
                          </div>
                          <h2 className="text-lg font-semibold text-slate-900 dark:text-zinc-100 mb-1.5">
                            {t('chat.startTitle')}
                          </h2>
                          <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-md mb-8 leading-relaxed">
                            {t('chat.startDesc')}
                          </p>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
                            {SUGGESTED_PROMPT_KEYS.map((key) => {
                              const prompt = t(key);
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => void sendQuery(prompt)}
                                  disabled={isSending}
                                  className="text-left p-4 rounded-xl bg-slate-50/70 hover:bg-slate-100/80 dark:bg-zinc-800/50 dark:hover:bg-zinc-800 border border-slate-200/80 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
                                >
                                  <p className="text-xs sm:text-[13px] text-slate-700 dark:text-zinc-300 leading-relaxed line-clamp-3">
                                    {prompt}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        messages.map((m, idx) => {
                          const isUser = m.sender === 'user';
                          const uniqueCitations = !isUser
                            ? deduplicateCitations(m.citations)
                            : [];
                          const webCitations = uniqueCitations.filter(
                            (c) =>
                              (c.sourceType === 'web' || Boolean(c.url)) &&
                              typeof c.url === 'string' &&
                              /^https?:\/\//i.test(c.url)
                          );
                          const docCitations = uniqueCitations.filter(
                            (c) =>
                              c.sourceType !== 'web' &&
                              !c.url &&
                              Boolean(c.documentId)
                          );
                          const isOutsideDocs = Boolean(
                            m.isGeneralKnowledge || webCitations.length > 0
                          );

                          if (isUser) {
                            return (
                              <div key={m.id} className="flex justify-end">
                                <div className="max-w-[78%] bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 rounded-2xl rounded-tr-sm shadow-sm px-4 py-2.5 text-[15px] leading-relaxed">
                                  <RichText
                                    content={m.content}
                                    className="text-[15px] leading-relaxed"
                                  />
                                </div>
                              </div>
                            );
                          }

                          const triggeringPrompt =
                            m.originalPrompt ||
                            (idx > 0 && messages[idx - 1]?.sender === 'user'
                              ? messages[idx - 1].content
                              : '');

                          const showTier2Switch =
                            m.ragStatus === 'other_subject_match' &&
                            Boolean(m.suggestedSubject) &&
                            Boolean(triggeringPrompt);

                          const showGeneralFallback =
                            (m.ragStatus === 'not_found' ||
                              m.ragStatus === 'other_subject_match') &&
                            Boolean(triggeringPrompt);

                          return (
                            <div key={m.id} className="group flex gap-3.5 items-start">
                              {/* Minimalist Neutral Avatar */}
                              <div className="w-7 h-7 rounded-full border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 flex items-center justify-center shrink-0 mt-1">
                                <Image
                                  width={24}
                                  height={24}
                                  src="/brand/docunest-mark.png"
                                  alt=""
                                  className="w-4 h-4 object-contain"
                                />
                              </div>

                              {/* Clean Reading Area */}
                              <div className="flex-1 min-w-0 space-y-3">
                                {/* Tier 3 Warning Pill: Outside Your Documents */}
                                {isOutsideDocs && (
                                  <div>
                                    <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-700 border border-amber-200/70 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/25 text-xs font-medium rounded-md px-2.5 py-0.5">
                                      <AlertTriangle size={12} className="shrink-0" />
                                      <span>
                                        {webCitations.length > 0
                                          ? t('chat.generalKnowledgeBadge')
                                          : t('chat.generalKnowledgeOnlyBadge')}
                                      </span>
                                    </span>
                                  </div>
                                )}

                                <RichText
                                  content={m.content}
                                  className="text-[15px] leading-7 text-slate-800 dark:text-zinc-200"
                                  variant="chat"
                                />

                                {/* Tier 2 & Tier 3 Interactive Action Buttons */}
                                {(showTier2Switch || showGeneralFallback) && (
                                  <div className="pt-1 flex flex-wrap items-center gap-2">
                                    {showTier2Switch && m.suggestedSubject && (
                                      <button
                                        type="button"
                                        disabled={isSending}
                                        onClick={() =>
                                          handleSwitchSubjectAndAsk(
                                            m.suggestedSubject!.id,
                                            triggeringPrompt
                                          )
                                        }
                                        className="h-8 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-zinc-950 text-xs font-medium shadow-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                                      >
                                        <ArrowRightLeft size={13} />
                                        <span>
                                          {t('chat.switchSubjectAskBtn', {
                                            subject: m.suggestedSubject.name,
                                          })}
                                        </span>
                                      </button>
                                    )}

                                    {showGeneralFallback && (
                                      <button
                                        type="button"
                                        disabled={isSending}
                                        onClick={() =>
                                          void sendQuery(triggeringPrompt, {
                                            allowGeneralKnowledge: true,
                                          })
                                        }
                                        className="h-8 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                                      >
                                        <Globe
                                          size={13}
                                          className="text-slate-400 dark:text-zinc-400"
                                        />
                                        <span>{t('chat.generalKnowledgeBtn')}</span>
                                      </button>
                                    )}
                                  </div>
                                )}

                                {/* Verified External Web Sources (Tier 3 Google Search Grounding ONLY) */}
                                {isOutsideDocs && webCitations.length > 0 && (
                                  <div className="pt-1 flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500 mr-1">
                                      {t('chat.webSourcesLabel')}
                                    </span>
                                    {webCitations.map((cite) => (
                                      <a
                                        key={cite.url}
                                        href={cite.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title={cite.url}
                                        className="inline-flex items-center gap-1.5 max-w-[260px] px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100/90 hover:bg-slate-200/80 text-slate-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-200 border border-slate-200/80 dark:border-zinc-700 transition-colors"
                                      >
                                        <Globe size={11} className="text-sky-500 shrink-0" />
                                        <span className="truncate">{cite.documentTitle}</span>
                                        {cite.domain && (
                                          <span className="text-[10px] text-slate-400 dark:text-zinc-400 shrink-0">
                                            · {cite.domain}
                                          </span>
                                        )}
                                        <ExternalLink size={10} className="shrink-0 opacity-70" />
                                      </a>
                                    ))}
                                  </div>
                                )}

                                {/* In-Place Document Citation Chips (STRICTLY Cited Pages Only, Stay on /chat via Modal) */}
                                {!isOutsideDocs && docCitations.length > 0 && (
                                  <div className="pt-1 flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500 mr-1">
                                      {t('chat.references')}
                                    </span>
                                    {docCitations.map((cite, index) => (
                                      <button
                                        key={`${cite.documentId}-${cite.pageNumber ?? 0}`}
                                        type="button"
                                        onClick={() => setPreviewCitation(cite)}
                                        title={[
                                          cite.documentTitle,
                                          cite.pageNumber &&
                                            t('chat.pageShort', {
                                              page: cite.pageNumber,
                                            }),
                                        ]
                                          .filter(Boolean)
                                          .join(' · ')}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-sky-50 hover:bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 dark:text-sky-300 border border-sky-200/70 dark:border-sky-500/25 transition-colors cursor-pointer"
                                      >
                                        <FileText size={11} className="text-sky-500 shrink-0" />
                                        <span className="truncate">
                                          {t('chat.sourceNumber', { count: index + 1 })}
                                        </span>
                                        {cite.pageNumber ? (
                                          <span className="shrink-0 font-semibold text-sky-600/80 dark:text-sky-300/80 tabular-nums">
                                            · {t('chat.pageShort', { page: cite.pageNumber })}
                                          </span>
                                        ) : null}
                                        <Eye size={11} className="shrink-0 opacity-70" />
                                      </button>
                                    ))}
                                  </div>
                                )}

                                {/* Subtle Save Note & Copy Actions */}
                                <div className="flex items-center gap-2 pt-0.5">
                                  <button
                                    type="button"
                                    onClick={() => void saveAnswer(m)}
                                    disabled={busyNotes.includes(m.id)}
                                    className="rounded-md px-2 py-1 text-xs font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-500/10 disabled:opacity-50 cursor-pointer transition-colors"
                                  >
                                    {t(
                                      busyNotes.includes(m.id)
                                        ? 'common.saving'
                                        : 'chat.saveNote'
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleCopy(m.id, m.content)}
                                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs text-slate-400 hover:text-slate-800 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800/80 cursor-pointer transition-colors"
                                  >
                                    {copiedId === m.id ? (
                                      <>
                                        <Check
                                          size={13}
                                          className="text-emerald-600 dark:text-emerald-400"
                                        />
                                        <span className="text-emerald-600 dark:text-emerald-400">
                                          {t('common.copied')}
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy size={13} />
                                        <span>{t('common.copy')}</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}

                      {/* Minimalist Typing Indicator */}
                      {isSending && (
                        <div className="flex gap-3.5 items-center">
                          <div className="w-7 h-7 rounded-full border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 flex items-center justify-center shrink-0">
                            <Loader2
                              size={14}
                              className="animate-spin text-slate-500 dark:text-zinc-400"
                            />
                          </div>
                          <span className="text-sm text-slate-500 dark:text-zinc-400">
                            {t('chat.thinking')}
                          </span>
                        </div>
                      )}

                      <div ref={messagesEndRef} />
                    </div>
                  </div>

                  {/* Centered Clean Bottom Chat Input */}
                  <div className="px-4 sm:px-6 lg:px-8 pb-5 pt-3 shrink-0 bg-gradient-to-t from-white via-white to-transparent dark:from-zinc-900 dark:via-zinc-900">
                    <form
                      onSubmit={handleSendMessage}
                      className="max-w-4xl mx-auto w-full"
                    >
                      <div className="rounded-2xl border border-slate-200/90 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-800/60 focus-within:bg-white dark:focus-within:bg-zinc-900 focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-500/10 transition-all p-2 pl-4 flex items-end gap-2">
                        <textarea
                          rows={1}
                          ref={textarea}
                          onKeyDown={(e) => {
                            if (
                              e.key === 'Enter' &&
                              !e.shiftKey &&
                              !e.nativeEvent.isComposing
                            ) {
                              e.preventDefault();
                              e.currentTarget.form?.requestSubmit();
                            }
                          }}
                          value={inputValue}
                          onChange={(e) => setInputValue(e.target.value)}
                          disabled={isSending}
                          placeholder={t('chat.inputPlaceholder')}
                          className="flex-1 resize-none min-w-0 bg-transparent text-sm sm:text-[15px] text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none disabled:opacity-60 py-1"
                        />
                        <button
                          type="submit"
                          disabled={!inputValue.trim() || isSending}
                          aria-label={t('chat.sendAria')}
                          className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer inline-flex items-center justify-center shrink-0 transition-colors"
                        >
                          {isSending ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <ArrowUp size={17} strokeWidth={2.2} />
                          )}
                        </button>
                      </div>
                    </form>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* In-Place Source Citation Preview Modal */}
      <CitationPreviewModal
        citation={previewCitation}
        onClose={() => setPreviewCitation(null)}
      />

      {/* Confirm Delete Session Modal */}
      <ConfirmModal
        isOpen={Boolean(pendingDeleteSession)}
        title={t('chat.deleteSessionTitle')}
        description={
          pendingDeleteSession
            ? t('chat.deleteSessionDesc', { title: pendingDeleteSession.title })
            : ''
        }
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        variant="danger"
        isLoading={isDeletingSession}
        onConfirm={() => void handleConfirmDeleteSession()}
        onCancel={() => !isDeletingSession && setPendingDeleteSession(null)}
      />
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={null}>
      <ChatPageContent />
    </Suspense>
  );
}
