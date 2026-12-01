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
  FileText,
  Share2,
  Check,
  Columns2,
  Maximize2,
} from 'lucide-react';
import type {
  Document,
  DocumentFileType,
  Summary,
  ChatMessage,
  QuizQuestion,
  Flashcard,
  QuizDifficulty,
} from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { aiApi, documentsApi } from '@/lib/api';
import { DocumentViewer } from '@/components/document-workspace/DocumentViewer';
import { SummaryTab } from '@/components/document-workspace/SummaryTab';
import { ChatRagTab } from '@/components/document-workspace/ChatRagTab';
import { QuizTab } from '@/components/document-workspace/QuizTab';
import { FlashcardTab } from '@/components/document-workspace/FlashcardTab';
import { DocumentViewerSkeleton } from '@/components/document-workspace/WorkspaceSkeletons';

type ActiveTab = 'summary' | 'chat' | 'quiz' | 'flashcards';
type MobileViewMode = 'viewer' | 'ai';
type DesktopLayoutMode = 'split' | 'viewer' | 'ai';

const FILE_BADGE_CLASSES: Record<DocumentFileType, string> = {
  pdf: 'badge-pdf',
  docx: 'badge-doc',
  pptx: 'badge-ppt',
  txt: 'badge-code',
  md: 'badge-code',
  image: 'badge-img',
};

