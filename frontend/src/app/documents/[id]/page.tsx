'use client';

import React, { useState, useEffect, useRef, use } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Sparkles,
  MessageSquare,
  HelpCircle,
  Layers,
  Download,
  AlertCircle,
  X,
  GripVertical,
} from 'lucide-react';
import type {
  Document,
  Summary,
  ChatMessage,
  QuizQuestion,
  Flashcard,
  QuizDifficulty,
} from '@/types';
import { useAuth } from '@/context/AuthContext';
import { aiApi, documentsApi } from '@/lib/api';
import { DocumentViewer } from '@/components/document-workspace/DocumentViewer';
import { SummaryTab } from '@/components/document-workspace/SummaryTab';
import { ChatRagTab } from '@/components/document-workspace/ChatRagTab';
import { QuizTab } from '@/components/document-workspace/QuizTab';
import { FlashcardTab } from '@/components/document-workspace/FlashcardTab';
import { DocumentViewerSkeleton } from '@/components/document-workspace/WorkspaceSkeletons';

type ActiveTab = 'summary' | 'chat' | 'quiz' | 'flashcards';

export default function DocumentWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: documentId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: isAuthLoading } = useAuth();

  const initialTabParam = searchParams.get('tab') as ActiveTab | null;
  const validTabs: ActiveTab[] = ['summary', 'chat', 'quiz', 'flashcards'];
  const [activeTab, setActiveTab] = useState<ActiveTab>(
    initialTabParam && validTabs.includes(initialTabParam) ? initialTabParam : 'summary'
  );

  // Split pane resize state
  const [leftWidthPercent, setLeftWidthPercent] = useState(55);
  const isResizingRef = useRef(false);

  // Real Backend States (ZERO mock data)
  const [document, setDocument] = useState<Document | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [isDocLoading, setIsDocLoading] = useState(true);
  const [docError, setDocError] = useState<string | null>(null);

  const [summary, setSummary] = useState<Summary | null>(null);
  const [isSummaryLoading, setIsSummaryLoading] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isChatLoading, setIsChatLoading] = useState(false);

  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [isQuizLoading, setIsQuizLoading] = useState(false);

  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [isFlashcardLoading, setIsFlashcardLoading] = useState(false);

  const [aiError, setAiError] = useState<string | null>(null);
  const [targetPage, setTargetPage] = useState<number | undefined>(undefined);

  // Redirect unauthenticated users
  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace('/login');
    }
  }, [isAuthLoading, user, router]);

  // Load real document + existing AI artifacts from PostgreSQL
  useEffect(() => {
    if (!user || !documentId) return;
    let isMounted = true;

    const loadAll = async () => {
      try {
        setIsDocLoading(true);
        setDocError(null);

        const docDetail = await documentsApi.getById(documentId);
        if (!isMounted) return;
        setDocument(docDetail);
        setExtractedText(docDetail.extractedText ?? null);

        const [sumRes, quizRes, cardRes, chatRes] = await Promise.all([
          aiApi.getDocumentSummary(documentId).catch(() => null),
          aiApi.listQuizzes({ documentId }).catch(() => []),
          aiApi.listFlashcards(documentId).catch(() => []),
          aiApi.listChatMessages({ documentId }).catch(() => []),
        ]);

        if (!isMounted) return;
        setSummary(sumRes);
        setQuizQuestions(quizRes);
        setFlashcards(cardRes);
        setMessages(chatRes);
      } catch (err: unknown) {
        if (!isMounted) return;
        setDocError(
          err instanceof Error
            ? err.message
            : 'Không tìm thấy tài liệu hoặc bạn không có quyền truy cập.'
        );
      } finally {
        if (isMounted) setIsDocLoading(false);
      }
    };

    loadAll();
    return () => {
      isMounted = false;
    };
  }, [user, documentId]);

  // Split pane dragging handlers
  const handleMouseDown = () => {
    isResizingRef.current = true;
    window.document.body.style.cursor = 'col-resize';
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizingRef.current) return;
      const newPercent = (e.clientX / window.innerWidth) * 100;
      if (newPercent > 30 && newPercent < 72) {
        setLeftWidthPercent(newPercent);
      }
    };
    const handleMouseUp = () => {
      if (isResizingRef.current) {
        isResizingRef.current = false;
        window.document.body.style.cursor = 'default';
      }
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // 1. Summary generation
  const handleRegenerateSummary = async () => {
    if (!document) return;
    setAiError(null);
    try {
      setIsSummaryLoading(true);
      const generated = await aiApi.generateSummary(document.id);
      setSummary(generated);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Không thể tạo tóm tắt.');
    } finally {
      setIsSummaryLoading(false);
    }
  };

  // 2. RAG Chat send
  const handleSendChatMessage = async (query: string) => {
    if (!document) return;
    setAiError(null);

    const optimisticMsg: ChatMessage = {
      id: `temp_${Date.now()}`,
      conversationId: `doc_${document.id}`,
      sender: 'user',
      content: query,
      status: 'sending',
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      setIsChatLoading(true);
      const { userMessage, assistantMessage } = await aiApi.sendChatMessage({
        query,
        documentId: document.id,
        subjectId: document.subjectId,
      });
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticMsg.id),
        userMessage,
        assistantMessage,
      ]);
    } catch (err: unknown) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticMsg.id));
      setAiError(err instanceof Error ? err.message : 'Không thể gửi câu hỏi tới AI.');
    } finally {
      setIsChatLoading(false);
    }
  };

  // 3. Quiz generation
  const handleGenerateQuiz = async (count: number, difficulty: QuizDifficulty) => {
    if (!document) return;
    setAiError(null);
    try {
      setIsQuizLoading(true);
      const generated = await aiApi.generateQuiz(document.id, count, difficulty);
      setQuizQuestions(generated);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Không thể tạo bộ câu hỏi trắc nghiệm.');
    } finally {
      setIsQuizLoading(false);
    }
  };

  // 4. Flashcard generation & rating
  const handleGenerateFlashcards = async () => {
    if (!document) return;
    setAiError(null);
    try {
      setIsFlashcardLoading(true);
      const generated = await aiApi.generateFlashcards(document.id, 8);
      setFlashcards((prev) => [...generated, ...prev]);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Không thể tạo bộ Flashcard.');
    } finally {
      setIsFlashcardLoading(false);
    }
  };

  const handleRateFlashcard = async (
    cardId: string,
    rating: 'again' | 'good' | 'easy'
  ) => {
    try {
      const updated = await aiApi.rateFlashcard(cardId, rating);
      setFlashcards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch {
      // Non-blocking
    }
  };

  // Text selection quick actions
  const handleAskAIFromSelection = (selectedText: string) => {
    setActiveTab('chat');
    handleSendChatMessage(`Giải thích chi tiết đoạn trích sau trong tài liệu: "${selectedText}"`);
  };

  const handleCreateFlashcardFromSelection = async (selectedText: string) => {
    if (!document) return;
    setActiveTab('flashcards');
    setAiError(null);
    try {
      const created = await aiApi.createManualFlashcard(
        document.id,
        `Ý nghĩa / giải thích đoạn trích: "${selectedText.slice(0, 140)}"`,
        selectedText
      );
      setFlashcards((prev) => [created, ...prev]);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Không thể tạo flashcard.');
    }
  };

  if (isAuthLoading || !user) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-[#0D9488] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isDocLoading && (docError || !document)) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-red-50 text-red-500 flex items-center justify-center">
          <AlertCircle size={22} />
        </div>
        <div>
          <h1 className="text-base font-semibold text-neutral-900">Không thể mở tài liệu</h1>
          <p className="text-xs text-neutral-500 mt-1 max-w-sm">
            {docError || 'Tài liệu không tồn tại hoặc đã bị xóa.'}
          </p>
        </div>
        <Link
          href="/"
          className="h-9 px-4 rounded-md bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Quay về Trang chủ</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-canvas">
      {/* Top Workspace Header */}
      <header className="h-14 px-4 bg-surface border-b border-border-default flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="btn-icon p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-canvas transition-colors shrink-0"
            title="Quay lại thư viện"
          >
            <ArrowLeft size={18} />
          </Link>

          <div className="min-w-0">
            <h1 className="font-semibold text-sm text-text-primary truncate">
              {document ? document.title : 'Đang tải tài liệu...'}
            </h1>
            <div className="flex items-center gap-2 text-[11px] text-text-muted">
              <span className="uppercase font-medium">{document?.fileType}</span>
              {document && (
                <span>• {(document.fileSize / (1024 * 1024)).toFixed(2)} MB</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {document?.fileUrl && (
            <a
              href={document.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              download={document.originalName}
              className="btn btn-secondary py-1.5 px-3 text-xs inline-flex items-center gap-1.5"
            >
              <Download size={14} />
              <span className="hidden sm:inline">Tải tài liệu</span>
            </a>
          )}
        </div>
      </header>

      {/* Split-screen Body */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* LEFT PANE: Document Viewer */}
        <div
          style={{ width: `${leftWidthPercent}%` }}
          className="h-full overflow-hidden shrink-0 hidden md:block"
        >
          {isDocLoading || !document ? (
            <DocumentViewerSkeleton />
          ) : (
            <DocumentViewer
              document={document}
              extractedText={extractedText}
              targetPage={targetPage}
              onAskAIFromSelection={handleAskAIFromSelection}
              onCreateFlashcardFromSelection={handleCreateFlashcardFromSelection}
            />
          )}
        </div>

        {/* Resizer Handle */}
        <div
          onMouseDown={handleMouseDown}
          className="hidden md:flex w-1.5 bg-border-default hover:bg-primary/60 cursor-col-resize items-center justify-center transition-colors shrink-0"
          title="Kéo để thay đổi tỷ lệ"
        >
          <GripVertical size={12} className="text-text-muted" />
        </div>

        {/* RIGHT PANE: AI Workspace Tabs */}
        <div className="flex-1 h-full flex flex-col bg-surface overflow-hidden min-w-0">
          {/* Tab Switcher */}
          <div className="px-3 pt-2 border-b border-border-default flex items-center gap-1 overflow-x-auto shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer shrink-0 ${
                activeTab === 'summary'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-text-secondary hover:text-text-primary'
              }`}
            >
              <Sparkles size={14} />
              <span>Tóm tắt</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer shrink-0 ${
                activeTab === 'chat'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-text-secondary hover:text-text-primary'
              }`}
            >
              <MessageSquare size={14} />
              <span>Hỏi đáp RAG</span>
              {messages.length > 0 && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-canvas text-text-muted">
                  {messages.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('quiz')}
              className={`px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer shrink-0 ${
                activeTab === 'quiz'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-text-secondary hover:text-text-primary'
              }`}
            >
              <HelpCircle size={14} />
              <span>Trắc nghiệm</span>
              {quizQuestions.length > 0 && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-canvas text-text-muted">
                  {quizQuestions.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('flashcards')}
              className={`px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer shrink-0 ${
                activeTab === 'flashcards'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-text-secondary hover:text-text-primary'
              }`}
            >
              <Layers size={14} />
              <span>Flashcard</span>
              {flashcards.length > 0 && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-canvas text-text-muted">
                  {flashcards.length}
                </span>
              )}
            </button>
          </div>

          {/* Inline AI Error Banner (e.g., missing GEMINI_API_KEY) */}
          {aiError && (
            <div className="mx-3 mt-3 p-3 rounded-lg bg-red-50 border border-red-200/80 text-xs text-red-700 flex items-start justify-between gap-2 shrink-0">
              <div className="flex items-start gap-2">
                <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-500" />
                <span className="leading-relaxed">{aiError}</span>
              </div>
              <button
                type="button"
                onClick={() => setAiError(null)}
                className="text-red-400 hover:text-red-600 cursor-pointer shrink-0"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Active Tab Content */}
          <div className="flex-1 overflow-y-auto">
            {activeTab === 'summary' && (
              <SummaryTab
                summary={summary}
                isLoading={isSummaryLoading}
                onRegenerate={handleRegenerateSummary}
                onJumpToPage={(page) => setTargetPage(page)}
              />
            )}

            {activeTab === 'chat' && (
              <ChatRagTab
                messages={messages}
                isLoading={isChatLoading}
                onSendMessage={handleSendChatMessage}
                onJumpToPage={(page) => setTargetPage(page)}
              />
            )}

            {activeTab === 'quiz' && (
              <QuizTab
                questions={quizQuestions}
                isLoading={isQuizLoading}
                onGenerateQuiz={handleGenerateQuiz}
                onJumpToPage={(page) => setTargetPage(page)}
              />
            )}

            {activeTab === 'flashcards' && (
              <FlashcardTab
                flashcards={flashcards}
                isLoading={isFlashcardLoading}
                onGenerateFlashcards={handleGenerateFlashcards}
                onRateCard={handleRateFlashcard}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
