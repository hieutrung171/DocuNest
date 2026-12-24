import { useEffect, useReducer, useRef } from 'react';
import { notesApi } from '@/lib/api';
import type { Note } from '@/types';

type Draft = {
  documentId: string | null;
  title: string;
  content: string;
  saved: string;
  note?: Note;
  touched: boolean;
  timer?: number;
  writing?: Promise<void>;
  status: 'loading' | 'saved' | 'saving' | 'error';
};

export function useSessionNotes(active: boolean, documentId: string | null, title: string) {
  const drafts = useRef(new Map<string, Draft>());
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const key = documentId ?? 'general';
  const draft = drafts.current.get(key);

  useEffect(() => {
    if (!active || drafts.current.has(key)) return;
    const entry: Draft = { documentId, title, content: '', saved: '', touched: false, status: 'loading' };
    drafts.current.set(key, entry);
    async function load() {
      try {
        const note = documentId ? (await notesApi.list({ documentId }))[0] : undefined;
        entry.note = note;
        entry.content = entry.saved = note?.content ?? '';
        entry.status = 'saved';
      } catch {
        entry.status = 'error';
      }
      refresh();
    }
    void load();
  }, [active, key, documentId, title]);

  async function save(entry: Draft) {
    clearTimeout(entry.timer);
    if (entry.writing) return entry.writing;
    entry.writing = (async () => {
      while (entry.content !== entry.saved) {
        const content = entry.content;
        entry.note = entry.note
          ? await notesApi.update(entry.note.id, { content })
          : await notesApi.create({ content, title: entry.title, documentId: entry.documentId, upsertByDocument: Boolean(entry.documentId) });
        entry.saved = content;
        entry.touched = true;
      }
      entry.status = 'saved';
    })().catch((error) => {
      entry.status = 'error';
      throw error;
    }).finally(() => { entry.writing = undefined; refresh(); });
    return entry.writing;
  }

  function edit(content: string) {
    if (!draft) return;
    draft.content = content;
    draft.status = 'saving';
    clearTimeout(draft.timer);
    draft.timer = window.setTimeout(() => void save(draft).catch(() => {}), 800);
    refresh();
  }
  return {
    draft, edit,
    reset: () => drafts.current.clear(),
    flush: () => Promise.all(Array.from(drafts.current.values()).filter(entry => entry.writing || entry.saved !== entry.content).map(save)),
    records: Array.from(drafts.current.values()).flatMap(entry => entry.touched && entry.note ? [entry.note] : []),
  };
}
