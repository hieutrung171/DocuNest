import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Bot,
  User,
  Sparkles,
  Bookmark,
  ExternalLink,
  CornerDownLeft,
  ArrowRight
} from 'lucide-react';
import type { ChatMessage, Citation } from '@/types';
import { ChatSkeleton } from './WorkspaceSkeletons';

interface ChatRagTabProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSendMessage: (query: string) => void;
  onJumpToPage: (page: number) => void;
  suggestedQuestions?: string[];
}

export const ChatRagTab: React.FC<ChatRagTabProps> = ({
  messages,
  isLoading,
  onSendMessage,
  onJumpToPage,
  suggestedQuestions = [
    'Giải thích cách hoạt động của phân hoạch Hoare?',
    'Độ phức tạp O(n log n) của QuickSort đạt được khi nào?',
    'So sánh sự khác nhau giữa QuickSort và MergeSort?',
    'Cách chọn chốt Pivot để tránh trường hợp xấu nhất O(n²)?',
  ],
}) => {
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isLoading) return;
    onSendMessage(inputValue.trim());
    setInputValue('');
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-surface">
      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="py-8 px-4 text-center flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-primary-subtle text-primary flex items-center justify-center mb-3">
              <Bot size={24} />
            </div>
            <h4 className="font-semibold text-sm text-text-primary mb-1">
              Hỏi đáp RAG thông minh với tài liệu
            </h4>
            <p className="text-xs text-text-muted max-w-xs mb-6">
              Mọi câu trả lời của AI đều được trích xuất trực tiếp từ các đoạn văn bản trong tài liệu này kèm số trang dẫn chứng.
            </p>

            {/* Quick Questions */}
            <div className="w-full space-y-2 text-left">
              <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted px-1 flex items-center gap-1.5">
                <Sparkles size={12} className="text-cta" />
                <span>Gợi ý câu hỏi nhanh:</span>
              </div>
              {suggestedQuestions.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSendMessage(q)}
                  className="w-full text-left p-2.5 rounded-xl border border-border-default hover:border-primary-400 hover:bg-canvas text-xs text-text-primary transition-all duration-fast flex items-center justify-between group cursor-pointer"
                >
                  <span className="truncate">{q}</span>
                  <ArrowRight
                    size={14}
                    className="text-text-muted group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 ml-2"
                  />
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 items-start ${
                msg.sender === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.sender === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-primary-subtle text-primary flex items-center justify-center shrink-0 mt-0.5">
                  <Bot size={16} />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl p-3.5 text-xs md:text-sm leading-relaxed ${
                  msg.sender === 'user'
                    ? 'bg-primary text-white rounded-tr-xs shadow-xs'
                    : 'bg-canvas border border-border-default text-text-primary rounded-tl-xs shadow-xs space-y-2.5'
                }`}
              >
                <div className="whitespace-pre-wrap">{msg.content}</div>

                {/* Citations badges if present */}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="pt-2 border-t border-border-subtle mt-2 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted flex items-center gap-1">
                      <Bookmark size={11} className="text-primary" />
                      <span>Dẫn chứng từ tài liệu:</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.citations.map((cite) => (
                        <button
                          key={cite.id}
                          type="button"
                          onClick={() => cite.pageNumber && onJumpToPage(cite.pageNumber)}
                          className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-surface text-primary border border-primary-200 hover:bg-primary hover:text-white transition-colors cursor-pointer shadow-xs"
                          title={`Nhấn để mở Trang ${cite.pageNumber}: "${cite.snippet}"`}
                        >
                          <span>[Trang {cite.pageNumber || 1}]</span>
                          <ExternalLink size={10} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {msg.sender === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-primary text-white flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">
                  U
                </div>
              )}
            </div>
          ))
        )}

        {/* Loading Indicator */}
        {isLoading && (
          <div className="flex gap-3 items-start">
            <div className="w-7 h-7 rounded-lg bg-primary-subtle text-primary flex items-center justify-center shrink-0 mt-0.5">
              <Bot size={16} />
            </div>
            <div className="bg-canvas border border-border-default rounded-2xl p-3.5 rounded-tl-xs text-xs text-text-muted flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-primary animate-bounce"></div>
              <div className="w-2 h-2 rounded-full bg-primary animate-bounce [animation-delay:0.2s]"></div>
              <div className="w-2 h-2 rounded-full bg-primary animate-bounce [animation-delay:0.4s]"></div>
              <span className="font-medium text-text-primary ml-1">AI đang đọc & đối chiếu tài liệu...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-border-default bg-surface shrink-0">
        <div className="relative flex items-center">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Hỏi bất kỳ điều gì về nội dung tài liệu..."
            className="w-full text-xs md:text-sm pl-3.5 pr-12 py-2.5 rounded-xl border border-border-default bg-canvas focus:bg-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-500/20 transition-all"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || isLoading}
            className="absolute right-1.5 p-1.5 rounded-lg bg-primary text-white hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-xs"
            title="Gửi câu hỏi"
          >
            <Send size={15} />
          </button>
        </div>
        <div className="flex items-center justify-between text-[10px] text-text-muted px-1 mt-1.5">
          <span>AI đối chiếu RAG với độ chính xác cao</span>
          <span className="font-mono">Gemini 1.5 Pro</span>
        </div>
      </form>
    </div>
  );
};
