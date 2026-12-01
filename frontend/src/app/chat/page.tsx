'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Bot,
  MessageSquare,
  Send,
  UploadCloud,
  Sparkles,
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
import type { Subject, Document, ChatMessage, Citation } from '@/types';
import { aiApi, documentsApi, subjectsApi } from '@/lib/api';

const SUGGESTED_PROMPTS = [
  'Tóm tắt những khái niệm và thuật toán quan trọng nhất trong tài liệu này',
  'So sánh ưu nhược điểm và độ phức tạp của các thuật toán chính',
  'Liệt kê các công thức, định lý cần nhớ để ôn thi',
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

export default function ChatPage() {
  const { showToast } = useToast();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('all');
  const [selectedDocId, setSelectedDocId] = useState('all');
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
        err instanceof Error ? err.message : 'Không thể kết nối tới trợ lý AI.';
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
      showToast('Đã sao chép câu trả lời', 'success');
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      showToast('Không thể sao chép nội dung', 'error');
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
      showToast('Đã xóa lịch sử hỏi đáp', 'success');
    } catch {
      showToast('Không thể xóa lịch sử hỏi đáp', 'error');
    }
  };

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
          pageTitle="Hỏi đáp"
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        <div className="dms-content-wrapper">
          <main className="dms-main-view flex flex-col gap-4">
            {/* Page Header & Compact Context Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-text-primary flex items-center gap-2">
                  <Bot size={20} className="text-primary shrink-0" />
                  <span>Hỏi đáp RAG thông minh</span>
                </h1>
                <p className="text-xs text-text-muted mt-0.5">
                  Đặt câu hỏi trực tiếp — AI sẽ đối chiếu tài liệu bài giảng, trích dẫn số trang và giải thích rõ ràng.
                </p>
              </div>

              {/* Compact Side-by-side Context Filters */}
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <div className="relative flex items-center">
                  <BookOpen
                    size={13}
                    className="absolute left-2.5 text-text-muted pointer-events-none"
                  />
                  <select
                    value={selectedSubjectId}
                    onChange={(e) => handleSubjectChange(e.target.value)}
                    aria-label="Chọn môn học"
                    className="h-9 pl-7 pr-7 rounded-xl text-xs font-medium bg-surface text-text-primary border border-border-default hover:border-primary/50 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-500/20 cursor-pointer transition-colors max-w-[200px] truncate"
                  >
                    <option value="all">Tất cả môn học ({subjects.length})</option>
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
                    className="absolute left-2.5 text-text-muted pointer-events-none"
                  />
                  <select
                    value={selectedDocId}
                    onChange={(e) => setSelectedDocId(e.target.value)}
                    disabled={filteredDocuments.length === 0}
                    aria-label="Chọn tài liệu"
                    className="h-9 pl-7 pr-7 rounded-xl text-xs font-medium bg-surface text-text-primary border border-border-default hover:border-primary/50 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-500/20 cursor-pointer disabled:opacity-50 transition-colors max-w-[230px] truncate"
                  >
                    <option value="all">
                      {filteredDocuments.length === 0
                        ? 'Chưa có tài liệu'
                        : `Tất cả tài liệu (${filteredDocuments.length})`}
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
                    title="Xóa lịch sử hỏi đáp"
                    className="h-9 px-3 rounded-xl text-xs font-medium text-text-secondary hover:text-error bg-surface hover:bg-error/10 border border-border-default hover:border-error/30 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Trash2 size={13} />
                    <span className="hidden sm:inline">Xóa lịch sử</span>
                  </button>
                )}
              </div>
            </div>

            {/* Empty State when no document exists */}
            {!hasContext && !isLoadingHistory && (
              <EmptyState
                icon={Bot}
                title="Chưa có tài liệu làm căn cứ hỏi đáp"
                description="AI cần ít nhất một tài liệu bài giảng (PDF, Word, PPTX) được tải lên để đối chiếu nội dung và trích xuất câu trả lời chính xác."
                actionLabel="Tải lên tài liệu đầu tiên"
                actionIcon={UploadCloud}
                onAction={() => (window.location.href = '/')}
              />
            )}

            {/* Chat Workspace */}
            {(hasContext || isLoadingHistory) && (
              <div className="flex-1 flex flex-col bg-surface border border-border-default rounded-2xl overflow-hidden shadow-xs h-[calc(100vh-205px)] min-h-[460px]">
                {/* Messages Body */}
                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
                  <div className="w-full space-y-5">
                    {isLoadingHistory ? (
                      <div className="space-y-4 animate-pulse py-4">
                        <div className="h-12 bg-border-subtle rounded-2xl w-1/3 ml-auto" />
                        <div className="h-28 bg-border-subtle rounded-2xl w-4/5" />
                        <div className="h-10 bg-border-subtle rounded-2xl w-1/4 ml-auto" />
                      </div>
                    ) : visibleMessages.length === 0 ? (
                      <div className="py-12 flex flex-col items-center justify-center text-center px-4">
                        <div className="w-12 h-12 rounded-2xl bg-primary-subtle text-primary flex items-center justify-center mb-3.5">
                          <MessageSquare size={22} />
                        </div>
                        <h4 className="font-semibold text-base text-text-primary mb-1">
                          {searchQuery
                            ? 'Không tìm thấy tin nhắn phù hợp'
                            : 'Bắt đầu phiên hỏi đáp tài liệu'}
                        </h4>
                        <p className="text-xs sm:text-sm text-text-muted max-w-md mb-6">
                          {searchQuery
                            ? 'Thử tìm với từ khóa khác hoặc xóa bộ lọc tìm kiếm.'
                            : 'Chọn môn học hoặc tài liệu ở góc trên rồi đặt câu hỏi. AI sẽ trích dẫn chính xác số trang liên quan.'}
                        </p>

                        {!searchQuery && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full max-w-2xl">
                            {SUGGESTED_PROMPTS.map((prompt) => (
                              <button
                                key={prompt}
                                type="button"
                                onClick={() => sendQuery(prompt)}
                                disabled={isSending}
                                className="text-left p-3 rounded-xl bg-canvas hover:bg-primary-subtle/50 border border-border-default hover:border-primary/40 transition-all cursor-pointer group"
                              >
                                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary mb-1">
                                  <Sparkles size={12} />
                                  <span>Gợi ý</span>
                                </div>
                                <p className="text-xs text-text-secondary group-hover:text-text-primary leading-relaxed line-clamp-3">
                                  {prompt}
                                </p>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      visibleMessages.map((m) => {
                        const isUser = m.sender === 'user';
                        const uniqueCitations = !isUser
                          ? deduplicateCitations(m.citations)
                          : [];

                        return (
                          <div
                            key={m.id}
                            className={`flex gap-3 items-start ${
                              isUser ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            {!isUser && (
                              <div className="w-8 h-8 rounded-xl bg-primary-subtle text-primary border border-primary/15 flex items-center justify-center shrink-0 mt-0.5">
                                <Bot size={16} />
                              </div>
                            )}

                            <div
                              className={`group flex flex-col gap-1.5 ${
                                isUser
                                  ? 'max-w-[78%] items-end'
                                  : 'max-w-[90%] sm:max-w-[85%] items-start'
                              }`}
                            >
                              <div
                                className={`rounded-2xl px-4 py-3.5 shadow-2xs ${
                                  isUser
                                    ? 'bg-primary text-white rounded-tr-sm'
                                    : 'bg-canvas border border-border-default text-text-primary rounded-tl-sm'
                                }`}
                              >
                                <RichText
                                  content={m.content}
                                  invert={isUser}
                                  className="text-[13.5px] sm:text-sm leading-6"
                                />

                                {/* Citations Bar */}
                                {uniqueCitations.length > 0 && (
                                  <div className="mt-3 pt-2.5 border-t border-border-subtle flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] font-medium text-text-muted mr-1">
                                      Nguồn tham khảo:
                                    </span>
                                    {uniqueCitations.map((cite) => (
                                      <Link
                                        key={`${cite.documentId}-${cite.pageNumber ?? 0}`}
                                        href={`/documents/${cite.documentId}?tab=chat`}
                                        title={cite.documentTitle}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-surface hover:bg-primary-subtle text-primary border border-border-default hover:border-primary/40 transition-colors max-w-[220px]"
                                      >
                                        <FileText size={11} className="shrink-0" />
                                        <span className="truncate">
                                          {cite.documentTitle}
                                        </span>
                                        {cite.pageNumber ? (
                                          <span className="shrink-0 font-semibold">
                                            · Tr.{cite.pageNumber}
                                          </span>
                                        ) : null}
                                        <ExternalLink size={10} className="shrink-0 opacity-70" />
                                      </Link>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Assistant Action Row */}
                              {!isUser && (
                                <div className="flex items-center gap-2 px-1 opacity-70 group-hover:opacity-100 transition-opacity">
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(m.id, m.content)}
                                    className="inline-flex items-center gap-1 text-[11px] text-text-muted hover:text-text-primary cursor-pointer transition-colors"
                                  >
                                    {copiedId === m.id ? (
                                      <>
                                        <Check size={12} className="text-success" />
                                        <span className="text-success">Đã sao chép</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy size={12} />
                                        <span>Sao chép</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}

                    {/* Inline AI Typing Indicator */}
                    {isSending && (
                      <div className="flex gap-3 items-start justify-start">
                        <div className="w-8 h-8 rounded-xl bg-primary-subtle text-primary border border-primary/15 flex items-center justify-center shrink-0 mt-0.5">
                          <Bot size={16} />
                        </div>
                        <div className="rounded-2xl rounded-tl-sm px-4 py-3 bg-canvas border border-border-default text-text-secondary inline-flex items-center gap-2.5 text-xs sm:text-sm">
                          <Loader2 size={15} className="animate-spin text-primary shrink-0" />
                          <span>AI đang đọc &amp; đối chiếu tài liệu...</span>
                        </div>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>
                </div>

                {/* Input Form */}
                <form
                  onSubmit={handleSendMessage}
                  className="px-4 sm:px-6 py-3.5 border-t border-border-default bg-surface shrink-0"
                >
                  <div className="w-full relative flex items-center">
                    <input
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      disabled={isSending}
                      placeholder="Hỏi bất kỳ điều gì về môn học hoặc tài liệu đã chọn..."
                      className="w-full text-sm pl-4 pr-12 py-3 rounded-xl border border-border-default bg-canvas focus:bg-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-500/20 disabled:opacity-60 transition-all"
                    />
                    <button
                      type="submit"
                      disabled={!inputValue.trim() || isSending}
                      aria-label="Gửi câu hỏi"
                      className="absolute right-2 p-2 rounded-lg bg-primary text-white hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-xs"
                    >
                      {isSending ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Send size={15} />
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </main>
        </div>
      </div>

      <ConfirmModal
        isOpen={isClearModalOpen}
        title="Xóa lịch sử hỏi đáp?"
        description="Toàn bộ tin nhắn trong phạm vi tài liệu đang chọn sẽ bị xóa vĩnh viễn và không thể hoàn tác."
        confirmLabel="Xóa lịch sử"
        variant="danger"
        onConfirm={handleClearHistory}
        onCancel={() => setIsClearModalOpen(false)}
      />
    </div>
  );
}
