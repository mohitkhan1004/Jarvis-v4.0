import React, { useState, memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { atomDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Check, Copy, ExternalLink, Play } from 'lucide-react';
import 'katex/dist/katex.min.css';
import { CodePreviewModal } from '../modals/CodePreviewModal';

interface JarvisMarkdownRendererProps {
  content: string;
}

const CodeBlock: React.FC<{
  codeString: string;
  language: string;
  isInline: boolean;
  rest: any;
}> = memo(({ codeString, language, isInline, rest }) => {
  const [copied, setCopied] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const langLower = (language || '').toLowerCase();
  const isRunnable = ['html', 'css', 'javascript', 'js', 'typescript', 'ts', 'python', 'sql', 'svg', 'xml', 'json'].includes(langLower);

  if (isInline) {
    return (
      <code
        className="bg-zinc-800/95 text-sky-300 px-1.5 py-0.5 rounded text-sm font-mono border border-zinc-700/60 shadow-xs"
        {...rest}
      >
        {codeString}
      </code>
    );
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(codeString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const { ref: _ref, ...safeRest } = (rest || {}) as any;

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-zinc-700/60 bg-[#16171b] shadow-sm">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-zinc-800/60 border-b border-zinc-700/60">
        <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider font-mono">
          {language || 'CODE'}
        </span>
        <div className="flex items-center gap-3">
          {isRunnable && (
            <button
              onClick={() => setIsPreviewOpen(true)}
              className="flex items-center gap-1 text-[11px] text-[#00f3ff] hover:text-[#7df9ff] transition-colors cursor-pointer font-mono font-medium"
              title="Run code in sandboxed preview"
            >
              <Play size={11} className="fill-current" />
              <span>Run</span>
            </button>
          )}
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check size={13} className="text-emerald-400" />
                <span className="text-emerald-400 font-mono">Copied!</span>
              </>
            ) : (
              <>
                <Copy size={13} />
                <span className="font-mono">Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
      <div className="text-sm overflow-x-auto">
        <SyntaxHighlighter
          {...safeRest}
          children={codeString}
          style={atomDark}
          language={language}
          PreTag="div"
          customStyle={{
            margin: 0,
            padding: '0.85rem',
            background: 'transparent',
            fontSize: '13px',
          }}
        />
      </div>

      {isPreviewOpen && (
        <CodePreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          code={codeString}
          language={language}
        />
      )}
    </div>
  );
});

CodeBlock.displayName = 'CodeBlock';

const MarkdownComponents = {
  code(props: any) {
    const { children, className, node, ...rest } = props;
    const match = /language-(\w+)/.exec(className || '');
    const language = match ? match[1] : '';
    const isInline = !match && !String(children).includes('\n');
    const codeString = String(children).replace(/\n$/, '');

    return (
      <CodeBlock
        codeString={codeString}
        language={language}
        isInline={isInline}
        rest={rest}
      />
    );
  },
  table: ({ node, ...props }: any) => (
    <div className="overflow-x-auto my-3 rounded-xl border border-zinc-800">
      <table className="w-full text-sm text-left text-zinc-300" {...props} />
    </div>
  ),
  thead: ({ node, ...props }: any) => (
    <thead className="text-xs uppercase bg-zinc-800/60 text-zinc-400" {...props} />
  ),
  th: ({ node, ...props }: any) => (
    <th className="px-4 py-2.5 border-b border-zinc-800 font-semibold" {...props} />
  ),
  td: ({ node, ...props }: any) => (
    <td className="px-4 py-2 border-b border-zinc-800 bg-[#16171b]/60" {...props} />
  ),
  blockquote: ({ node, ...props }: any) => (
    <blockquote
      className="border-l-2 border-zinc-500 pl-3.5 py-1 my-3 text-zinc-400 italic bg-zinc-800/20 rounded-r-lg"
      {...props}
    />
  ),
  h1: ({ node, ...props }: any) => <h1 className="text-xl font-bold text-zinc-100 mt-5 mb-3" {...props} />,
  h2: ({ node, ...props }: any) => <h2 className="text-lg font-bold text-zinc-100 mt-4 mb-2" {...props} />,
  h3: ({ node, ...props }: any) => <h3 className="text-base font-semibold text-zinc-100 mt-3 mb-1.5" {...props} />,
  a: ({ node, href, children, ...props }: any) => {
    let domain = "";
    if (href && (href.startsWith("http://") || href.startsWith("https://"))) {
      try {
        domain = new URL(href).hostname.replace(/^www\./i, "");
      } catch (_) {
        domain = "";
      }
    }

    const textContent = String(children || "").trim();
    const isCitationOrShort = /^\[?\d+\]?$/.test(textContent) || textContent.toLowerCase().includes("source") || textContent.length <= 25;

    if (domain && isCitationOrShort) {
      const faviconUrl = `https://www.google.com/s2/favicons?sz=32&domain=${encodeURIComponent(domain)}`;
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-full bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 hover:text-white text-[11px] font-medium no-underline transition-all cursor-pointer align-baseline select-none shadow-xs group"
          title={`${textContent ? textContent + ' • ' : ''}${domain}`}
          {...props}
        >
          <img
            src={faviconUrl}
            alt=""
            className="w-3.5 h-3.5 rounded-full object-contain shrink-0"
            onError={(e) => { (e.target as HTMLElement).style.display = "none"; }}
            referrerPolicy="no-referrer"
          />
          <span className="font-mono text-[10.5px] leading-none">{textContent || domain}</span>
        </a>
      );
    }

    return (
      <a
        href={href}
        className="text-zinc-200 hover:text-white underline underline-offset-2 decoration-zinc-500 inline-flex items-center gap-0.5 font-medium"
        target="_blank"
        rel="noopener noreferrer"
        {...props}
      >
        {children}
        {domain && <ExternalLink size={11} className="inline opacity-70 ml-0.5" />}
      </a>
    );
  },
  ul: ({ node, ...props }: any) => <ul className="list-disc list-outside ml-5 space-y-1 my-2 text-zinc-300" {...props} />,
  ol: ({ node, ...props }: any) => <ol className="list-decimal list-outside ml-5 space-y-1 my-2 text-zinc-300" {...props} />,
  li: ({ node, ...props }: any) => <li className="pl-1" {...props} />,
  p: ({ node, ...props }: any) => <p className="leading-relaxed text-zinc-300 my-1.5" {...props} />,
};

export const JarvisMarkdownRenderer: React.FC<JarvisMarkdownRendererProps> = memo(({ content }) => {
  return (
    <div className="markdown-body">
      <ReactMarkdown
        children={content}
        remarkPlugins={[remarkMath, remarkGfm]}
        rehypePlugins={[rehypeKatex]}
        components={MarkdownComponents}
      />
    </div>
  );
});

JarvisMarkdownRenderer.displayName = 'JarvisMarkdownRenderer';
