import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { atomDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Check, Copy } from 'lucide-react';
import 'katex/dist/katex.min.css';

interface JarvisMarkdownRendererProps {
  content: string;
}

export const JarvisMarkdownRenderer: React.FC<JarvisMarkdownRendererProps> = ({ content }) => {
  return (
    <div className="markdown-body">
      <ReactMarkdown
        children={content}
        remarkPlugins={[remarkMath, remarkGfm]}
        rehypePlugins={[rehypeKatex]}
        components={{
          code(props) {
            const { children, className, node, ...rest } = props;
            const match = /language-(\w+)/.exec(className || '');
            const language = match ? match[1] : '';
            const isInline = !match && !String(children).includes('\n');
            const codeString = String(children).replace(/\n$/, '');

            if (isInline) {
              return (
                <code
                  className="bg-slate-800/80 text-cyan-300 px-1.5 py-0.5 rounded text-sm font-mono border border-slate-700/50"
                  {...rest}
                >
                  {children}
                </code>
              );
            }

            const [copied, setCopied] = useState(false);

            const handleCopy = () => {
              navigator.clipboard.writeText(codeString);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            };

            return (
              <div className="my-4 rounded-xl overflow-hidden border border-slate-700/50 bg-[#0b101b] shadow-xl">
                <div className="flex items-center justify-between px-4 py-2 bg-slate-800/40 border-b border-slate-700/50">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    {language || 'CODE'}
                  </span>
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-cyan-400 transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check size={14} className="text-emerald-400" />
                        <span className="text-emerald-400">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="text-sm">
                  {(() => {
                    const { ref: _ref, ...safeRest } = (rest || {}) as any;
                    return (
                      <SyntaxHighlighter
                        {...safeRest}
                        children={codeString}
                        style={atomDark}
                        language={language}
                        PreTag="div"
                        customStyle={{
                          margin: 0,
                          padding: '1rem',
                          background: 'transparent',
                        }}
                      />
                    );
                  })()}
                </div>
              </div>
            );
          },
          table: ({ node, ...props }) => (
            <div className="overflow-x-auto my-4 rounded-xl border border-slate-700/50">
              <table className="w-full text-sm text-left text-slate-300" {...props} />
            </div>
          ),
          thead: ({ node, ...props }) => (
            <thead className="text-xs uppercase bg-slate-800/50 text-slate-400" {...props} />
          ),
          th: ({ node, ...props }) => (
            <th className="px-6 py-3 border-b border-slate-700/50 font-semibold" {...props} />
          ),
          td: ({ node, ...props }) => (
            <td className="px-6 py-3 border-b border-slate-700/50 bg-[#0b101b]/50" {...props} />
          ),
          blockquote: ({ node, ...props }) => (
            <blockquote
              className="border-l-2 border-cyan-500/50 pl-4 py-1 my-4 text-slate-400 italic bg-cyan-950/10 rounded-r-lg"
              {...props}
            />
          ),
          h1: ({ node, ...props }) => <h1 className="text-2xl font-bold text-white mt-6 mb-4" {...props} />,
          h2: ({ node, ...props }) => <h2 className="text-xl font-bold text-white mt-5 mb-3" {...props} />,
          h3: ({ node, ...props }) => <h3 className="text-lg font-semibold text-white mt-4 mb-2" {...props} />,
          a: ({ node, ...props }) => (
            <a className="text-cyan-400 hover:text-cyan-300 underline underline-offset-2 decoration-cyan-400/30" target="_blank" rel="noopener noreferrer" {...props} />
          ),
          ul: ({ node, ...props }) => <ul className="list-disc list-outside ml-5 space-y-1 my-3 text-slate-300" {...props} />,
          ol: ({ node, ...props }) => <ol className="list-decimal list-outside ml-5 space-y-1 my-3 text-slate-300" {...props} />,
          li: ({ node, ...props }) => <li className="pl-1" {...props} />,
          p: ({ node, ...props }) => <p className="leading-relaxed text-slate-300 my-2" {...props} />,
        }}
      />
    </div>
  );
};
