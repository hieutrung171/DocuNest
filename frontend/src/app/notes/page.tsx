'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
  NotebookPen,
  Plus,
  Search,
  Copy,
  Check,
  Trash2,
  ArrowUpRight,
  FileText,
  ArrowLeft,
  Loader2,
  X,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { notesApi, subjectsApi } from '@/lib/api';
import { getSubjectColor } from '@/lib/subjectColors';
import type { Note, Subject } from '@/types';

function formatRelativeTime(iso: string, lang: 'vi' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return lang === 'en' ? 'Just now' : 'Vừa xong';
  if (diffMins < 60) {
    return lang === 'en' ? `${diffMins}m ago` : `${diffMins} phút trước`;
  }
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) {
    return lang === 'en' ? `${diffHours}h ago` : `${diffHours} giờ trước`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return lang === 'en' ? `${diffDays}d ago` : `${diffDays} ngày trước`;
  }
  return date.toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export default function NotesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, lang } = useLanguage();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const hydratedRef = useRef(false);
  const writeQueue = useRef(Promise.resolve());
  const flushCurrent = useRef<() => Promise<boolean | undefined>>(async () => undefined);
  const pendingWrites = useRef(0);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const openedLink = useRef(false);
  const [mobilePane, setMobilePane] = useState<'list' | 'editor'>('list');

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  // Active editor state
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [copied, setCopied] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const lastSavedRef = useRef<{ id: string | null; title: string; content: string }>({
    id: null,
    title: '',
    content: '',
  });
  const saveTimerRef = useRef<number | null>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  // Load subjects once
  useEffect(() => {
    if (!user) return;
    let active = true;
    subjectsApi
      .getAll()
      .then((list) => {
        if (active) setSubjects(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  // Load notes with debounced search & subject filter
  useEffect(() => {
    if (!user) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        setIsLoading(true);
        const list = await notesApi.list({
          subjectId: subjectFilter !== 'all' ? subjectFilter : undefined,
          q: searchQuery.trim() || undefined,
        });
        if (!active) return;
        if (await flushCurrent.current() === false || !active) return;
        const target = new URLSearchParams(window.location.search).get('noteId');
        if (!openedLink.current && target && list.some(note => note.id === target)) {
          openedLink.current = true;
          setSelectedNoteId(target);
          setMobilePane('editor');
        }
        setNotes(list);
        setSelectedNoteId((prev) => {
          if (prev && list.some((item) => item.id === prev)) return prev;
          return list[0]?.id ?? null;
        });
      } catch {
        if (active) showToast(t('notes.loadError'), 'error');
      } finally {
        if (active) setIsLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [user, subjectFilter, searchQuery, showToast, t]);

  // Flush any pending unsaved edits immediately
  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const targetId = lastSavedRef.current.id;
    if (!targetId) return;
    if (
      !pendingWrites.current && draftTitle === lastSavedRef.current.title &&
      draftContent === lastSavedRef.current.content
    ) {
      return;
    }
    pendingWrites.current += 1;
    const operation = writeQueue.current.then(async () => {
      const updated = await notesApi.update(targetId, {
        title: draftTitle,
        content: draftContent,
      });
      if (lastSavedRef.current.id !== targetId) return;
      lastSavedRef.current = {
        id: updated.id,
        title: updated.title,
        content: updated.content,
      };
      setNotes((prev) =>
        prev
          .map((item) => (item.id === updated.id ? updated : item))
          .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      );
      if (pendingWrites.current === 1) setSaveState('saved');
    });
    writeQueue.current = operation.catch(() => {});
    try {
      await operation;
      return true;
    } catch {
      setSaveState('error');
      return false;
    } finally {
      pendingWrites.current--;
    }
  }, [draftTitle, draftContent]);

  flushCurrent.current = flushPendingSave;

  // Hydrate editor whenever selectedNoteId changes
  useEffect(() => {
    if (!selectedNote) {
      setDraftTitle('');
      setDraftContent('');
      lastSavedRef.current = { id: null, title: '', content: '' };
      setSaveState('idle');
      setConfirmDeleteId(null);
      return;
    }
    if (lastSavedRef.current.id !== selectedNote.id) {
      hydratedRef.current = true;
      setDraftTitle(selectedNote.title);
      setDraftContent(selectedNote.content);
      lastSavedRef.current = {
        id: selectedNote.id,
        title: selectedNote.title,
        content: selectedNote.content,
      };
      setSaveState('saved');
      setConfirmDeleteId(null);
    }
  }, [selectedNote]);

  useEffect(() => {
    if (!selectedNoteId || lastSavedRef.current.id !== selectedNoteId || hydratedRef.current) {
      hydratedRef.current = false;
      return;
    }
    if (draftTitle === lastSavedRef.current.title && draftContent === lastSavedRef.current.content && !pendingWrites.current) {
      setSaveState('saved');
      return;
    }
    setSaveState('saving');
    const timer = window.setTimeout(() => void flushPendingSave(), 800);
    saveTimerRef.current = timer;
    return () => window.clearTimeout(timer);
  }, [draftTitle, draftContent, selectedNoteId, flushPendingSave]);

  const handleSelectNote = async (noteId: string) => {
    if (noteId === selectedNoteId) {
      setMobilePane('editor');
      return;
    }
    if (await flushPendingSave() === false) return;
    setSelectedNoteId(noteId);
    setMobilePane('editor');
  };

  const handleCreateNote = async () => {
    if (isCreating) return;
    setIsCreating(true);
    try {
      if (await flushPendingSave() === false) return;
      const created = await notesApi.create({
        title: '',
        content: '',
        documentId: null,
      });
      // Reset filters if needed so new standalone note is immediately visible
      if (subjectFilter !== 'all' && subjectFilter !== 'standalone') {
        setSubjectFilter('all');
      }
      if (searchQuery.trim()) {
        setSearchQuery('');
      }
      setNotes((prev) => [created, ...prev.filter((n) => n.id !== created.id)]);
      setSelectedNoteId(created.id);
      setDraftTitle(created.title);
      setDraftContent(created.content);
      lastSavedRef.current = {
        id: created.id,
        title: created.title,
        content: created.content,
      };
      setSaveState('saved');
      setMobilePane('editor');
      window.setTimeout(() => titleInputRef.current?.focus(), 60);
    } catch {
      showToast(t('notes.createError'), 'error');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      await notesApi.delete(noteId);
      setNotes((prev) => {
        const remaining = prev.filter((item) => item.id !== noteId);
        if (selectedNoteId === noteId) {
          const nextId = remaining[0]?.id ?? null;
          setSelectedNoteId(nextId);
          lastSavedRef.current = { id: null, title: '', content: '' };
          if (!nextId) setMobilePane('list');
        }
        return remaining;
      });
      setConfirmDeleteId(null);
      showToast(t('notes.deletedToast'), 'success');
    } catch {
      showToast(t('notes.deleteError'), 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopyNote = async () => {
    const text = [draftTitle.trim(), draftContent.trim()].filter(Boolean).join('\n\n');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const wordCount = draftContent.trim() ? draftContent.trim().split(/\s+/).length : 0;
  const hasFilters = Boolean(searchQuery.trim() || subjectFilter !== 'all');

  return (
    <div className="dms-app-layout">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        subjects={subjects}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      <div className="dms-workspace">
        <Header
          pageTitle={t('nav.notes')}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        <div className="dms-content-wrapper bg-[#F4F7FB] dark:bg-zinc-950">
          <div className="flex-1 flex gap-5 p-3 md:p-6 overflow-hidden min-h-0 bg-[#F4F7FB] dark:bg-zinc-950">
            {/* LEFT COLUMN: Notes List (~320-384px on desktop) */}
            <aside
              className={`w-full md:w-80 xl:w-96 shrink-0 rounded-2xl shadow-xs border border-slate-200/70 dark:border-white/[0.06] bg-white dark:bg-zinc-900 flex flex-col overflow-hidden ${
                mobilePane === 'editor' ? 'hidden md:flex' : 'flex'
              }`}
            >
              {/* List Header + New Note CTA */}
              <div className="p-4 border-b border-zinc-200/80 dark:border-white/[0.06] space-y-3 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <h1 className="text-lg font-bold tracking-tight text-text-primary truncate">
                      {t('notes.pageTitle')}
                    </h1>
                    <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-text-muted">
                      {notes.length}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isCreating}
                    onClick={() => void handleCreateNote()}
                    className="h-8 px-2.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:hover:bg-white dark:text-zinc-950 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {isCreating ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Plus size={14} />
                    )}
                    <span>{t('notes.newNoteBtn')}</span>
                  </button>
                </div>

                {/* Search Input */}
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('notes.searchPlaceholder')}
                    className="w-full h-9 pl-9 pr-8 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950/70 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={t('common.close')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                {/* Subject Quick Filter */}
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-canvas dark:bg-zinc-950/70 text-xs text-text-secondary focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 cursor-pointer"
                >
                  <option value="all">{t('notes.filterAllSubjects')}</option>
                  <option value="standalone">{t('notes.filterStandalone')}</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Scrollable Notes List */}
              <div className="flex-1 overflow-y-auto thin-scrollbar p-2 space-y-1">
                {isLoading ? (
                  <div className="space-y-2 p-2 animate-pulse">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="h-20 rounded-lg bg-zinc-100 dark:bg-zinc-800/50"
                      />
                    ))}
                  </div>
                ) : notes.length === 0 ? (
                  <div className="py-12 px-4 text-center space-y-2">
                    <p className="text-xs font-medium text-text-secondary">
                      {hasFilters ? t('notes.noSearchResults') : t('notes.emptyListTitle')}
                    </p>
                    <p className="text-[11px] text-text-muted leading-relaxed">
                      {hasFilters ? t('notes.noSearchResultsHint') : t('notes.emptyListDesc')}
                    </p>
                  </div>
                ) : (
                  notes.map((note) => {
                    const isActive = note.id === selectedNoteId;
                    const displayTitle =
                      note.title.trim() || note.documentTitle || t('notes.untitled');
                    const snippet = note.content.trim().replace(/\s+/g, ' ');
                    return (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() => void handleSelectNote(note.id)}
                        className={`w-full text-left p-3.5 rounded-xl border border-transparent transition-colors cursor-pointer space-y-1.5 ${
                          isActive
                            ? 'bg-sky-50/80 !border-sky-200/80 dark:bg-sky-500/10 dark:!border-sky-500/30 text-text-primary'
                            : 'hover:bg-zinc-100/60 dark:hover:bg-zinc-800/40 text-text-secondary'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className={`text-sm truncate ${
                              isActive
                                ? 'font-semibold text-zinc-900 dark:text-zinc-100'
                                : 'font-medium text-text-primary'
                            }`}
                          >
                            {displayTitle}
                          </h3>
                          <span className="text-[10px] text-text-muted tabular-nums shrink-0 mt-0.5">
                            {formatRelativeTime(note.updatedAt, lang)}
                          </span>
                        </div>

                        <p className="text-xs text-text-muted line-clamp-2 leading-relaxed min-h-[18px]">
                          {snippet || t('notes.emptyContentPreview')}
                        </p>

                        {(note.subjectTitle || note.documentTitle) && (
                          <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                            {note.subjectTitle && (
                              <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300 max-w-[140px] truncate">
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{
                                    backgroundColor: getSubjectColor({
                                      id: note.subjectId,
                                      name: note.subjectTitle,
                                      color: note.subjectColor,
                                    }),
                                  }}
                                />
                                <span className="truncate">{note.subjectTitle}</span>
                              </span>
                            )}
                            {note.documentTitle && (
                              <span className="inline-flex items-center gap-1 text-[10px] text-text-muted max-w-[150px] truncate">
                                <FileText size={10} className="text-zinc-400 shrink-0" />
                                <span className="truncate">{note.documentTitle}</span>
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </aside>

            {/* RIGHT COLUMN: Distraction-Free Note Editor */}
            <section
              className={`flex-1 flex flex-col min-w-0 overflow-hidden rounded-2xl border border-slate-200/70 dark:border-white/[0.06] shadow-xs bg-white dark:bg-zinc-900 ${
                mobilePane === 'list' ? 'hidden md:flex' : 'flex'
              }`}
            >
              {selectedNote ? (
                <>
                  {/* Editor Top Action Bar */}
                  <div className="h-12 px-4 sm:px-6 border-b border-zinc-200 dark:border-white/[0.06] bg-surface/60 dark:bg-zinc-900/30 flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => setMobilePane('list')}
                        className="md:hidden h-8 w-8 rounded-md border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
                        aria-label={t('common.back')}
                      >
                        <ArrowLeft size={15} />
                      </button>

                      <div className="flex items-center gap-2 text-xs text-text-muted min-w-0">
                        {saveState === 'saving' ? (
                          <Loader2 size={12} className="animate-spin shrink-0 text-zinc-400" />
                        ) : (
                          <span className={`size-2 rounded-full ${saveState === 'error' ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                        )}
                        <span
                          className={`truncate ${
                            saveState === 'error' ? 'text-red-500' : ''
                          }`}
                        >
                          {saveState === 'saving'
                            ? t('common.saving')
                            : saveState === 'error'
                              ? t('notes.saveError')
                              : t('notes.savedStatus')}
                        </span>
                        {wordCount > 0 && (
                          <span className="hidden sm:inline font-mono text-[11px] opacity-75 shrink-0">
                            · {t('study.notesWordCount', { count: wordCount })}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {selectedNote.documentId && (
                        <Link
                          href={`/documents/${selectedNote.documentId}`}
                          className="h-8 px-2.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-surface dark:bg-zinc-900 hover:bg-surface-hover text-xs font-medium text-text-secondary hover:text-text-primary inline-flex items-center gap-1 transition-colors"
                        >
                          <span className="hidden sm:inline">{t('notes.openDocumentBtn')}</span>
                          <ArrowUpRight size={13} />
                        </Link>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleCopyNote()}
                        disabled={!draftTitle.trim() && !draftContent.trim()}
                        className="h-8 px-2.5 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-surface dark:bg-zinc-900 hover:bg-surface-hover text-xs font-medium text-text-secondary hover:text-text-primary inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                      >
                        {copied ? (
                          <>
                            <Check size={13} className="text-emerald-500" />
                            <span className="hidden sm:inline">{t('common.copied')}</span>
                          </>
                        ) : (
                          <>
                            <Copy size={13} />
                            <span className="hidden sm:inline">{t('common.copy')}</span>
                          </>
                        )}
                      </button>

                      {confirmDeleteId === selectedNote.id ? (
                        <div className="inline-flex items-center gap-1 pl-1">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleDeleteNote(selectedNote.id)}
                            className="h-8 px-2.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {isDeleting ? t('common.loading') : t('notes.confirmDeleteBtn')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-8 px-2 rounded-md border border-zinc-200 dark:border-white/[0.08] text-xs text-text-secondary hover:text-text-primary cursor-pointer"
                          >
                            {t('common.cancel')}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(selectedNote.id)}
                          title={t('common.delete')}
                          aria-label={t('common.delete')}
                          className="h-8 w-8 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-surface dark:bg-zinc-900 hover:border-red-500/40 hover:text-red-500 text-text-secondary inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Clean Full-Width Writing Surface */}
                  <div className="flex-1 overflow-y-auto thin-scrollbar px-5 sm:px-8 md:px-12 py-6">
                    <div className="w-full max-w-none min-h-full flex flex-col">
                      {/* Linked Document / Subject Meta Line */}
                      {(selectedNote.documentTitle || selectedNote.subjectTitle) && (
                        <div className="flex items-center gap-2 flex-wrap mb-3 text-xs text-zinc-500 dark:text-zinc-400">
                          {selectedNote.subjectTitle && (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-white/[0.06] text-[11px]">
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{
                                  backgroundColor: getSubjectColor({
                                    id: selectedNote.subjectId,
                                    name: selectedNote.subjectTitle,
                                    color: selectedNote.subjectColor,
                                  }),
                                }}
                              />
                              <span>{selectedNote.subjectTitle}</span>
                            </span>
                          )}
                          {selectedNote.documentTitle && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 truncate">
                              <FileText size={12} className="text-zinc-400 shrink-0" />
                              <span className="truncate">{selectedNote.documentTitle}</span>
                            </span>
                          )}
                        </div>
                      )}

                      {/* Direct Editable Title */}
                      <input
                        ref={titleInputRef}
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        placeholder={t('notes.titlePlaceholder')}
                        maxLength={255}
                        className="w-full bg-transparent text-2xl md:text-3xl font-bold tracking-tight text-text-primary placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none pb-3 border-b border-zinc-200/70 dark:border-white/[0.06]"
                      />

                      <div className="flex flex-wrap gap-1 border-b border-slate-100 dark:border-zinc-800 py-2">
                        {[
                          ['Tiêu đề', 'Heading', '## ', ''], ['In đậm', 'Bold', '**', '**'],
                          ['In nghiêng', 'Italic', '*', '*'], ['Danh sách', 'List', '- ', ''], ['Checklist', 'Checklist', '- [ ] ', ''],
                        ].map(([vi, en, prefix, suffix]) => (
                          <button key={en} className="rounded-lg px-2 py-1 text-xs text-zinc-600 dark:text-zinc-300 hover:bg-sky-50 dark:hover:bg-zinc-800" onClick={() => {
                            const field = bodyRef.current;
                            if (!field) return;
                            const { selectionStart: start, selectionEnd: end } = field;
                            const lineBreak = !suffix && start && draftContent[start - 1] !== '\n' ? '\n' : '';
                            setDraftContent(draftContent.slice(0, start) + lineBreak + prefix + draftContent.slice(start, end) + suffix + draftContent.slice(end));
                            requestAnimationFrame(() => { field.focus(); field.setSelectionRange(start + lineBreak.length + prefix.length, end + lineBreak.length + prefix.length); });
                          }}>{lang === 'vi' ? vi : en}</button>
                        ))}
                      </div>
                      <textarea ref={bodyRef}
                        value={draftContent}
                        onChange={(e) => setDraftContent(e.target.value)}
                        placeholder={t('notes.contentPlaceholder')}
                        spellCheck={false}
                        className="flex-1 w-full min-h-[420px] pt-5 bg-transparent resize-none text-[15px] text-text-primary placeholder:text-zinc-400 dark:placeholder:text-zinc-600 leading-7 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              ) : (
                /* Empty State */
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                  <div className="w-12 h-12 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-surface dark:bg-zinc-900/60 flex items-center justify-center text-zinc-400 mb-4">
                    <NotebookPen size={22} />
                  </div>
                  <h2 className="text-base font-semibold text-text-primary">
                    {t('notes.emptyStateTitle')}
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-sm text-text-secondary max-w-sm leading-relaxed">
                    {t('notes.emptyStateDesc')}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      disabled={isCreating}
                      onClick={() => void handleCreateNote()}
                      className="h-9 px-4 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Plus size={15} />
                      <span>{t('notes.newNoteBtn')}</span>
                    </button>
                    <Link
                      href="/study"
                      className="h-9 px-4 rounded-md border border-zinc-200 dark:border-white/[0.08] bg-surface dark:bg-zinc-900 hover:bg-surface-hover text-xs sm:text-sm font-medium text-text-primary inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>{t('notes.goStudyBtn')}</span>
                      <ArrowUpRight size={14} />
                    </Link>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
