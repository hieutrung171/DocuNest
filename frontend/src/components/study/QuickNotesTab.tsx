'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Copy, Check, StickyNote, Loader2 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { notesApi } from '@/lib/api';

interface QuickNotesTabProps {
  documentId: string;
  documentTitle?: string;
}

const LEGACY_NOTES_PREFIX = 'docunest_doc_notes_v1_';

export const QuickNotesTab: React.FC<QuickNotesTabProps> = ({
  documentId,
  documentTitle,
}) => {
  const { t } = useLanguage();
  const [noteId, setNoteId] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [copied, setCopied] = useState(false);

  const hydratedDocRef = useRef<string | null>(null);
  const lastSavedContentRef = useRef<string>('');
  const noteIdRef = useRef<string | null>(null);
  const latestContentRef = useRef<string>('');
  const docTitleRef = useRef<string | undefined>(documentTitle);

  docTitleRef.current = documentTitle;
  noteIdRef.current = noteId;
  latestContentRef.current = content;

  // Load saved note for documentId from Backend (with one-time legacy localStorage migration)
  useEffect(() => {
    let active = true;
    hydratedDocRef.current = null;
    setIsLoading(true);
    setNoteId(null);
    setContent('');
    setSaveState('idle');
    lastSavedContentRef.current = '';

    const loadNote = async () => {
      try {
        const list = await notesApi.list({ documentId });
        if (!active) return;

        if (list.length > 0) {
          const existing = list[0];
          setNoteId(existing.id);
          setContent(existing.content);
          lastSavedContentRef.current = existing.content;
          setSaveState(existing.content.trim() ? 'saved' : 'idle');
        } else {
          // One-time migration if user had draft in localStorage before DB notes existed
          let legacyDraft = '';
          try {
            legacyDraft = localStorage.getItem(`${LEGACY_NOTES_PREFIX}${documentId}`) ?? '';
          } catch {
            legacyDraft = '';
          }

          if (legacyDraft.trim().length > 0) {
            setContent(legacyDraft);
            setSaveState('saving');
            try {
              const created = await notesApi.create({
                documentId,
                title: docTitleRef.current || null,
                content: legacyDraft,
                upsertByDocument: true,
              });
              if (!active) return;
              setNoteId(created.id);
              lastSavedContentRef.current = created.content;
              setSaveState('saved');
              try {
                localStorage.removeItem(`${LEGACY_NOTES_PREFIX}${documentId}`);
              } catch {
                // ignore
              }
            } catch {
              if (!active) return;
              setSaveState('error');
            }
          }
        }
      } catch {
        if (!active) return;
        setSaveState('error');
      } finally {
        if (active) {
          hydratedDocRef.current = documentId;
          setIsLoading(false);
        }
      }
    };

    void loadNote();

    return () => {
      active = false;
    };
  }, [documentId]);

  // Debounced auto-save to Backend (~800ms)
  useEffect(() => {
    if (hydratedDocRef.current !== documentId || isLoading) return;
    if (content === lastSavedContentRef.current) return;

    // Avoid creating an empty note record when user hasn't typed anything yet
    if (!noteIdRef.current && content.trim().length === 0) {
      setSaveState('idle');
      return;
    }

    setSaveState('saving');
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      try {
        if (noteIdRef.current) {
          const updated = await notesApi.update(noteIdRef.current, { content });
          if (cancelled) return;
          lastSavedContentRef.current = updated.content;
          setSaveState('saved');
        } else {
          const created = await notesApi.create({
            documentId,
            title: docTitleRef.current || null,
            content,
            upsertByDocument: true,
          });
          if (cancelled) return;
          setNoteId(created.id);
          noteIdRef.current = created.id;
          lastSavedContentRef.current = created.content;
          setSaveState('saved');
        }
      } catch {
        if (!cancelled) setSaveState('error');
      }
    }, 800);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [content, documentId, isLoading]);

  // Flush pending dirty changes when switching doc or unmounting
  useEffect(() => {
    const currentDocId = documentId;
    return () => {
      if (hydratedDocRef.current !== currentDocId) return;
      const unsaved = latestContentRef.current;
      if (unsaved === lastSavedContentRef.current) return;
      if (!noteIdRef.current && unsaved.trim().length === 0) return;

      if (noteIdRef.current) {
        void notesApi.update(noteIdRef.current, { content: unsaved }).catch(() => {});
      } else {
        void notesApi
          .create({
            documentId: currentDocId,
            title: docTitleRef.current || null,
            content: unsaved,
            upsertByDocument: true,
          })
          .catch(() => {});
      }
    };
  }, [documentId]);

  const handleCopy = async () => {
    if (!content.trim()) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div className="h-full flex flex-col bg-surface dark:bg-zinc-900/40">
      {/* Slim Notes Toolbar */}
      <div className="px-4 py-2.5 border-b border-zinc-200/80 dark:border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0 text-xs text-text-muted">
          {saveState === 'saving' ? (
            <Loader2 size={13} className="text-zinc-400 animate-spin shrink-0" />
          ) : (
            <StickyNote size={13} className="text-zinc-400 shrink-0" />
          )}
          <span
            className={`truncate ${
              saveState === 'error' ? 'text-red-500' : ''
            }`}
          >
            {isLoading
              ? t('common.loading')
              : saveState === 'saving'
                ? t('common.saving')
                : saveState === 'saved'
                  ? t('notes.savedStatus')
                  : saveState === 'error'
                    ? t('notes.saveError')
                    : t('study.notesReady')}
          </span>
          {wordCount > 0 && (
            <span className="font-mono text-[11px] opacity-75 shrink-0">
              · {t('study.notesWordCount', { count: wordCount })}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          disabled={!content.trim()}
          className="h-7 px-2.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-900 hover:bg-surface-hover text-[11px] font-medium text-text-secondary hover:text-text-primary inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 shrink-0"
        >
          {copied ? (
            <>
              <Check size={12} className="text-emerald-500" />
              <span>{t('common.copied')}</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>{t('study.notesCopyBtn')}</span>
            </>
          )}
        </button>
      </div>

      {/* Distraction-free Note Editor */}
      <div className="flex-1 p-4 flex flex-col min-h-0">
        {documentTitle && (
          <p className="text-[11px] font-medium text-text-muted mb-2 truncate">
            {documentTitle}
          </p>
        )}
        {isLoading ? (
          <div className="space-y-2.5 animate-pulse pt-2">
            <div className="h-3.5 w-3/4 rounded bg-zinc-200/70 dark:bg-zinc-800/60" />
            <div className="h-3.5 w-1/2 rounded bg-zinc-200/70 dark:bg-zinc-800/60" />
            <div className="h-3.5 w-5/6 rounded bg-zinc-200/70 dark:bg-zinc-800/60" />
          </div>
        ) : (
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t('study.notesPlaceholder')}
            spellCheck={false}
            className="flex-1 w-full resize-none bg-transparent text-sm text-text-primary placeholder:text-text-muted/70 leading-relaxed focus:outline-none thin-scrollbar"
          />
        )}
      </div>
    </div>
  );
};
