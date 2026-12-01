'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Bot,
  MessageSquare,
  Send,
  UploadCloud,
  Sparkles,
  BookOpen,
  Filter,
  FileText
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { EmptyState } from '@/components/common/EmptyState';
import type { Subject, Document, ChatMessage } from '@/types';
import { aiApi, documentsApi, subjectsApi } from '@/lib/api';

export default function ChatPage() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('all');
  const [selectedDocId, setSelectedDocId] = useState('all');
  const [inputValue, setInputValue] = useState('');

  // Real subjects, documents, and chat messages from Backend
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    subjectsApi.getAll().then(setSubjects).catch(() => {});
    documentsApi.getAll().then(setDocuments).catch(() => {});
  }, []);

  useEffect(() => {
    aiApi
      .listChatMessages({
        documentId: selectedDocId !== 'all' ? selectedDocId : undefined,
        subjectId: selectedSubjectId !== 'all' ? selectedSubjectId : undefined,
      })
      .then(setMessages)
      .catch(() => setMessages([]));
  }, [selectedDocId, selectedSubjectId]);

  const filteredDocuments = useMemo(() => {
    if (selectedSubjectId === 'all') return documents;
    return documents.filter((d) => String(d.subjectId) === String(selectedSubjectId));
  }, [documents, selectedSubjectId]);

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

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = inputValue.trim();
    if (!query || isLoading) return;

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
      setIsLoading(true);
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
      setIsLoading(false);
    }
  };

  return (
    <div className="dms-app-layout">
      {/* Sidebar */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        subjects={subjects}
      />

      {/* Main Workspace */}
      <div className="dms-workspace">
        <Header
          pageTitle="Hỏi đáp"
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <div className="dms-content-wrapper">
          <main className="dms-main-view">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
              <div>
                <h1 className="text-xl font-bold text-text-primary flex items-center gap-2">
                  <Bot size={20} className="text-primary" />
                  <span>Hỏi đáp RAG thông minh</span>
                </h1>
                <p className="text-xs text-text-muted mt-0.5">
                  Hỏi đáp trực tiếp với trợ lý AI dựa trên toàn bộ cơ sở tri thức tài liệu bài giảng đã tải lên.
                </p>
              </div>

              {/* Context Selector: Subject & Document */}
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={selectedSubjectId}
                  onChange={(e) => handleSubjectChange(e.target.value)}
                  className="form-input text-xs py-1.5 px-3 bg-canvas border-border-default cursor-pointer font-medium"
                >
                  <option value="all">Tất cả môn học ({subjects.length})</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code ? `[${sub.code}] ` : ''}{sub.title}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  disabled={filteredDocuments.length === 0}
                  className="form-input text-xs py-1.5 px-3 bg-canvas border-border-default cursor-pointer font-medium disabled:opacity-50"
                >
                  <option value="all">
                    {filteredDocuments.length === 0
                      ? 'Chưa có tài liệu trong môn này'
                      : `Tất cả tài liệu (${filteredDocuments.length})`}
                  </option>
                  {filteredDocuments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Skeleton Loading State */}
            {isLoading && (
              <div className="flex-1 p-6 space-y-4 animate-pulse">
                <div className="h-10 bg-border-subtle rounded-xl w-3/4"></div>
                <div className="h-14 bg-border-subtle rounded-xl w-1/2 ml-auto"></div>
                <div className="h-20 bg-border-subtle rounded-xl w-2/3"></div>
              </div>
            )}

            {/* Empty State when no document context exists */}
            {!isLoading && !hasContext && (
              <EmptyState
                icon={Bot}
                title="Chưa có tài liệu làm căn cứ hỏi đáp"
                description="AI cần ít nhất một tài liệu bài giảng (PDF, Word, PPTX) được tải lên và vector hóa để đối chiếu nội dung và trích xuất câu trả lời chính xác."
                actionLabel="Tải lên tài liệu đầu tiên"
                actionIcon={UploadCloud}
                onAction={() => (window.location.href = '/')}
              />
            )}

            {/* Chat Workspace (when document context exists) */}
            {!isLoading && hasContext && (
              <div className="flex-1 flex flex-col bg-surface border border-border-default rounded-2xl overflow-hidden shadow-xs h-[calc(100vh-220px)]">
                {/* Messages Body */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 text-text-muted">
                      <div className="w-12 h-12 rounded-2xl bg-primary-subtle text-primary flex items-center justify-center mb-3">
                        <MessageSquare size={24} />
                      </div>
                      <h4 className="font-semibold text-sm text-text-primary mb-1">
                        Bắt đầu phiên hỏi đáp tài liệu
                      </h4>
                      <p className="text-xs text-text-muted max-w-sm">
                        Nhập câu hỏi vào ô bên dưới, AI sẽ đối chiếu trực tiếp các trang tài liệu để giải đáp thắc mắc.
                      </p>
                    </div>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex gap-2.5 items-start ${
                          m.sender === 'user' ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        {m.sender === 'assistant' && (
                          <div className="w-7 h-7 rounded-lg bg-primary-subtle text-primary flex items-center justify-center shrink-0 mt-0.5">
                            <Bot size={15} />
                          </div>
                        )}
                        <div
                          className={`max-w-[80%] rounded-2xl p-3.5 text-xs md:text-sm leading-relaxed ${
                            m.sender === 'user'
                              ? 'bg-primary text-white rounded-tr-xs'
                              : 'bg-canvas border border-border-default text-text-primary rounded-tl-xs'
                          }`}
                        >
                          {m.content}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Input Form */}
                <form onSubmit={handleSendMessage} className="p-3 border-t border-border-default bg-surface shrink-0">
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      placeholder="Hỏi bất kỳ điều gì về môn học hoặc tài liệu đã chọn..."
                      className="w-full text-xs md:text-sm pl-4 pr-12 py-2.5 rounded-xl border border-border-default bg-canvas focus:bg-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-500/20 transition-all"
                    />
                    <button
                      type="submit"
                      disabled={!inputValue.trim()}
                      className="absolute right-1.5 p-1.5 rounded-lg bg-primary text-white hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-xs"
                    >
                      <Send size={15} />
                    </button>
                  </div>
                </form>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