export default function DocumentWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: documentId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: isAuthLoading } = useAuth();
  const { showToast } = useToast();

  const initialTabParam = searchParams.get('tab') as ActiveTab | null;
  const validTabs: ActiveTab[] = ['summary', 'chat', 'quiz', 'flashcards'];
  const [activeTab, setActiveTab] = useState<ActiveTab>(
    initialTabParam && validTabs.includes(initialTabParam) ? initialTabParam : 'summary'
  );
  const [mobileView, setMobileView] = useState<MobileViewMode>('viewer');
  const [desktopLayout, setDesktopLayout] = useState<DesktopLayoutMode>('split');
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  // ESC exits Zen Focus Mode back to split view
  useEffect(() => {
    if (desktopLayout === 'split') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDesktopLayout('split');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [desktopLayout]);

  // Split pane resize state
  const [leftWidthPercent, setLeftWidthPercent] = useState(55);
  const [isResizing, setIsResizing] = useState(false);
  const isResizingRef = useRef(false);
  const latestPercentRef = useRef(55);
  const rafIdRef = useRef<number | null>(null);
  const splitContainerRef = useRef<HTMLDivElement>(null);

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
  const [isOcrLoading, setIsOcrLoading] = useState(false);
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

  // Poll document detail while background Auto-OCR is extracting scanned PDF
  const docId = document?.id;
  const docAiStatus = document?.aiStatus;
  useEffect(() => {
    if (!user || !docId || docAiStatus !== 'extracting') return;
    let active = true;

    const interval = window.setInterval(async () => {
      try {
        const updated = await documentsApi.getById(docId);
        if (!active) return;
        setDocument(updated);
        setExtractedText(updated.extractedText ?? null);
        if (updated.aiStatus !== 'extracting') {
          showToast('Đã quét OCR xong nội dung tài liệu!', 'success');
        }
      } catch {
        // ignore transient polling error
      }
    }, 3000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [user, docId, docAiStatus, showToast]);

  const handleRunOcr = async () => {
    if (!document || isOcrLoading) return;
    setAiError(null);
    setIsOcrLoading(true);
    try {
      const updated = await documentsApi.runOcr(document.id);
      setDocument(updated);
      setExtractedText(updated.extractedText ?? null);
      const count = updated.metadata?.wordCount ?? 0;
      showToast(`Quét OCR hoàn tất! Đã đọc được ${count.toLocaleString('vi-VN')} từ.`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể quét OCR tài liệu.';
      setAiError(msg);
      showToast(msg, 'error');
    } finally {
      setIsOcrLoading(false);
    }
  };

  // Split pane dragging handlers (60fps direct CSS var update + iframe drag shield)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    isResizingRef.current = true;
    latestPercentRef.current = leftWidthPercent;
    setIsResizing(true);
    window.document.body.style.cursor = 'col-resize';
    window.document.body.style.userSelect = 'none';
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!isResizingRef.current) return;
      const container = splitContainerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const rawPercent = ((e.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.min(75, Math.max(25, rawPercent));
      latestPercentRef.current = clamped;

      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        if (splitContainerRef.current) {
          splitContainerRef.current.style.setProperty(
            '--left-pane',
            `${latestPercentRef.current}%`
          );
        }
      });
    };

    const handlePointerUp = () => {
      if (!isResizingRef.current) return;
      isResizingRef.current = false;
      setIsResizing(false);
      window.document.body.style.cursor = '';
      window.document.body.style.userSelect = '';
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      setLeftWidthPercent(latestPercentRef.current);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const handleDividerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setLeftWidthPercent((prev) => Math.max(30, prev - 5));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setLeftWidthPercent((prev) => Math.min(72, prev + 5));
    }
  };

  const handleShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedShareLink(true);
      showToast('Đã sao chép liên kết tài liệu', 'success');
      window.setTimeout(() => setCopiedShareLink(false), 2000);
    } catch {
      showToast('Không thể sao chép liên kết trên trình duyệt này.', 'error');
    }
  };

  const handleJumpToPage = (page: number) => {
    setTargetPage(page);
    setMobileView('viewer');
    if (desktopLayout === 'ai') {
      setDesktopLayout('split');
    }
  };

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
    setMobileView('ai');
    handleSendChatMessage(`Giải thích chi tiết đoạn trích sau trong tài liệu: "${selectedText}"`);
  };

  const handleCreateFlashcardFromSelection = async (selectedText: string) => {
    if (!document) return;
    setActiveTab('flashcards');
    setMobileView('ai');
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

          <div className="min-w-0 flex items-center gap-2.5">
            {document && (
              <span
                className={`file-badge ${FILE_BADGE_CLASSES[document.fileType] || 'badge-pdf'} uppercase shrink-0`}
              >
                {document.fileType}
              </span>
            )}
            <div className="min-w-0">
              <h1 className="font-semibold text-sm text-text-primary truncate">
                {document ? document.title : 'Đang tải tài liệu...'}
              </h1>
              {document && (
                <div className="text-[11px] text-text-muted">
                  {(document.fileSize / (1024 * 1024)).toFixed(2)} MB
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile View Switcher (< 768px) */}
        <div className="flex md:hidden items-center border border-border-default rounded-lg bg-canvas p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileView('viewer')}
            className={`py-1 px-2.5 rounded-md text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1 ${
              mobileView === 'viewer'
                ? 'bg-surface text-primary shadow-xs'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <FileText size={13} />
            <span>Tài liệu</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView('ai')}
            className={`py-1 px-2.5 rounded-md text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1 ${
              mobileView === 'ai'
                ? 'bg-surface text-cta shadow-xs'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <Sparkles size={13} />
            <span>Trợ lý AI</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Desktop Layout Mode Switcher (Split | Focus Viewer | Focus AI) */}
          <div className="hidden md:flex items-center border border-border-default rounded-lg bg-canvas p-0.5">
            <button
              type="button"
              onClick={() => setDesktopLayout('viewer')}
              className={`py-1 px-2.5 rounded-md text-xs font-medium cursor-pointer transition-colors inline-flex items-center gap-1 ${
                desktopLayout === 'viewer'
                  ? 'bg-surface text-primary shadow-xs font-semibold'
                  : 'text-text-muted hover:text-text-primary'
              }`}
              title="Chỉ đọc tài liệu toàn màn hình"
            >
              <FileText size={13} />
              <span className="hidden lg:inline">Chỉ đọc</span>
            </button>
            <button
              type="button"
              onClick={() => setDesktopLayout('split')}
              className={`py-1 px-2.5 rounded-md text-xs font-medium cursor-pointer transition-colors inline-flex items-center gap-1 ${
                desktopLayout === 'split'
                  ? 'bg-surface text-primary shadow-xs font-semibold'
                  : 'text-text-muted hover:text-text-primary'
              }`}
              title="Chia đôi màn hình Tài liệu & AI"
            >
              <Columns2 size={13} />
              <span className="hidden lg:inline">Chia đôi</span>
            </button>
            <button
              type="button"
              onClick={() => setDesktopLayout('ai')}
              className={`py-1 px-2.5 rounded-md text-xs font-medium cursor-pointer transition-colors inline-flex items-center gap-1 ${
                desktopLayout === 'ai'
                  ? 'bg-surface text-cta shadow-xs font-semibold'
                  : 'text-text-muted hover:text-text-primary'
              }`}
              title="Tập trung học AI toàn màn hình (Esc để thoát)"
            >
              <Maximize2 size={13} />
              <span className="hidden lg:inline">Tập trung AI</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleShareLink()}
            className="btn btn-secondary py-1.5 px-3 text-xs hidden sm:inline-flex items-center gap-1.5 cursor-pointer"
            title="Sao chép liên kết tài liệu"
          >
            {copiedShareLink ? (
              <>
                <Check size={14} className="text-emerald-600" />
                <span>Đã sao chép</span>
              </>
            ) : (
              <>
                <Share2 size={14} />
                <span>Chia sẻ</span>
              </>
            )}
          </button>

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
      <div
        ref={splitContainerRef}
        style={{ '--left-pane': `${leftWidthPercent}%` } as React.CSSProperties}
        className="flex-1 flex overflow-hidden relative"
      >
        {/* Transparent drag shield so PDF iframe never swallows mouse events while dragging */}
        {isResizing && (
          <div className="fixed inset-0 z-50 cursor-col-resize select-none" />
        )}

        {/* LEFT PANE: Document Viewer */}
        <div
          className={`h-full w-full overflow-hidden shrink-0 ${
            isResizing ? 'pointer-events-none' : ''
          } ${
            desktopLayout === 'viewer'
              ? 'md:w-full'
              : desktopLayout === 'ai'
                ? 'md:hidden'
                : 'md:w-[var(--left-pane)] md:block'
          } ${mobileView === 'viewer' ? 'block' : 'hidden'}`}
        >
          {isDocLoading || !document ? (
            <DocumentViewerSkeleton />
          ) : (
            <DocumentViewer
              document={document}
              extractedText={extractedText}
              targetPage={targetPage}
              isOcrLoading={isOcrLoading}
              onRunOcr={() => void handleRunOcr()}
              onAskAIFromSelection={handleAskAIFromSelection}
              onCreateFlashcardFromSelection={handleCreateFlashcardFromSelection}
            />
          )}
        </div>

        {/* Resizer Handle */}
        {desktopLayout === 'split' && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Điều chỉnh tỷ lệ chia màn hình"
            aria-valuemin={30}
            aria-valuemax={72}
            aria-valuenow={Math.round(leftWidthPercent)}
            tabIndex={0}
            onPointerDown={handlePointerDown}
            onKeyDown={handleDividerKeyDown}
            onDoubleClick={() => setLeftWidthPercent(50)}
            className="hidden md:flex w-1.5 bg-border-default hover:bg-primary/60 cursor-col-resize items-center justify-center transition-colors shrink-0 focus:outline-none focus:bg-primary"
            title="Kéo để chỉnh tỷ lệ (nhấp đúp để chia đều 50/50)"
          >
            <GripVertical size={12} className="text-text-muted" />
          </div>
        )}

        {/* RIGHT PANE: AI Workspace Tabs */}
        <div
          className={`flex-1 h-full flex-col bg-surface overflow-hidden min-w-0 ${
            desktopLayout === 'viewer' ? 'md:hidden' : 'md:flex'
          } ${mobileView === 'ai' ? 'flex' : 'hidden'}`}
        >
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
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-canvas text-text-muted">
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
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-canvas text-text-muted">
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
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-canvas text-text-muted">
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
                onJumpToPage={handleJumpToPage}
              />
            )}

            {activeTab === 'chat' && (
              <ChatRagTab
                messages={messages}
                isLoading={isChatLoading}
                onSendMessage={handleSendChatMessage}
                onJumpToPage={handleJumpToPage}
              />
            )}

            {activeTab === 'quiz' && (
              <QuizTab
                questions={quizQuestions}
                isLoading={isQuizLoading}
                onGenerateQuiz={handleGenerateQuiz}
                onJumpToPage={handleJumpToPage}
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
