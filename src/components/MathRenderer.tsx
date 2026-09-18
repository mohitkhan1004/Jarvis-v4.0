import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { atomDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Check, Copy, Play } from 'lucide-react';
import 'katex/dist/katex.min.css';
import { InteractiveSortableTable } from "./InteractiveSortableTable";
import mermaid from "mermaid";

interface MathRendererProps {
  text: string;
  onRunCode?: (code: string, language: string) => void;
  isLight?: boolean;
}

// Mermaid component (kept for compatibility)
const Mermaid = ({ chart }: { chart: string }) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  
  React.useEffect(() => {
    if (containerRef.current) {
      mermaid.render(`mermaid-${Math.random().toString(36).substr(2, 9)}`, chart).then(({ svg }) => {
        if (containerRef.current) {
          containerRef.current.innerHTML = svg;
        }
      }).catch(e => console.error("Mermaid render error", e));
    }
  }, [chart]);

  return <div ref={containerRef} className="my-4 p-4 rounded-xl border border-cyan-500/20 bg-[#030612]/80 overflow-x-auto flex justify-center" />;
};

export const MathRenderer: React.FC<MathRendererProps> = ({ text, onRunCode, isLight }) => {
  if (!text) return null;

  return (
    <div className={`markdown-body ${isLight ? 'light-theme' : ''}`}>
      <ReactMarkdown
        children={text}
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
                  className={isLight 
                    ? "px-1.5 py-0.5 mx-0.5 border border-slate-200 bg-slate-50 text-slate-800 rounded font-mono text-[10.5px] font-semibold break-all"
                    : "px-1.5 py-0.5 mx-0.5 border border-cyan-500/15 bg-cyan-500/5 text-[#00f3ff] rounded font-mono text-[10.5px] font-semibold break-all"}
                  {...rest}
                >
                  {children}
                </code>
              );
            }

            if (language === 'mermaid') {
              return <Mermaid chart={codeString} />;
            }

            const [copied, setCopied] = useState(false);

            const handleCopy = () => {
              navigator.clipboard.writeText(codeString);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            };

            return (
              <div className={`my-4 rounded-xl overflow-hidden border ${isLight ? 'border-slate-200 shadow-sm' : 'border-slate-800 shadow-xl bg-[#0b101b]'}`}>
                <div className={`flex items-center justify-between px-4 py-2 border-b ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                  <span className={`text-[10px] font-bold tracking-widest uppercase ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    {language || 'CODE'}
                  </span>
                  <div className="flex items-center gap-2">
                    {onRunCode && ['javascript', 'js', 'typescript', 'ts', 'html', 'python'].includes(language.toLowerCase()) && (
                      <button
                        onClick={() => onRunCode(codeString, language)}
                        className={`flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-md transition-colors ${
                          isLight 
                            ? 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200' 
                            : 'text-[#00f3ff] bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/20'
                        }`}
                      >
                        <Play size={10} />
                        Run
                      </button>
                    )}
                    <button
                      onClick={handleCopy}
                      className={`flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-md transition-colors ${
                        isLight
                          ? 'text-slate-500 hover:text-slate-700 bg-slate-100 hover:bg-slate-200'
                          : 'text-slate-400 hover:text-cyan-400 bg-slate-800 hover:bg-slate-700'
                      }`}
                    >
                      {copied ? (
                        <>
                          <Check size={10} className="text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy size={10} />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="text-[12.5px] leading-relaxed">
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
                          padding: '1.25rem',
                          background: isLight ? '#f8fafc' : 'transparent',
                        }}
                      />
                    );
                  })()}
                </div>
              </div>
            );
          },
          table: ({ node, ...props }) => {
            return (
              <InteractiveSortableTable isLight={isLight}>
                <table className={`w-full text-xs text-left ${isLight ? 'text-slate-700' : 'text-slate-300'}`} {...props} />
              </InteractiveSortableTable>
            );
          },
          thead: ({ node, ...props }) => (
            <thead className={`text-[10px] uppercase tracking-wider font-bold ${isLight ? 'bg-slate-100 text-slate-600' : 'bg-slate-900/80 text-cyan-500'}`} {...props} />
          ),
          th: ({ node, ...props }) => (
            <th className={`px-4 py-3 border-b ${isLight ? 'border-slate-200' : 'border-slate-800'}`} {...props} />
          ),
          td: ({ node, ...props }) => (
            <td className={`px-4 py-2 border-b ${isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-[#030612]/30'}`} {...props} />
          ),
          blockquote: ({ node, ...props }) => (
            <blockquote
              className={`border-l-4 pl-4 py-1.5 my-4 rounded-r-lg italic text-[13px] ${
                isLight 
                  ? 'border-slate-400 text-slate-600 bg-slate-50' 
                  : 'border-cyan-500/50 text-slate-300 bg-cyan-950/10'
              }`}
              {...props}
            />
          ),
          h1: ({ node, ...props }) => <h1 className={`text-base font-bold tracking-tight mt-5 mb-3 pb-1 border-b ${isLight ? 'text-slate-900 border-slate-200' : 'text-white border-zinc-800/60'}`} {...props} />,
          h2: ({ node, ...props }) => <h2 className={`text-sm font-bold tracking-tight mt-4 mb-2 ${isLight ? 'text-slate-900' : 'text-white'}`} {...props} />,
          h3: ({ node, ...props }) => <h3 className={`text-xs font-semibold mt-3 mb-1.5 ${isLight ? 'text-slate-800' : 'text-cyan-300'}`} {...props} />,
          a: ({ node, ...props }) => (
            <a 
              className={`underline underline-offset-4 font-semibold transition-all ${isLight ? 'text-sky-600 hover:text-sky-800' : 'text-[#00f3ff] hover:text-cyan-200 decoration-cyan-500/30'}`} 
              target="_blank" 
              rel="noopener noreferrer" 
              {...props} 
            />
          ),
          ul: ({ node, ...props }) => <ul className={`list-disc list-outside ml-5 space-y-1 my-3 text-[13px] ${isLight ? 'text-slate-800' : 'text-slate-200'}`} {...props} />,
          ol: ({ node, ...props }) => <ol className={`list-decimal list-outside ml-5 space-y-1 my-3 text-[13px] ${isLight ? 'text-slate-800' : 'text-slate-200'}`} {...props} />,
          li: ({ node, ...props }) => {
            const hasTaskInput = node?.children?.some(c => c.type === 'element' && c.tagName === 'input' && c.properties?.type === 'checkbox');
            if (hasTaskInput) {
              return <li className={`list-none -ml-5 text-[13px] flex items-start gap-2 ${isLight ? 'text-slate-800' : 'text-slate-200'}`} {...props} />;
            }
            return <li className="pl-1 leading-relaxed" {...props} />;
          },
          input: ({ node, ...props }) => {
            if (props.type === 'checkbox') {
              return <input type="checkbox" readOnly className={`mt-1 h-3.5 w-3.5 rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-cyan-500 transition-colors inline-block align-middle shrink-0`} {...props} />;
            }
            return <input {...props} />;
          },
          p: ({ node, ...props }) => <p className={`leading-relaxed text-[13px] my-2 last:mb-0 ${isLight ? 'text-slate-800' : 'text-slate-200'}`} {...props} />,
        }}
      />
    </div>
  );
};

export const renderMathAndRichStyles = (
  text: string, 
  __undefined ?: boolean, 
  onRunCode?: (code: string, language: string) => void,
  isLight?: boolean
): React.ReactNode => {
  return <MathRenderer text={text} onRunCode={onRunCode} isLight={isLight} />;
};
