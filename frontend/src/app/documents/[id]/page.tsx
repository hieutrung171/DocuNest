'use client';

import React, { useState, useEffect, useRef, use } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Sparkles,
  MessageSquare,
  HelpCircle,
  Layers,
  FileText,
  Share2,
  Download,
  MoreVertical,
  Check,
  ChevronRight,
  GripVertical
} from 'lucide-react';
import type {
  Document,
  Summary,
  ChatMessage,
  QuizQuestion,
  Flashcard,
  QuizDifficulty
} from '@/types';
import { DocumentViewer } from '@/components/document-workspace/DocumentViewer';
import { SummaryTab } from '@/components/document-workspace/SummaryTab';
import { ChatRagTab } from '@/components/document-workspace/ChatRagTab';
import { QuizTab } from '@/components/document-workspace/QuizTab';
import { FlashcardTab } from '@/components/document-workspace/FlashcardTab';
import { DocumentViewerSkeleton } from '@/components/document-workspace/WorkspaceSkeletons';

// Seed sample data for the document workspace
const SAMPLE_DOCUMENT: Document = {
  id: 'doc_1',
  title: 'Giáo trình Giải thuật Sắp xếp và Tìm kiếm',
  originalName: 'Giai-thuat-sap-xep-va-tim-kiem.pdf',
  fileUrl: '/docs/sorting.pdf',
  fileType: 'pdf',
  fileSize: 4404019,
  subjectId: 'subj_1',
  aiStatus: 'ready',
  processingProgress: 100,
  metadata: {
    pageCount: 42,
    wordCount: 12450,
    language: 'vi',
    tableOfContents: [
      { title: '1. Khái niệm và Bài toán Sắp xếp', page: 1, level: 1 },
      { title: '2. Thuật toán QuickSort (Sắp xếp nhanh)', page: 4, level: 1 },
      { title: '2.1. Phân hoạch Hoare và Lomuto', page: 6, level: 2 },
      { title: '2.2. Phân tích độ phức tạp thời gian O(n log n)', page: 9, level: 2 },
      { title: '3. Thuật toán MergeSort (Trộn)', page: 14, level: 1 },
      { title: '4. Thuật toán Tìm kiếm Nhị phân (Binary Search)', page: 24, level: 1 },
      { title: '5. So sánh hiệu năng thực nghiệm', page: 35, level: 1 },
    ],
  },
  userId: 'user_1',
  createdAt: '2026-11-10T08:30:00Z',
  updatedAt: '2026-11-10T08:35:00Z',
};

const SAMPLE_SUMMARY: Summary = {
  id: 'sum_1',
  documentId: 'doc_1',
  title: 'Tóm tắt: Thuật toán Sắp xếp và Tìm kiếm trong Cấu trúc Dữ liệu',
  shortOverview:
    'Tài liệu trình bày toàn diện về các giải thuật sắp xếp kinh điển gồm Quicksort, Mergesort, Heapsort và thuật toán Tìm kiếm Nhị phân. Trọng tâm nhấn mạnh vào phương pháp thiết kế Chia để trị (Divide and Conquer), kỹ thuật phân hoạch Lomuto/Hoare và phân tích tiệm cận thời gian O(n log n).',
  bulletPoints: [
    'Quicksort đạt hiệu năng trung bình O(n log n) với hằng số ẩn tối ưu, phụ thuộc chủ yếu vào chiến lược chọn phần tử chốt (Pivot).',
    'Phân hoạch Hoare thực hiện ít hơn 3 lần số phép hoán vị so với Lomuto, thích hợp cho hệ thống cần tốc độ cao.',
    'Trường hợp suy biến O(n²) của Quicksort có thể khắc phục hoàn toàn bằng kỹ thuật Randomized Pivot hoặc Median-of-three.',
    'Mergesort đảm bảo thời gian O(n log n) trong mọi trường hợp nhưng đòi hỏi bộ nhớ phụ O(n).',
    'Tìm kiếm nhị phân (Binary Search) có độ phức tạp O(log n), điều kiện tiên quyết là mảng phải được sắp xếp trước.',
  ],
  keyConcepts: [
    {
      term: 'Phân tử chốt (Pivot)',
      definition: 'Giá trị làm ranh giới để phân chia mảng thành hai nửa nhỏ hơn và lớn hơn trong Quicksort.',
      pageReference: 4,
    },
    {
      term: 'Phân hoạch Hoare',
      definition: 'Kỹ thuật hai con trỏ di chuyển từ hai đầu mảng vào tâm để đổi chỗ các cặp phần tử sai thứ tự.',
      pageReference: 6,
    },
    {
      term: 'Độ phức tạp O(n log n)',
      definition: 'Tốc độ tiệm cận tối ưu cho các thuật toán sắp xếp dựa trên so sánh (Comparison Sort).',
      pageReference: 9,
    },
    {
      term: 'Tìm kiếm nhị phân',
      definition: 'Thuật toán chia đôi không gian tìm kiếm sau mỗi bước so sánh với phần tử ở vị trí giữa.',
      pageReference: 24,
    },
  ],
  keywords: ['Quicksort', 'Hoare Partition', 'Divide and Conquer', 'Binary Search', 'Time Complexity'],
  estimatedReadingMinutes: 4,
  generatedByModel: 'gemini-1.5-pro',
  version: 1,
  createdAt: '2026-11-10T08:35:00Z',
  updatedAt: '2026-11-10T08:35:00Z',
};

