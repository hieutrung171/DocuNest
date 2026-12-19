'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Copy, Check } from 'lucide-react';

interface RichTextProps {
  content: string;
  className?: string;
  invert?: boolean;
  variant?: 'default' | 'chat';
}

function extractTextFromNode(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractTextFromNode).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextFromNode(node.props.children);
  }
  return '';
}

const MarkdownCodeBlock: React.FC<{
  language?: string;
  codeText: string;
  children: React.ReactNode;
}> = ({ language, codeText, children }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeText.replace(/\n$/, ''));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="my-4 rounded-xl overflow-hidden bg-zinc-900 text-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
      <div className="px-4 py-2 bg-zinc-800/90 dark:bg-zinc-900 border-b border-white/[0.08] flex items-center justify-between gap-2 text-[11px] text-zinc-400 select-none">
        <span className="font-mono lowercase">{language || 'code'}</span>
        <button
          type="button"
          onClick={() => void handleCopyCode()}
          className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check size={12} className="text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-[13px] leading-6 font-mono text-zinc-100 thin-scrollbar">
        {children}
      </pre>
    </div>
  );
};

export const RichText: React.FC<RichTextProps> = ({
  content,
  className = '',
  invert = false,
  variant = 'default',
}) => {
  const isChat = variant === 'chat';

  return (
    <div
      className={`text-inherit break-words [&_.katex-display]:overflow-x-auto [&_.katex-display]:py-2 [&_.katex-display]:my-2 ${
        isChat ? 'text-[15px] leading-7 text-zinc-800 dark:text-zinc-200' : 'leading-relaxed'
      } ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          p: ({ children }) => (
            <p className={isChat ? 'mb-3 last:mb-0 leading-7' : 'mb-2 last:mb-0'}>
              {children}
            </p>
          ),
          h1: ({ children }) => (
            <h1
              className={
                isChat
                  ? 'text-lg font-semibold mt-5 mb-2 first:mt-0 text-zinc-900 dark:text-zinc-100'
                  : 'text-base font-bold mt-3 mb-1.5 first:mt-0'
              }
            >
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2
              className={
                isChat
                  ? 'text-base font-semibold mt-5 mb-2 first:mt-0 text-zinc-900 dark:text-zinc-100'
                  : 'text-sm font-bold mt-2.5 mb-1 first:mt-0'
              }
            >
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3
              className={
                isChat
                  ? 'text-[15px] font-semibold mt-4 mb-1.5 first:mt-0 text-zinc-900 dark:text-zinc-100'
                  : 'text-xs font-bold uppercase tracking-wide mt-2 mb-1 first:mt-0'
              }
            >
              {children}
            </h3>
          ),
          ul: ({ children }) => (
            <ul
              className={
                isChat
                  ? 'list-disc pl-5 mb-3 space-y-1.5 last:mb-0'
                  : 'list-disc pl-5 mb-2 space-y-1 last:mb-0'
              }
            >
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol
              className={
                isChat
                  ? 'list-decimal pl-5 mb-3 space-y-1.5 last:mb-0'
                  : 'list-decimal pl-5 mb-2 space-y-1 last:mb-0'
              }
            >
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className={isChat ? 'leading-7 pl-0.5' : 'leading-relaxed'}>
              {children}
            </li>
          ),
          strong: ({ children }) => (
            <strong
              className={
                invert
                  ? 'font-semibold text-white'
                  : 'font-semibold text-zinc-900 dark:text-zinc-100'
              }
            >
              {children}
            </strong>
          ),
          blockquote: ({ children }) => (
            <blockquote
              className={`border-l-2 pl-3.5 italic my-3 ${
                invert
                  ? 'border-white/50 text-white/90'
                  : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {children}
            </blockquote>
          ),
          pre: ({ children }) => {
            const child = React.Children.toArray(children)[0];
            let language: string | undefined;
            if (React.isValidElement<{ className?: string; children?: React.ReactNode }>(child)) {
              const cls = child.props.className || '';
              const match = cls.match(/language-([\w-]+)/);
              if (match) language = match[1];
            }
            const codeText = extractTextFromNode(children);
            return (
              <MarkdownCodeBlock language={language} codeText={codeText}>
                {children}
              </MarkdownCodeBlock>
            );
          },
          code: ({ className: codeClass, children }) => {
            const isBlock =
              Boolean(codeClass && codeClass.includes('language-')) ||
              extractTextFromNode(children).includes('\n');
            if (isBlock) {
              return <code className="block font-mono text-[13px] leading-6">{children}</code>;
            }
            return (
              <code
                className={`font-mono px-1.5 py-0.5 rounded ${
                  isChat ? 'text-[13px]' : 'text-[12px]'
                } ${
                  invert
                    ? 'bg-white/20 text-white'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                }`}
              >
                {children}
              </code>
            );
          },
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-xs sm:text-sm border-collapse">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-left font-semibold text-zinc-900 dark:text-zinc-100 border-b border-zinc-200 dark:border-zinc-800">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-b border-zinc-100 dark:border-white/[0.06]">
              {children}
            </td>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={
                invert
                  ? 'underline text-white'
                  : 'text-zinc-900 dark:text-zinc-100 underline underline-offset-2 hover:text-zinc-600 dark:hover:text-zinc-300 font-medium'
              }
            >
              {children}
            </a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
