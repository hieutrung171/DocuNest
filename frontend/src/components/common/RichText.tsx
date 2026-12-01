'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

interface RichTextProps {
  content: string;
  className?: string;
  invert?: boolean;
}

export const RichText: React.FC<RichTextProps> = ({
  content,
  className = '',
  invert = false,
}) => {
  return (
    <div
      className={`text-inherit leading-relaxed break-words [&_.katex-display]:overflow-x-auto [&_.katex-display]:py-1.5 [&_.katex-display]:my-1.5 ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
          h1: ({ children }) => (
            <h1 className="text-base font-bold mt-3 mb-1.5 first:mt-0">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-sm font-bold mt-2.5 mb-1 first:mt-0">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-xs font-bold uppercase tracking-wide mt-2 mb-1 first:mt-0">
              {children}
            </h3>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 mb-2 space-y-1 last:mb-0">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 mb-2 space-y-1 last:mb-0">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => (
            <strong className={invert ? 'font-bold text-white' : 'font-semibold text-text-primary'}>
              {children}
            </strong>
          ),
          blockquote: ({ children }) => (
            <blockquote
              className={`border-l-2 pl-3 italic my-2 ${
                invert
                  ? 'border-white/50 text-white/90'
                  : 'border-primary-400 text-text-secondary'
              }`}
            >
              {children}
            </blockquote>
          ),
          code: ({ className: codeClass, children }) => {
            const isBlock = Boolean(codeClass && codeClass.includes('language-'));
            if (isBlock) {
              return (
                <code className="block font-mono text-[11px] leading-relaxed">
                  {children}
                </code>
              );
            }
            return (
              <code
                className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${
                  invert
                    ? 'bg-white/20 text-white'
                    : 'bg-surface border border-border-default text-primary-700 dark:text-primary-300'
                }`}
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => (
            <pre className="my-2 p-3 rounded-xl bg-slate-900 text-slate-100 overflow-x-auto text-[11px] font-mono border border-slate-800">
              {children}
            </pre>
          ),
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-lg border border-border-default">
              <table className="w-full text-xs border-collapse">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="bg-surface px-2.5 py-1.5 text-left font-semibold border-b border-border-default">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-2.5 py-1.5 border-b border-border-subtle">{children}</td>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={
                invert ? 'underline text-white' : 'text-primary hover:underline font-medium'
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
