'use client';

import { useEffect } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import Placeholder from '@tiptap/extension-placeholder';
import { Markdown } from '@tiptap/markdown';
import { TableKit } from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import { Bold, CheckCircle2, Italic, List, ListOrdered, Underline } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import styles from './NoteEditor.module.css';

const ChecklistItem = TaskItem.extend({
  addKeyboardShortcuts() {
    const shortcuts = this.parent?.();
    return {
      ...shortcuts,
      Enter: () => {
        const { empty, $from } = this.editor.state.selection;
        if (!$from.depth || $from.node(-1).type.name !== this.name) return false;
        if (empty && !$from.parent.content.size && $from.node(-1).childCount === 1) {
          return this.editor.commands.liftListItem(this.name);
        }
        return this.editor.commands.splitListItem(this.name);
      },
    };
  },
});

type Props = {
  initialContent: string;
  onChange: (markdown: string) => void;
  disabled?: boolean;
  titleFirst?: boolean;
};

const formats = [
  ['heading', 'Tiêu đề', 'Heading', null],
  ['bold', 'In đậm', 'Bold', Bold],
  ['italic', 'In nghiêng', 'Italic', Italic],
  ['underline', 'Gạch chân', 'Underline', Underline],
  ['bulletList', 'Danh sách gạch đầu dòng', 'Bulleted list', List],
  ['orderedList', 'Danh sách đánh số', 'Numbered list', ListOrdered],
  ['taskList', 'Danh sách kiểm tra', 'Checklist', CheckCircle2],
] as const;

export function NoteEditor({ initialContent, onChange, disabled = false, titleFirst }: Props) {
  const { lang, t } = useLanguage();
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      TableKit,
      Image.configure({ inline: true, HTMLAttributes: { referrerpolicy: 'no-referrer' } }),
      TaskList,
      ChecklistItem.configure({ nested: true }),
      Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
      Placeholder.configure({ placeholder: t('notes.contentPlaceholder').split('\n')[0] }),
    ],
    editable: !disabled,
    content: initialContent,
    contentType: 'markdown',
    editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': t('nav.notes') } },
    onUpdate: ({ editor }) => onChange(editor.getMarkdown()),
  });
  const active = useEditorState({
    editor,
    selector: ({ editor }) => formats.map(([name]) => editor?.isActive(name)),
  });

  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [editor, disabled]);

  if (!editor) return null;
  const commands = {
    heading: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    bold: () => editor.chain().focus().toggleBold().run(),
    italic: () => editor.chain().focus().toggleItalic().run(),
    underline: () => editor.chain().focus().toggleUnderline().run(),
    bulletList: () => editor.chain().focus().toggleBulletList().run(),
    orderedList: () => editor.chain().focus().toggleOrderedList().run(),
    taskList: () => editor.chain().focus().toggleTaskList().run(),
  };

  return (
    <div className="flex flex-1 flex-col min-w-0">
      <div role="group" aria-label={lang === 'vi' ? 'Định dạng' : 'Formatting'}
        className="sticky top-0 z-10 flex h-9 shrink-0 items-center gap-1 overflow-x-auto border-b border-slate-100 bg-white px-2 dark:border-zinc-800/80 dark:bg-zinc-900">
        {formats.map(([name, vi, en, Icon], index) => (
          <button type="button" key={name} disabled={disabled} title={lang === 'vi' ? vi : en}
            aria-label={lang === 'vi' ? vi : en} aria-pressed={!!active?.[index]}
            onMouseDown={event => event.preventDefault()} onClick={commands[name]}
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-sm font-semibold text-zinc-600 hover:bg-zinc-100 aria-pressed:bg-amber-50 aria-pressed:text-amber-600 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:aria-pressed:bg-amber-500/15 dark:aria-pressed:text-amber-400">
            {Icon ? <Icon size={16} /> : 'Aa'}
          </button>
        ))}
      </div>
      <EditorContent editor={editor} data-title-first={titleFirst}
        className={styles.canvas + ' flex flex-1 flex-col text-[15px] leading-relaxed text-zinc-900 dark:text-zinc-100'} />
    </div>
  );
}
