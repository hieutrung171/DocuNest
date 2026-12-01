import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Bot,
  Sparkles,
  Bookmark,
  ExternalLink,
  ArrowRight,
} from 'lucide-react';
import type { ChatMessage } from '@/types';
import { RichText } from '@/components/common/RichText';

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
    'Tóm tắt những nội dung trọng tâm nhất của tài liệu này?',
    'Giải thích các khái niệm quan trọng được nhắc đến trong bài?',
    'Liệt kê 3 câu hỏi ôn tập dễ ra thi từ tài liệu này?',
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
                className={`rounded-2xl leading-6 ${
                  msg.sender === 'user'
                    ? 'max-w-[82%] bg-primary text-white px-4 py-2.5 text-[13.5px] rounded-tr-xs shadow-xs'
                    : 'max-w-[92%] bg-canvas/70 border border-border-default text-text-primary p-4 text-[13.5px] rounded-tl-xs space-y-3'
                }`}
              >
                <RichText
                  content={msg.content}
                  invert={msg.sender === 'user'}
                  className={msg.sender === 'assistant' ? 'text-[13.5px] leading-6' : 'text-[13.5px]'}
                />

                {/* Deduplicated real page citations */}
                {(() => {
                  const uniqueCitations = (msg.citations || []).filter(
                    (cite, idx, arr) =>
                      Boolean(cite.pageNumber) &&
                      arr.findIndex(
                        (other) =>
                          other.documentId === cite.documentId &&
                          other.pageNumber === cite.pageNumber
                      ) === idx
                  );
                  if (uniqueCitations.length === 0) return null;
                  return (
                    <div className="pt-2.5 border-t border-border-subtle mt-2 space-y-1.5">
                      <div className="text-[11px] font-semibold text-text-muted flex items-center gap-1.5">
                        <Bookmark size={12} className="text-primary" />
                        <span>Nguồn trong tài liệu</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {uniqueCitations.map((cite) => (
                          <button
                            key={cite.id}
                            type="button"
                            onClick={() => cite.pageNumber && onJumpToPage(cite.pageNumber)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-md bg-surface text-primary border border-primary-200 hover:bg-primary hover:text-white transition-colors cursor-pointer"
                            title={`Nhấn để mở Trang ${cite.pageNumber}: "${cite.snippet}"`}
                          >
                            <span>Trang {cite.pageNumber}</span>
                            <ExternalLink size={10} />
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}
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
      </form>
    </div>
  );
};