const SAMPLE_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'msg_1',
    conversationId: 'conv_1',
    sender: 'assistant',
    content:
      'Xin chào! Tôi là Trợ lý học tập AI DocuNest. Tôi đã đọc xong toàn bộ 42 trang tài liệu này. Bạn có thể hỏi tôi bất kỳ nội dung nào hoặc chọn câu hỏi gợi ý bên dưới.',
    createdAt: '2026-11-10T08:36:00Z',
  },
  {
    id: 'msg_2',
    conversationId: 'conv_1',
    sender: 'user',
    content: 'Khi nào Quicksort bị rơi vào trường hợp xấu nhất O(n²)?',
    createdAt: '2026-11-10T08:37:00Z',
  },
  {
    id: 'msg_3',
    conversationId: 'conv_1',
    sender: 'assistant',
    content:
      'Quicksort rơi vào trường hợp xấu nhất O(n²) khi phần tử chốt (Pivot) được chọn luôn là phần tử nhỏ nhất hoặc lớn nhất của mảng trong mọi lần phân hoạch đệ quy. Điều này thường xảy ra khi:\n\n1. Mảng đầu vào đã được sắp xếp sẵn (tăng dần hoặc giảm dần).\n2. Tất cả các phần tử trong mảng đều bằng nhau.\n3. Chiến lược chọn chốt chọn cố định phần tử đầu tiên hoặc cuối cùng của mảng.\n\nĐể khắc phục, tài liệu khuyến nghị sử dụng kỹ thuật chọn chốt ngẫu nhiên (Randomized Quicksort) hoặc chọn trung vị của 3 phần tử (Median of three).',
    citations: [
      {
        id: 'cite_1',
        documentId: 'doc_1',
        documentTitle: 'Giáo trình Giải thuật Sắp xếp',
        pageNumber: 9,
        snippet: 'Trường hợp xấu nhất xảy ra khi chốt rơi vào giá trị cực trị liên tiếp, chiều sâu đệ quy đạt O(n).',
        similarityScore: 0.94,
      },
      {
        id: 'cite_2',
        documentId: 'doc_1',
        documentTitle: 'Giáo trình Giải thuật Sắp xếp',
        pageNumber: 12,
        snippet: 'Kỹ thuật chọn Pivot ngẫu nhiên hoặc Median-of-three giúp giảm xác suất suy biến xuống xấp xỉ 0.',
        similarityScore: 0.91,
      },
    ],
    createdAt: '2026-11-10T08:37:05Z',
  },
];

