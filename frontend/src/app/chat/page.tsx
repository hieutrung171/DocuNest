'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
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
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { EmptyState } from '@/components/common/EmptyState';
import { RichText } from '@/components/common/RichText';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Subject, Document, ChatMessage, Citation } from '@/types';
import { aiApi, documentsApi, subjectsApi } from '@/lib/api';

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
    const key = `${cite.documentId}:${cite.pageNumber ?? 0}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cite);
    }
  }
  return result;
}

function ChatPageContent() {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const paramDocId = searchParams.get('docId');
  const paramSubjectId = searchParams.get('subjectId');

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState(paramSubjectId || 'all');
  const [selectedDocId, setSelectedDocId] = useState(paramDocId || 'all');
  const [inputValue, setInputValue] = useState('');

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(true);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    subjectsApi.getAll().then(setSubjects).catch(() => {});
    documentsApi.getAll().then(setDocuments).catch(() => {});
  }, []);

  // Sync context dropdowns when navigating with ?docId=...&subjectId=...
  useEffect(() => {
    if (paramSubjectId) {
      setSelectedSubjectId(paramSubjectId);
    }
    if (paramDocId) {
      setSelectedDocId(paramDocId);
    }
  }, [paramDocId, paramSubjectId]);

  // If docId was provided without subjectId, auto-sync subjectId once documents load
  useEffect(() => {
    if (!paramDocId || paramSubjectId || documents.length === 0) return;
    const matched = documents.find((d) => String(d.id) === String(paramDocId));
    if (matched?.subjectId) {
      setSelectedSubjectId(String(matched.subjectId));
    }
  }, [paramDocId, paramSubjectId, documents]);

  useEffect(() => {
    let active = true;
    setIsLoadingHistory(true);
    aiApi
      .listChatMessages({
        documentId: selectedDocId !== 'all' ? selectedDocId : undefined,
        subjectId: selectedSubjectId !== 'all' ? selectedSubjectId : undefined,
      })
      .then((list) => {
        if (active) setMessages(list);
      })
      .catch(() => {
        if (active) setMessages([]);
      })
      .finally(() => {
        if (active) setIsLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [selectedDocId, selectedSubjectId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const filteredDocuments = useMemo(() => {
    if (selectedSubjectId === 'all') return documents;
    return documents.filter((d) => String(d.subjectId) === String(selectedSubjectId));
  }, [documents, selectedSubjectId]);

  const visibleMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => m.content.toLowerCase().includes(q));
  }, [messages, searchQuery]);

  const handleSubjectChange = (nextSubjectId: string) => {
    setSelectedSubjectId(nextSubjectId);
    if (selectedDocId !== 'all' && nextSubjectId !== 'all') {
      const currentDoc = documents.find((d) => String(d.id) === String(selectedDocId));
      if (!currentDoc || String(currentDoc.subjectId) !== String(nextSubjectId)) {
        setSelectedDocId('all');
      }
    }
  };

  const hasContext = documents.length > 0;

  const sendQuery = async (rawQuery: string) => {
    const query = rawQuery.trim();
    if (!query || isSending) return;

    const optimisticMsg: ChatMessage = {
      id: `temp_${Date.now()}`,
      conversationId: 'conv_direct',
      sender: 'user',
      content: query,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setInputValue('');

    try {
      setIsSending(true);
      const { userMessage, assistantMessage } = await aiApi.sendChatMessage({
        query,
        documentId: selectedDocId !== 'all' ? selectedDocId : undefined,
        subjectId: selectedSubjectId !== 'all' ? selectedSubjectId : undefined,
      });
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticMsg.id),
        userMessage,
        assistantMessage,
      ]);
    } catch (err: unknown) {
      const errorText =
        err instanceof Error ? err.message : 'Không thể kết nối tới hệ thống hỏi đáp.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          conversationId: 'conv_direct',
          sender: 'assistant',
          content: `⚠️ ${errorText}`,
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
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

  const handleClearHistory = async () => {
    try {
      await aiApi.clearChatMessages({
        documentId: selectedDocId !== 'all' ? selectedDocId : undefined,
        subjectId: selectedSubjectId !== 'all' ? selectedSubjectId : undefined,
      });
      setMessages([]);
      setIsClearModalOpen(false);
      showToast(t('chat.clearHistorySuccess'), 'success');
    } catch {
      showToast(t('chat.clearHistoryError'), 'error');
    }
  };

  const isSubjectFiltered = selectedSubjectId !== 'all';
  const isDocFiltered = selectedDocId !== 'all';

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

        <div className="dms-content-wrapper">
          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-white dark:bg-zinc-950">
            {/* Slim Context Toolbar */}
            <div className="px-4 sm:px-6 py-3 border-b border-zinc-200/80 dark:border-white/[0.06] bg-white/90 dark:bg-zinc-950/90 backdrop-blur-xs shrink-0">
              <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {t('chat.pageTitle')}
                  </h1>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {t('chat.pageSubtitle')}
                  </p>
                </div>

                {/* Neutral Context Dropdowns + Clear Action */}
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <div className="relative flex items-center">
                    <BookOpen
                      size={13}
                      className="absolute left-2.5 text-zinc-400 pointer-events-none"
                    />
                    <select
                      value={selectedSubjectId}
                      onChange={(e) => handleSubjectChange(e.target.value)}
                      aria-label={t('dashboard.filterAllSubjects')}
                      className={`h-9 pl-7 pr-7 rounded-lg text-xs font-medium border focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer transition-colors max-w-[200px] truncate ${
                        isSubjectFiltered
                          ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border-zinc-300 dark:border-zinc-700'
                          : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <option value="all">{t('chat.allSubjects', { count: subjects.length })}</option>
                      {subjects.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.code ? `[${sub.code}] ` : ''}
                          {sub.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="relative flex items-center">
                    <FileText
                      size={13}
                      className="absolute left-2.5 text-zinc-400 pointer-events-none"
                    />
                    <select
                      value={selectedDocId}
                      onChange={(e) => setSelectedDocId(e.target.value)}
                      disabled={filteredDocuments.length === 0}
                      aria-label={t('nav.allDocuments')}
                      className={`h-9 pl-7 pr-7 rounded-lg text-xs font-medium border focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 cursor-pointer disabled:opacity-50 transition-colors max-w-[230px] truncate ${
                        isDocFiltered
                          ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border-zinc-300 dark:border-zinc-700'
                          : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <option value="all">
                        {filteredDocuments.length === 0
                          ? t('chat.noDocuments')
                          : t('chat.allDocuments', { count: filteredDocuments.length })}
                      </option>
                      {filteredDocuments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {messages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIsClearModalOpen(true)}
                      title={t('chat.clearHistory')}
                      className="h-9 px-2.5 rounded-lg text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 bg-white dark:bg-zinc-900 hover:bg-red-50 dark:hover:bg-red-500/10 border border-zinc-200 dark:border-zinc-800 hover:border-red-200 dark:hover:border-red-500/30 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Trash2 size={13} />
                      <span className="hidden sm:inline">{t('chat.clearHistory')}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Empty Context State */}
            {!hasContext && !isLoadingHistory ? (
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
              /* Seamless Claude / ChatGPT Centered Reading Stream */
              <>
                <div className="flex-1 overflow-y-auto thin-scrollbar px-4 sm:px-6 py-8">
                  <div className="max-w-3xl mx-auto w-full space-y-8">
                    {isLoadingHistory ? (
                      <div className="space-y-6 animate-pulse py-4">
                        <div className="h-10 bg-zinc-100 dark:bg-zinc-800/70 rounded-2xl w-2/5 ml-auto" />
                        <div className="space-y-2.5 w-11/12">
                          <div className="h-4 bg-zinc-100 dark:bg-zinc-800/70 rounded w-3/4" />
                          <div className="h-4 bg-zinc-100 dark:bg-zinc-800/70 rounded w-full" />
                          <div className="h-4 bg-zinc-100 dark:bg-zinc-800/70 rounded w-5/6" />
                        </div>
                      </div>
                    ) : visibleMessages.length === 0 ? (
                      <div className="py-12 sm:py-16 flex flex-col items-center justify-center text-center">
                        <div className="w-11 h-11 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-center mb-4">
                          <img
                            src="/brand/docunest-mark.png"
                            alt=""
                            className="w-6 h-6 object-contain"
                          />
                        </div>
                        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 mb-1.5">
                          {searchQuery ? t('chat.noSearchMatchTitle') : t('chat.startTitle')}
                        </h2>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mb-8 leading-relaxed">
                          {searchQuery ? t('chat.noSearchMatchDesc') : t('chat.startDesc')}
                        </p>

                        {!searchQuery && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
                            {SUGGESTED_PROMPT_KEYS.map((key) => {
                              const prompt = t(key);
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => void sendQuery(prompt)}
                                  disabled={isSending}
                                  className="text-left p-4 rounded-xl bg-zinc-50/70 hover:bg-zinc-100/80 dark:bg-zinc-900/60 dark:hover:bg-zinc-800/80 border border-zinc-200/80 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
                                >
                                  <p className="text-xs sm:text-[13px] text-zinc-700 dark:text-zinc-300 leading-relaxed line-clamp-3">
                                    {prompt}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      visibleMessages.map((m) => {
                        const isUser = m.sender === 'user';
                        const uniqueCitations = !isUser
                          ? deduplicateCitations(m.citations)
                          : [];

                        if (isUser) {
                          return (
                            <div key={m.id} className="flex justify-end">
                              <div className="max-w-[82%] bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100 rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed">
                                <RichText
                                  content={m.content}
                                  className="text-[15px] leading-relaxed"
                                />
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div key={m.id} className="group flex gap-3.5 items-start">
                            {/* Minimalist Neutral Avatar */}
                            <div className="w-7 h-7 rounded-full border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex items-center justify-center shrink-0 mt-1">
                              <img
                                src="/brand/docunest-mark.png"
                                alt=""
                                className="w-4 h-4 object-contain"
                              />
                            </div>

                            {/* Unboxed Clean Reading Area */}
                            <div className="flex-1 min-w-0 space-y-3">
                              <RichText content={m.content} variant="chat" />

                              {/* Neutral Reference Chips */}
                              {uniqueCitations.length > 0 && (
                                <div className="pt-2 flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 mr-1">
                                    {t('chat.references')}
                                  </span>
                                  {uniqueCitations.map((cite) => (
                                    <Link
                                      key={`${cite.documentId}-${cite.pageNumber ?? 0}`}
                                      href={`/documents/${cite.documentId}?tab=chat`}
                                      title={cite.documentTitle}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-zinc-100 hover:bg-zinc-200/80 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 border border-zinc-200/80 dark:border-white/10 transition-colors max-w-[240px]"
                                    >
                                      <FileText size={11} className="text-zinc-400 shrink-0" />
                                      <span className="truncate">{cite.documentTitle}</span>
                                      {cite.pageNumber ? (
                                        <span className="shrink-0 font-semibold text-zinc-500 dark:text-zinc-400">
                                          · {t('chat.pageShort', { page: cite.pageNumber })}
                                        </span>
                                      ) : null}
                                      <ExternalLink size={10} className="shrink-0 opacity-60" />
                                    </Link>
                                  ))}
                                </div>
                              )}

                              {/* Subtle Copy Action */}
                              <div className="flex items-center gap-2 pt-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  onClick={() => void handleCopy(m.id, m.content)}
                                  className="inline-flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-md text-xs text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 cursor-pointer transition-colors"
                                >
                                  {copiedId === m.id ? (
                                    <>
                                      <Check size={13} className="text-emerald-600 dark:text-emerald-400" />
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
                        <div className="w-7 h-7 rounded-full border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex items-center justify-center shrink-0">
                          <Loader2 size={14} className="animate-spin text-zinc-500 dark:text-zinc-400" />
                        </div>
                        <span className="text-sm text-zinc-500 dark:text-zinc-400">
                          {t('chat.thinking')}
                        </span>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>
                </div>

                {/* Centered Clean Bottom Chat Input */}
                <div className="px-4 sm:px-6 pb-5 pt-2 shrink-0 bg-white dark:bg-zinc-950">
                  <form
                    onSubmit={handleSendMessage}
                    className="max-w-3xl mx-auto w-full"
                  >
                    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 focus-within:border-zinc-400 dark:focus-within:border-zinc-600 bg-white dark:bg-zinc-900 shadow-xs transition-colors flex items-center pl-4 pr-2 py-2 gap-2">
                      <input
                        type="text"
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        disabled={isSending}
                        placeholder={t('chat.inputPlaceholder')}
                        className="flex-1 bg-transparent text-sm sm:text-[15px] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none disabled:opacity-60 py-1"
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

      <ConfirmModal
        isOpen={isClearModalOpen}
        title={t('chat.clearHistoryTitle')}
        description={t('chat.clearHistoryDesc')}
        confirmLabel={t('chat.clearHistory')}
        variant="danger"
        onConfirm={handleClearHistory}
        onCancel={() => setIsClearModalOpen(false)}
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
