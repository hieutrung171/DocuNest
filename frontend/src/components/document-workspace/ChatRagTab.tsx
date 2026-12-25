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
import { useLanguage } from '@/contexts/LanguageContext';

import { notesApi } from '@/lib/api';
import { useToast } from '@/context/ToastContext';

interface ChatRagTabProps {
  hideUserAvatar?: boolean;
  documentId?: string;
  messages: ChatMessage[];
  isLoading: boolean;
  onSendMessage: (query: string) => void;
  onJumpToPage: (page: number) => void;
  suggestedQuestions?: string[];
}

export const ChatRagTab: React.FC<ChatRagTabProps> = ({
  hideUserAvatar = false,
  messages,
  isLoading,
  onSendMessage,
  onJumpToPage,
  suggestedQuestions,
  documentId,
}) => {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [saving, setSaving] = useState<string[]>([]);
  async function saveMessage(message: ChatMessage) {
    if (!documentId || saving.includes(message.id)) return;
    setSaving(ids => [...ids, message.id]);
    try {
      await notesApi.create({ documentId, title: message.content.trim().split('\n')[0].slice(0, 160), content: message.content });
      showToast(t('chat.noteSaved'), 'success');
    } catch {
      showToast(t('notes.createError'), 'error');
    } finally {
      setSaving(ids => ids.filter(id => id !== message.id));
    }
  }
  async function copyMessage(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      showToast(t('chat.copiedAnswer'), 'success');
    } catch {
      showToast(t('common.copyFailed'), 'error');
    }
  }
  const effectiveSuggestions = suggestedQuestions || [
    t('chat.suggestion1'),
    t('chat.suggestion2'),
    t('chat.suggestion3'),
  ];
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
    <div className="h-full flex flex-col overflow-hidden bg-white dark:bg-zinc-900">
      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="py-8 px-4 text-center flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 flex items-center justify-center mb-3">
              <Bot size={24} />
            </div>
            <h4 className="font-semibold text-sm text-text-primary mb-1">
              {t('chat.pageTitle')}
            </h4>
            <p className="text-xs text-text-muted max-w-xs mb-6">
              {t('chat.startDesc')}
            </p>

            {/* Quick Questions */}
            <div className="w-full space-y-2 text-left">
              <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted px-1 flex items-center gap-1.5">
                <Sparkles size={12} className="text-sky-600" />
                <span>{t('chat.suggestionLabel')}</span>
              </div>
              {effectiveSuggestions.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSendMessage(q)}
                  className="w-full text-left p-2.5 rounded-xl border border-border-default hover:border-sky-300 hover:bg-canvas text-xs text-text-primary transition-all duration-fast flex items-center justify-between group cursor-pointer"
                >
                  <span className="truncate">{q}</span>
                  <ArrowRight
                    size={14}
                    className="text-text-muted group-hover:text-sky-600 group-hover:translate-x-0.5 transition-all shrink-0 ml-2"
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
                <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot size={16} />
                </div>
              )}

              <div
                className={`rounded-2xl leading-6 ${
                  msg.sender === 'user'
                    ? 'max-w-[82%] bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 px-4 py-2.5 text-[13.5px] rounded-tr-xs shadow-xs'
                    : 'min-w-0 flex-1 text-slate-800 dark:text-zinc-200 p-1 text-[13.5px] rounded-tl-xs space-y-3'
                }`}
              >
                <RichText
                  content={msg.content}
                  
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
                        <Bookmark size={12} className="text-sky-600" />
                        <span>{t('chat.references')}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {uniqueCitations.map((cite) => (
                          <button
                            key={cite.id}
                            type="button"
                            onClick={() => cite.pageNumber && onJumpToPage(cite.pageNumber)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-md bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 border border-sky-200/70 dark:border-sky-500/25 hover:underline transition-colors cursor-pointer"
                            title={`${t('quiz.pageNumber', { page: cite.pageNumber || 1 })}: "${cite.snippet}"`}
                          >
                            <span>{t('quiz.pageNumber', { page: cite.pageNumber || 1 })}</span>
                            <ExternalLink size={10} />
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}
                {msg.sender === 'assistant' && (
                  <div className="flex flex-wrap gap-3 text-xs font-medium text-slate-600 dark:text-zinc-300">
                    <button onClick={() => void copyMessage(msg.content)} className="hover:underline">{t('common.copy')}</button>
                    {documentId && <button disabled={saving.includes(msg.id)} onClick={() => void saveMessage(msg)} className="text-sky-700 dark:text-sky-300 hover:underline">
                      {t(saving.includes(msg.id) ? 'common.saving' : 'chat.saveNote')}
                    </button>}
                  </div>
                )}
              </div>

              {!hideUserAvatar && msg.sender === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">
                  U
                </div>
              )}
            </div>
          ))
        )}

        {/* Loading Indicator */}
        {isLoading && (
          <div className="flex gap-3 items-start">
            <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 flex items-center justify-center shrink-0 mt-0.5">
              <Bot size={16} />
            </div>
            <div className="bg-canvas border border-border-default rounded-2xl p-3.5 rounded-tl-xs text-xs text-text-muted flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-sky-500 animate-bounce"></div>
              <div className="w-2 h-2 rounded-full bg-sky-500 animate-bounce [animation-delay:0.2s]"></div>
              <div className="w-2 h-2 rounded-full bg-sky-500 animate-bounce [animation-delay:0.4s]"></div>
              <span className="font-medium text-text-primary ml-1">{t('chat.thinking')}</span>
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
            placeholder={t('chat.inputPlaceholder')}
            className="w-full text-xs md:text-sm pl-3.5 pr-12 py-2.5 rounded-xl border border-border-default bg-canvas focus:bg-surface focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-500/10 transition-all"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || isLoading}
            className="absolute right-1.5 p-1.5 rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 hover:opacity-80 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shadow-xs"
            title={t('chat.sendAria')}
          >
            <Send size={15} />
          </button>
        </div>
      </form>
    </div>
  );
};