const SAMPLE_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q_1',
    subjectId: 'subj_1',
    documentId: 'doc_1',
    question: 'Độ phức tạp thời gian trung bình (Average Case) của thuật toán Quicksort là bao nhiêu?',
    options: [
      { id: 'opt_a', text: 'O(n)', isCorrect: false },
      { id: 'opt_b', text: 'O(n log n)', isCorrect: true },
      { id: 'opt_c', text: 'O(n²)', isCorrect: false },
      { id: 'opt_d', text: 'O(log n)', isCorrect: false },
    ],
    explanation:
      'Trong trường hợp trung bình, phần tử chốt chia mảng thành các phần tương đối cân bằng, dẫn đến cây đệ quy có độ sâu log(n) và mỗi tầng tốn O(n) phép so sánh, tổng thời gian là O(n log n).',
    difficulty: 'easy',
    referencePage: 9,
    tags: ['Độ phức tạp', 'Quicksort'],
    createdAt: '2026-11-10T08:40:00Z',
  },
  {
    id: 'q_2',
    subjectId: 'subj_1',
    documentId: 'doc_1',
    question: 'So với phân hoạch Lomuto, phân hoạch Hoare có ưu điểm nổi bật nào?',
    options: [
      { id: 'opt_a', text: 'Dễ cài đặt hơn và ít dòng code hơn', isCorrect: false },
      { id: 'opt_b', text: 'Không cần sử dụng đệ quy', isCorrect: false },
      { id: 'opt_c', text: 'Số lần hoán vị (swaps) trung bình ít hơn khoảng 3 lần', isCorrect: true },
      { id: 'opt_d', text: 'Bảo toàn tính ổn định (stable sorting)', isCorrect: false },
    ],
    explanation:
      'Phân hoạch Hoare di chuyển hai con trỏ từ hai đầu vào trong và chỉ hoán vị khi cả hai phần tử đều sai vị trí, giúp giảm khoảng 3 lần số phép gán swap so với Lomuto.',
    difficulty: 'medium',
    referencePage: 6,
    tags: ['Hoare Partition'],
    createdAt: '2026-11-10T08:40:00Z',
  },
  {
    id: 'q_3',
    subjectId: 'subj_1',
    documentId: 'doc_1',
    question: 'Điều kiện tiên quyết để có thể áp dụng thuật toán Tìm kiếm Nhị phân (Binary Search) là gì?',
    options: [
      { id: 'opt_a', text: 'Mảng phải chứa toàn số nguyên dương', isCorrect: false },
      { id: 'opt_b', text: 'Dãy dữ liệu đã được sắp xếp theo thứ tự xác định', isCorrect: true },
      { id: 'opt_c', text: 'Kích thước mảng phải là một lũy thừa của 2', isCorrect: false },
      { id: 'opt_d', text: 'Các phần tử trong mảng không được trùng lặp', isCorrect: false },
    ],
    explanation:
      'Tìm kiếm nhị phân dựa trên nguyên lý loại trừ một nửa không gian tìm kiếm sau mỗi phép so sánh với phần tử trung tâm, do đó mảng bắt buộc phải có thứ tự sắp xếp trước.',
    difficulty: 'easy',
    referencePage: 24,
    tags: ['Binary Search'],
    createdAt: '2026-11-10T08:40:00Z',
  },
];

const SAMPLE_FLASHCARDS: Flashcard[] = [
  {
    id: 'fc_1',
    subjectId: 'subj_1',
    documentId: 'doc_1',
    frontContent: 'Nguyên lý cốt lõi của phương pháp thiết kế thuật toán Chia để trị (Divide and Conquer)?',
    backContent:
      'Chia bài toán lớn thành các bài toán con tương tự nhưng có kích thước nhỏ hơn (Divide), giải quyết đệ quy các bài toán con (Conquer), rồi kết hợp lời giải của các bài toán con thành lời giải bài toán ban đầu (Combine).',
    hint: 'Gồm 3 bước: Chia - Trị - Kết hợp',
    masteryLevel: 'learning',
    easeFactor: 2.5,
    intervalDays: 1,
    repetitions: 1,
    nextReviewDate: '2026-11-21',
    createdAt: '2026-11-10T08:45:00Z',
    updatedAt: '2026-11-10T08:45:00Z',
  },
  {
    id: 'fc_2',
    subjectId: 'subj_1',
    documentId: 'doc_1',
    frontContent: 'Khái niệm "Phần tử chốt" (Pivot) trong thuật toán Quicksort?',
    backContent:
      'Là phần tử được chọn làm mốc so sánh trong mảng. Sau giai đoạn phân hoạch, chốt sẽ nằm đúng vị trí cuối cùng của nó trong mảng đã sắp xếp: bên trái nhỏ hơn chốt, bên phải lớn hơn chốt.',
    hint: 'Ranh giới phân chia hai mảng con',
    masteryLevel: 'mastered',
    easeFactor: 2.6,
    intervalDays: 4,
    repetitions: 3,
    nextReviewDate: '2026-11-25',
    createdAt: '2026-11-10T08:45:00Z',
    updatedAt: '2026-11-10T08:45:00Z',
  },
  {
    id: 'fc_3',
    subjectId: 'subj_1',
    documentId: 'doc_1',
    frontContent: 'Tại sao Mergesort luôn đảm bảo thời gian O(n log n) trong mọi trường hợp?',
    backContent:
      'Bởi vì Mergesort luôn luôn chia đôi mảng đầu vào thành hai nửa bằng nhau tuyệt đối ở mọi tầng đệ quy, không phụ thuộc vào giá trị hay thứ tự ban đầu của các phần tử trong mảng.',
    hint: 'Không bị phụ thuộc vào cách chọn chốt như Quicksort',
    masteryLevel: 'reviewing',
    easeFactor: 2.4,
    intervalDays: 2,
    repetitions: 2,
    nextReviewDate: '2026-11-23',
    createdAt: '2026-11-10T08:45:00Z',
    updatedAt: '2026-11-10T08:45:00Z',
  },
];

type WorkspaceTab = 'summary' | 'chat' | 'quiz' | 'flashcard';
type MobileViewMode = 'viewer' | 'ai';

export default function DocumentWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const unwrappedParams = use(params);
  const documentId = unwrappedParams.id;

  // Data states
  const [doc, setDoc] = useState<Document>(SAMPLE_DOCUMENT);
  const [summary, setSummary] = useState<Summary | null>(SAMPLE_SUMMARY);
  const [messages, setMessages] = useState<ChatMessage[]>(SAMPLE_CHAT_MESSAGES);
  const [quizzes, setQuizzes] = useState<QuizQuestion[]>(SAMPLE_QUIZ_QUESTIONS);
  const [flashcards, setFlashcards] = useState<Flashcard[]>(SAMPLE_FLASHCARDS);

  // Loading states
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [isChatStreaming, setIsChatStreaming] = useState(false);
  const [isLoadingQuiz, setIsLoadingQuiz] = useState(false);
  const [isLoadingFlashcard, setIsLoadingFlashcard] = useState(false);

  // Active UI states
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');
  const [mobileView, setMobileView] = useState<MobileViewMode>('viewer');
  const [targetPage, setTargetPage] = useState<number | undefined>(undefined);

  // Split View Resizable Divider State (Desktop: width percentage of left column)
  const [leftWidthPercent, setLeftWidthPercent] = useState<number>(55); // 55% viewer, 45% assistant
  const [isDraggingDivider, setIsDraggingDivider] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Dragging logic for resizable divider
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingDivider || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const newWidth = ((e.clientX - rect.left) / rect.width) * 100;
      // Clamp between 30% and 75%
      if (newWidth >= 30 && newWidth <= 75) {
        setLeftWidthPercent(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsDraggingDivider(false);
    };

    if (isDraggingDivider) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingDivider]);

  // Jump to specific page on document viewer
  const handleJumpToPage = (page: number) => {
    setTargetPage(page);
    // On mobile, automatically switch view to viewer
    setMobileView('viewer');
  };

  // Chat message sending with simulated RAG response
  const handleSendMessage = (content: string) => {
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      conversationId: 'conv_1',
      sender: 'user',
      content,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsChatStreaming(true);

    setTimeout(() => {
      const assistantMsg: ChatMessage = {
        id: `msg_ai_${Date.now()}`,
        conversationId: 'conv_1',
        sender: 'assistant',
        content: `Dựa trên tài liệu "${doc.title}", đối với câu hỏi "${content}":\n\nNội dung được phân tích chỉ ra rằng các nguyên lý cấu trúc dữ liệu và giải thuật trong chương này nhấn mạnh tính tối ưu về bộ nhớ đệm và việc chọn mốc phân hoạch. Khi áp dụng vào thực tế, hiệu năng phụ thuộc trực tiếp vào kích thước mảng n và tính ngẫu nhiên của dữ liệu.`,
        citations: [
          {
            id: `cite_${Date.now()}`,
            documentId: doc.id,
            documentTitle: doc.title,
            pageNumber: 6,
            snippet: 'Phân tích thực nghiệm trên các bộ dữ liệu lớn với kích thước n > 10,000.',
            similarityScore: 0.93,
          },
        ],
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setIsChatStreaming(false);
    }, 1200);
  };

  // Actions from floating text selection
  const handleAskAIFromSelection = (text: string) => {
    setActiveTab('chat');
    setMobileView('ai');
    handleSendMessage(`Giải thích chi tiết đoạn văn bản này trong tài liệu: "${text}"`);
  };

  const handleCreateFlashcardFromSelection = (text: string) => {
    setActiveTab('flashcard');
    setMobileView('ai');
    const newCard: Flashcard = {
      id: `fc_${Date.now()}`,
      subjectId: doc.subjectId,
      documentId: doc.id,
      frontContent: text,
      backContent: `Giải nghĩa trích xuất từ tài liệu "${doc.title}": Đây là khái niệm cốt lõi cần ghi nhớ khi ôn tập học phần.`,
      masteryLevel: 'new',
      easeFactor: 2.5,
      intervalDays: 1,
      repetitions: 0,
      nextReviewDate: new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setFlashcards((prev) => [newCard, ...prev]);
  };

  // Regenerate Summary
  const handleRegenerateSummary = () => {
    setIsLoadingSummary(true);
    setTimeout(() => {
      setIsLoadingSummary(false);
      setSummary(SAMPLE_SUMMARY);
    }, 1200);
  };

  // Generate Quiz
  const handleGenerateQuiz = (count: number, difficulty: QuizDifficulty) => {
    setIsLoadingQuiz(true);
    setTimeout(() => {
      setIsLoadingQuiz(false);
      setQuizzes(SAMPLE_QUIZ_QUESTIONS);
    }, 1200);
  };

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-canvas text-text-primary font-sans select-none">
      {/* 1. TOP APP WORKSPACE BAR */}
      <header className="h-14 bg-surface border-b border-border-default px-4 flex items-center justify-between shrink-0 z-30">
        {/* Left: Back button & Document Metadata */}
        <div className="flex items-center gap-3 overflow-hidden">
          <Link
            href="/"
            className="p-1.5 rounded-lg border border-border-default hover:bg-canvas text-text-muted hover:text-text-primary transition-colors cursor-pointer"
            title="Quay lại Dashboard"
          >
            <ArrowLeft size={16} />
          </Link>

          <div className="flex items-center gap-2 truncate">
            <span className="file-badge badge-pdf uppercase shrink-0">
              {doc.fileType}
            </span>
            <h1 className="font-bold text-sm text-text-primary truncate" title={doc.title}>
              {doc.title}
            </h1>
          </div>
        </div>

        {/* Center: Mobile View Switcher (Visible only on < 1024px) */}
        <div className="flex lg:hidden items-center border border-border-default rounded-lg bg-canvas p-0.5">
          <button
            type="button"
            onClick={() => setMobileView('viewer')}
            className={`py-1 px-3 rounded-md text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
              mobileView === 'viewer'
                ? 'bg-surface text-primary shadow-xs'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <FileText size={14} />
            <span>Tài liệu</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView('ai')}
            className={`py-1 px-3 rounded-md text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
              mobileView === 'ai'
                ? 'bg-surface text-cta shadow-xs'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <Sparkles size={14} />
            <span>Trợ lý AI</span>
          </button>
        </div>

        {/* Right: Quick Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn btn-secondary py-1.5 px-3 text-xs hidden sm:inline-flex items-center gap-1.5 cursor-pointer"
            title="Chia sẻ không gian học tập"
          >
            <Share2 size={14} />
            <span>Chia sẻ</span>
          </button>

          <a
            href={doc.fileUrl}
            download={doc.originalName}
            className="btn btn-secondary py-1.5 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            title="Tải tệp về máy"
          >
            <Download size={14} />
            <span className="hidden sm:inline">Tải về</span>
          </a>
        </div>
      </header>

      {/* 2. MAIN 2-COLUMN SPLIT WORKSPACE */}
      <div ref={containerRef} className="flex-1 flex overflow-hidden relative">
        {/* =========================================================================
            LEFT COLUMN: DOCUMENT VIEWER
            On desktop: resizable width via leftWidthPercent
            On mobile: visible only when mobileView === 'viewer'
           ========================================================================= */}
        <div
          style={{ width: `${leftWidthPercent}%` }}
          className={`h-full flex-col border-r border-border-default overflow-hidden ${
            mobileView === 'viewer' ? 'flex w-full lg:flex' : 'hidden lg:flex'
          }`}
        >
          {isLoadingDoc ? (
            <DocumentViewerSkeleton />
          ) : (
            <DocumentViewer
              document={doc}
              targetPage={targetPage}
              onAskAIFromSelection={handleAskAIFromSelection}
              onCreateFlashcardFromSelection={handleCreateFlashcardFromSelection}
            />
          )}
        </div>

        {/* =========================================================================
            RESIZABLE DRAG DIVIDER (Desktop only)
           ========================================================================= */}
        <div
          onMouseDown={() => setIsDraggingDivider(true)}
          className={`hidden lg:flex w-2 items-center justify-center cursor-col-resize hover:bg-primary-300 transition-colors z-20 select-none ${
            isDraggingDivider ? 'bg-primary' : 'bg-border-default/60'
          }`}
          title="Kéo sang trái hoặc phải để chỉnh tỷ lệ chia màn hình"
        >
          <GripVertical size={12} className="text-text-muted" />
        </div>

        {/* =========================================================================
            RIGHT COLUMN: AI STUDY ASSISTANT (TABS)
            On desktop: remaining width (100% - leftWidthPercent)
            On mobile: full width when mobileView === 'ai'
           ========================================================================= */}
        <div
          style={{ width: `${100 - leftWidthPercent}%` }}
          className={`h-full flex-col overflow-hidden bg-surface ${
            mobileView === 'ai' ? 'flex w-full lg:flex' : 'hidden lg:flex'
          }`}
        >
          {/* Tab Navigation Bar */}
          <div className="h-11 px-3 bg-canvas/80 border-b border-border-default flex items-center justify-between shrink-0 select-none">
            <div className="flex items-center gap-1 overflow-x-auto w-full">
              {/* Tab 1: Summary */}
              <button
                type="button"
                onClick={() => setActiveTab('summary')}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-all ${
                  activeTab === 'summary'
                    ? 'bg-surface text-primary shadow-xs border border-border-default font-bold'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface/50'
                }`}
              >
                <BookOpen size={14} className={activeTab === 'summary' ? 'text-primary' : ''} />
                <span>Tóm tắt</span>
              </button>

              {/* Tab 2: Chat RAG */}
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-all ${
                  activeTab === 'chat'
                    ? 'bg-surface text-primary shadow-xs border border-border-default font-bold'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface/50'
                }`}
              >
                <MessageSquare size={14} className={activeTab === 'chat' ? 'text-primary' : ''} />
                <span>Hỏi đáp RAG</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              </button>

              {/* Tab 3: Quiz */}
              <button
                type="button"
                onClick={() => setActiveTab('quiz')}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-all ${
                  activeTab === 'quiz'
                    ? 'bg-surface text-cta shadow-xs border border-border-default font-bold'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface/50'
                }`}
              >
                <HelpCircle size={14} className={activeTab === 'quiz' ? 'text-cta' : ''} />
                <span>Trắc nghiệm</span>
                {quizzes.length > 0 && (
                  <span className="text-[10px] px-1.5 py-0.2 bg-cta-subtle text-cta rounded-full font-mono font-bold">
                    {quizzes.length}
                  </span>
                )}
              </button>

              {/* Tab 4: Flashcard */}
              <button
                type="button"
                onClick={() => setActiveTab('flashcard')}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-all ${
                  activeTab === 'flashcard'
                    ? 'bg-surface text-primary shadow-xs border border-border-default font-bold'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface/50'
                }`}
              >
                <Layers size={14} className={activeTab === 'flashcard' ? 'text-primary' : ''} />
                <span>Flashcard</span>
                {flashcards.length > 0 && (
                  <span className="text-[10px] px-1.5 py-0.2 bg-primary-subtle text-primary rounded-full font-mono font-bold">
                    {flashcards.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Active Tab Panel Content */}
          <div className="flex-1 overflow-hidden">
            {activeTab === 'summary' && (
              <SummaryTab
                summary={summary}
                isLoading={isLoadingSummary}
                onRegenerate={handleRegenerateSummary}
                onJumpToPage={handleJumpToPage}
              />
            )}

            {activeTab === 'chat' && (
              <ChatRagTab
                messages={messages}
                isLoading={isChatStreaming}
                onSendMessage={handleSendMessage}
                onJumpToPage={handleJumpToPage}
              />
            )}

            {activeTab === 'quiz' && (
              <QuizTab
                questions={quizzes}
                isLoading={isLoadingQuiz}
                onGenerateQuiz={handleGenerateQuiz}
                onJumpToPage={handleJumpToPage}
              />
            )}

            {activeTab === 'flashcard' && (
              <FlashcardTab
                flashcards={flashcards}
                isLoading={isLoadingFlashcard}
                onGenerateFlashcards={() => {
                  setIsLoadingFlashcard(true);
                  setTimeout(() => {
                    setIsLoadingFlashcard(false);
                    setFlashcards(SAMPLE_FLASHCARDS);
                  }, 1000);
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
