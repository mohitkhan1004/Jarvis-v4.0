import React, { useState, useEffect, useMemo, memo } from "react";
import { motion } from "motion/react";
import { FileText, Download, ExternalLink } from "lucide-react";
import { ThoughtProcessCard } from "../ThoughtProcessCard";
import { JarvisMarkdownRenderer } from "./JarvisMarkdownRenderer";
import { InteractivePDFCard, HTMLPDFCard } from "../InteractivePDFCard";
import { YouTubeSearchEnhancedCard, BrowserSearchEnhancedCard } from "../MediaAnalysisCards";
import { annotatePdf } from "../../utils/pdfAnnotator";

export interface ChatMessageContentProps {
  text: string;
  sender?: string;
  latestPdfUrl?: string | null;
  isTypingActive?: boolean;
  onTypingComplete?: () => void;
  generatedFile?: {
    id: string;
    format: "pdf";
    title: string;
    content: string;
    createdAt: number;
  };
}

export interface ExtractedSource {
  id: string;
  label: string;
  url: string;
  engine: string;
}

export function parseMessageAndSources(rawText: string) {
  const sources: ExtractedSource[] = [];
  if (!rawText) return { mainText: "", sources };

  const lines = rawText.split("\n");
  const filteredLines: string[] = [];

  for (let line of lines) {
    const trimmed = line.trim();
    
    // Skip reference headers completely
    if (
      trimmed.toLowerCase().includes("web search sources:") || 
      trimmed.toLowerCase() === "sources:" ||
      trimmed.toLowerCase() === "**sources:**" ||
      trimmed.toLowerCase() === "*sources:*"
    ) {
      continue;
    }

    // Match bulleted or raw google source formats with markdown links
    const sourceMatch = trimmed.match(/^[*•+-]?\s*\*?_?\*?Source\s*\(([^)]+)\)\*?_?\*?:?\s*\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/i);
    if (sourceMatch) {
      const engine = sourceMatch[1].trim();
      const label = sourceMatch[2].trim();
      const url = sourceMatch[3].trim();
      sources.push({
        id: `${label}-${url}-${sources.length}`,
        label,
        url,
        engine
      });
      continue;
    }

    const directMatch = trimmed.match(/^[*•+-]?\s*\*?_?\*?Source\*?_?\*?:\s*\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/i);
    if (directMatch) {
      const label = directMatch[1].trim();
      const url = directMatch[2].trim();
      sources.push({
        id: `${label}-${url}-${sources.length}`,
        label,
        url,
        engine: "Web Search"
      });
      continue;
    }

    // Match plain text "Source: DuckDuckGo & Weather Index" or "*Source: ...*"
    const plainSourceMatch = trimmed.match(/^[*_~`]*Source\*?_?\*?:\s*(.+?)[*_~`]*$/i);
    if (plainSourceMatch) {
      const rawLabel = plainSourceMatch[1].replace(/[*_~`]/g, "").trim();
      if (rawLabel) {
        sources.push({
          id: `plain-src-${sources.length}`,
          label: rawLabel,
          url: `https://duckduckgo.com/?q=${encodeURIComponent(rawLabel)}`,
          engine: rawLabel.includes("Wikipedia") ? "Wikipedia" : "Web Search"
        });
      }
      continue;
    }

    filteredLines.push(line);
  }

  const mainText = filteredLines.join("\n").trim();
  return { mainText, sources };
}

export function SourcesReferenceGrid({ sources }: { sources: ExtractedSource[] }) {
  if (sources.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3 }}
      className="mt-4 pt-3.5 border-t border-[#00f3ff]/20"
    >
      <div className="flex items-center gap-2 mb-2.5">
        <span className="w-2 h-2 rounded-full bg-[#00f3ff] animate-ping will-change-transform" />
        <span className="text-[10px] font-mono tracking-widest text-[#00f3ff] uppercase font-bold flex items-center gap-1.5">
          🌐 INTEL RETRIEVAL RADAR // {sources.length} VERIFIED SOURCES
        </span>
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {sources.map((source, index) => {
          let hostname = "";
          try {
            hostname = new URL(source.url).hostname;
          } catch (_) {
            hostname = source.label;
          }

          const cleanHostname = hostname.replace(/^www\./i, "");
          const faviconUrl = `https://www.google.com/s2/favicons?sz=64&domain=${cleanHostname}`;

          return (
            <motion.a
              key={source.id}
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="group flex items-center gap-3 p-2.5 rounded-xl border border-[#00f3ff]/20 bg-[#03091e]/70 hover:bg-[#00f3ff]/10 hover:border-[#00f3ff]/50 text-slate-300 hover:text-white transition-all shadow-md cursor-pointer backdrop-blur-md"
            >
              <div className="w-7 h-7 rounded-lg bg-black/60 border border-[#00f3ff]/30 flex items-center justify-center p-1 group-hover:border-[#00f3ff] shrink-0">
                <img
                  src={faviconUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={(e) => { (e.target as HTMLElement).style.display = "none"; }}
                  className="w-4 h-4 object-contain rounded-xs"
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-bold truncate tracking-wide text-slate-200 group-hover:text-[#00f3ff]">
                  {source.label}
                </div>
                <div className="text-[8.5px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5 truncate uppercase">
                  <span className="px-1 py-0.2 rounded bg-[#00f3ff]/15 border border-[#00f3ff]/30 text-[#00f3ff] scale-90 origin-left font-bold">
                    {source.engine}
                  </span>
                  <span className="truncate">{cleanHostname}</span>
                </div>
              </div>

              <ExternalLink size={13} className="text-slate-500 group-hover:text-[#00f3ff] transition-colors shrink-0 mr-1" />
            </motion.a>
          );
        })}
      </div>
    </motion.div>
  );
}

export function tryRepairAndParseJson(jsonStr: string): any {
  let str = jsonStr.trim();
  
  // 1. Direct parse
  try {
    return JSON.parse(str);
  } catch (_) {}

  // 2. Pre-clean control characters and backslashes
  try {
    let inString = false;
    let result = "";
    for (let i = 0; i < str.length; i++) {
      const char = str[i];
      if (char === '"' && (i === 0 || str[i - 1] !== '\\')) {
        inString = !inString;
        result += char;
      } else if (inString) {
        if (char === '\n') {
          result += '\\n';
        } else if (char === '\r') {
          result += '\\r';
        } else if (char === '\t') {
          result += '\\t';
        } else {
          result += char;
        }
      } else {
        result += char;
      }
    }
    str = result;
  } catch (_) {}

  // 3. Remove trailing commas before closing symbols
  str = str.replace(/,\s*([}\]])/g, "$1");

  try {
    return JSON.parse(str);
  } catch (_) {}

  // 4. Handle truncated or cut-off JSON (missing closing braces/brackets)
  try {
    let inString = false;
    let escape = false;
    const stack: ("{" | "[")[] = [];
    let cleaned = "";

    for (let i = 0; i < str.length; i++) {
      const char = str[i];
      if (escape) {
        escape = false;
        cleaned += char;
        continue;
      }

      if (char === '\\') {
        escape = true;
        cleaned += char;
        continue;
      }

      if (char === '"') {
        inString = !inString;
        cleaned += char;
        continue;
      }

      if (inString) {
        cleaned += char;
        continue;
      }

      if (char === '{') {
        stack.push('{');
      } else if (char === '[') {
        stack.push('[');
      } else if (char === '}') {
        if (stack[stack.length - 1] === '{') {
          stack.pop();
        }
      } else if (char === ']') {
        if (stack[stack.length - 1] === '[') {
          stack.pop();
        }
      }
      cleaned += char;
    }

    if (inString) {
      cleaned += '"';
    }

    for (let j = stack.length - 1; j >= 0; j--) {
      const open = stack[j];
      if (open === '{') {
        cleaned += '}';
      } else if (open === '[') {
        cleaned += ']';
      }
    }

    cleaned = cleaned.trim().replace(/,(\s*[}\]])/g, "$1").replace(/,\s*$/, "");

    try {
      return JSON.parse(cleaned);
    } catch (_) {
      // 5. Aggressive regex fallback
      const titleMatch = str.match(/"title"\s*:\s*"([^"]+)"/);
      const subjectMatch = str.match(/"subject"\s*:\s*"([^"]+)"/);
      const descMatch = str.match(/"description"\s*:\s*"([^"]+)"/);

      const sectionsList: any[] = [];
      const sectionBlocks = str.split(/\{\s*"heading"/g);
      if (sectionBlocks.length > 1) {
        for (let i = 1; i < sectionBlocks.length; i++) {
          const s = sectionBlocks[i];
          const headingM = s.match(/^\s*:\s*"([^"]+)"/);
          const contentM = s.match(/"content"\s*:\s*"([^"]+)"/);
          
          const bullets: string[] = [];
          const bulletBlock = s.match(/"bulletPoints"\s*:\s*\[([\s\S]*?)\]/);
          if (bulletBlock) {
            const matchesObj = bulletBlock[1].match(/"([^"]+)"/g);
            if (matchesObj) {
              matchesObj.forEach(m => bullets.push(m.replace(/"/g, "")));
            }
          }

          if (headingM || contentM) {
            sectionsList.push({
              heading: headingM ? headingM[1] : `Section ${i}`,
              content: contentM ? contentM[1] : "",
              bulletPoints: bullets
            });
          }
        }
      }

      if (titleMatch || subjectMatch || sectionsList.length > 0) {
        return {
          title: titleMatch ? titleMatch[1] : "Generated PDF Notes",
          subject: subjectMatch ? subjectMatch[1] : "General Study",
          author: "JARVIS OS",
          description: descMatch ? descMatch[1] : "",
          sections: sectionsList
        };
      }
    }
  } catch (err) {
    console.error("PDF bracket repair fail:", err);
  }

  return null;
}

export function extractAnnotatePdfToken(text: string): { cleanedText: string; annotateTargets: any[] | null } {
  const tokenPrefix = "[ANNOTATE_PDF:";
  const startIndex = text.indexOf(tokenPrefix);
  if (startIndex === -1) {
    return { cleanedText: text, annotateTargets: null };
  }

  let bracketCount = 0;
  let endIndex = -1;
  const len = text.length;

  for (let i = startIndex; i < len; i++) {
    const char = text[i];
    if (char === '[') bracketCount++;
    else if (char === ']') {
      bracketCount--;
      if (bracketCount === 0) {
        endIndex = i;
        break;
      }
    }
  }

  if (endIndex === -1) endIndex = len - 1;

  const tokenContent = text.substring(startIndex + tokenPrefix.length, endIndex).trim();
  const fullToken = text.substring(startIndex, endIndex + 1);
  const cleanedText = text.replace(fullToken, "").trim();

  let annotateTargets = null;
  try {
    let cleanContent = tokenContent.trim();
    if (cleanContent.startsWith('```json')) cleanContent = cleanContent.replace(/^```json/, '');
    else if (cleanContent.startsWith('```')) cleanContent = cleanContent.replace(/^```/, '');
    if (cleanContent.endsWith('```')) cleanContent = cleanContent.replace(/```$/, '');
    cleanContent = cleanContent.trim();
    annotateTargets = JSON.parse(cleanContent);
  } catch (err) {
    console.error("Failed to parse ANNOTATE_PDF token JSON:", tokenContent);
  }

  return { cleanedText, annotateTargets };
}

export function extractGeneratePdfToken(text: string): { cleanedText: string; pdfData: any; pdfHtml: string | null; rawJson: string | null } {
  const tokenPrefix = "[GENERATE_PDF:";
  const startIndex = text.indexOf(tokenPrefix);
  if (startIndex === -1) {
    return { cleanedText: text, pdfData: null, pdfHtml: null, rawJson: null };
  }
  console.warn("[Legacy Marker Fallback Used] Parsing text marker [GENERATE_PDF:] instead of native tool call.");

  let bracketCount = 0;
  let endIndex = -1;
  const len = text.length;

  for (let i = startIndex; i < len; i++) {
    const char = text[i];
    if (char === '[') {
      bracketCount++;
    } else if (char === ']') {
      bracketCount--;
      if (bracketCount === 0) {
        endIndex = i;
        break;
      }
    }
  }

  if (endIndex === -1) {
    endIndex = len - 1;
  }

  const tokenContent = text.substring(startIndex + tokenPrefix.length, endIndex).trim();
  const fullToken = text.substring(startIndex, endIndex + 1);
  const cleanedText = text.replace(fullToken, "").trim();

  let pdfData = null;
  let pdfHtml = null;
  
  if (tokenContent.startsWith("<") || tokenContent.includes("<!DOCTYPE html>") || tokenContent.includes("<html")) {
    pdfHtml = tokenContent;
  } else {
    try {
      pdfData = JSON.parse(tokenContent);
    } catch (err) {
      pdfData = tryRepairAndParseJson(tokenContent);
    }
  }

  return { cleanedText, pdfData, pdfHtml, rawJson: tokenContent };
}

export function YouTubeSearchEnhancedCardWrapper({ query }: { query: string }) {
  const [isDismissed, setIsDismissed] = useState(false);
  if (isDismissed) return null;
  return <YouTubeSearchEnhancedCard query={query} onDismiss={() => setIsDismissed(true)} />;
}

export function InteractiveBrowserCard({ url, title }: { url: string; title?: string }) {
  const [isDismissed, setIsDismissed] = useState(false);
  if (isDismissed) return null;
  return <BrowserSearchEnhancedCard url={url} title={title} onDismiss={() => setIsDismissed(true)} />;
}

export function AnnotatedPDFCard({ pdfBase64, count }: { pdfBase64: string, count: number }) {
  return (
    <div className="my-4 border border-yellow-500/30 rounded-xl overflow-hidden bg-slate-900/40 shadow-xl max-w-sm">
      <div className="bg-yellow-500/10 px-4 py-3 border-b border-yellow-500/20 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText size={18} className="text-yellow-400" />
          <span className="font-semibold text-yellow-100 text-sm">Annotated PDF Ready</span>
        </div>
        <span className="bg-yellow-500/20 text-yellow-300 text-xs px-2 py-0.5 rounded-full border border-yellow-500/30">
          {count} items marked
        </span>
      </div>
      <div className="p-4">
        <a 
          href={pdfBase64} 
          download={`Annotated_Document_${Date.now()}.pdf`}
          className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-yellow-600 to-amber-600 hover:from-yellow-500 hover:to-amber-500 text-white py-2.5 px-4 rounded-lg font-medium transition-all shadow-md active:scale-95"
        >
          <Download size={16} />
          Download Highlighted PDF
        </a>
      </div>
    </div>
  );
}

export const ChatMessageContent = memo(function ChatMessageContent({ 
  text, 
  isTypingActive, 
  onTypingComplete, 
  sender: _sender,
  latestPdfUrl,
  generatedFile,
}: ChatMessageContentProps) {
  const { mainText, sources } = useMemo(() => parseMessageAndSources(text), [text]);
  const [displayedText, setDisplayedText] = useState(() => isTypingActive ? "" : mainText);

  useEffect(() => {
    if (!isTypingActive) {
      setDisplayedText(mainText);
      return;
    }

    const totalLen = mainText.length;
    if (totalLen === 0) {
      onTypingComplete?.();
      return;
    }

    // Dynamic typing speed optimized for 30ms tick (~33fps) to conserve CPU
    const targetDuration = Math.min(1200, Math.max(400, totalLen * 2.5));
    const tickInterval = 30;
    const totalTicks = Math.max(1, Math.round(targetDuration / tickInterval));
    const charsPerTick = Math.max(1, Math.ceil(totalLen / totalTicks));

    let currentLength = 0;
    const timer = setInterval(() => {
      currentLength += charsPerTick;
      if (currentLength >= totalLen) {
        setDisplayedText(mainText);
        clearInterval(timer);
        onTypingComplete?.();
      } else {
        let sub = mainText.substring(0, currentLength);
        
        // Auto-close markdown blocks so rendering doesn't break while streaming
        const codeBlockCount = (sub.match(/```/g) || []).length;
        if (codeBlockCount % 2 !== 0) {
          sub += "\n```";
        }
        
        const blockMathCount = (sub.match(/\$\$/g) || []).length;
        if (blockMathCount % 2 !== 0) {
          sub += "\n$$";
        } else {
          const withoutBlockMath = sub.replace(/\$\$/g, "");
          const withoutEscapedDollars = withoutBlockMath.replace(/\\\$/g, "");
          const singleDollarCount = (withoutEscapedDollars.match(/\$/g) || []).length;
          if (singleDollarCount % 2 !== 0) {
            sub += "$";
          }
        }

        const latexBlockOpenCount = (sub.match(/\\\[/g) || []).length;
        const latexBlockCloseCount = (sub.match(/\\\]/g) || []).length;
        if (latexBlockOpenCount > latexBlockCloseCount) {
          sub += "\\]";
        }

        const latexInlineOpenCount = (sub.match(/\\\(/g) || []).length;
        const latexInlineCloseCount = (sub.match(/\\\)/g) || []).length;
        if (latexInlineOpenCount > latexInlineCloseCount) {
          sub += "\\)";
        }
        
        const thinkOpen = (sub.match(/<think>/gi) || []).length;
        const thinkClose = (sub.match(/<\/think>/gi) || []).length;
        if (thinkOpen > thinkClose) {
          sub += "\n</think>";
        }

        setDisplayedText(sub);
      }
    }, tickInterval);

    return () => clearInterval(timer);
  }, [mainText, isTypingActive, onTypingComplete]);

  // Strip any partially typed bracket commands from displaying during active typing
  let sanitizedDisplayedText = displayedText;
  if (isTypingActive) {
    const extracted = extractGeneratePdfToken(sanitizedDisplayedText);
    sanitizedDisplayedText = extracted.cleanedText;
    sanitizedDisplayedText = sanitizedDisplayedText.replace(/\[GENERATE_PDF:[\s\S]*/g, ""); 
    sanitizedDisplayedText = sanitizedDisplayedText.replace(/\[SEARCH_YOUTUBE:[\s\S]*?\]/g, "");
    sanitizedDisplayedText = sanitizedDisplayedText.replace(/\[SEARCH_YOUTUBE:[\s\S]*/g, ""); 
    sanitizedDisplayedText = sanitizedDisplayedText.replace(/\[OPEN_BROWSER:[\s\S]*?\]/g, "");
    sanitizedDisplayedText = sanitizedDisplayedText.replace(/\[OPEN_BROWSER:[\s\S]*/g, ""); 
  }

  // ALWAYS hide WeasyPrint python script blocks in the chat box so they are only displayed after clicking the Code button
  if (sanitizedDisplayedText.toLowerCase().includes("weasyprint") || sanitizedDisplayedText.includes("[GENERATE_PDF")) {
    sanitizedDisplayedText = sanitizedDisplayedText.replace(/```python[\s\S]*?```/g, "");
    sanitizedDisplayedText = sanitizedDisplayedText.replace(/```python[\s\S]*/g, "");
    sanitizedDisplayedText = sanitizedDisplayedText.replace(/```[\s\S]*?```/g, "");
    sanitizedDisplayedText = sanitizedDisplayedText.replace(/```[\s\S]*/g, "");
    sanitizedDisplayedText = sanitizedDisplayedText.replace(/^\s*$(?:\r\n?|\n)/gm, "");
  }

  // Robustly extract and clean PDF token
  const pdfExtraction = extractGeneratePdfToken(sanitizedDisplayedText);
  let cleanedText = pdfExtraction.cleanedText;
  let pdfData: any = null;
  let pdfHtml: string | null = null;
  
  // Also extract annotation token
  const annotationExtraction = extractAnnotatePdfToken(cleanedText);
  cleanedText = annotationExtraction.cleanedText;
  let annotateTargets: any[] | null = null;

  const [annotatedPdfBase64, setAnnotatedPdfBase64] = useState<string | null>(null);

  useEffect(() => {
    if (!isTypingActive && annotationExtraction.annotateTargets && latestPdfUrl) {
      annotatePdf(latestPdfUrl, annotationExtraction.annotateTargets)
        .then(res => setAnnotatedPdfBase64(res))
        .catch(err => console.error("Annotation failed:", err));
    }
  }, [isTypingActive, annotationExtraction.annotateTargets, latestPdfUrl]);

  if (!isTypingActive) {
    pdfData = pdfExtraction.pdfData;
    pdfHtml = pdfExtraction.pdfHtml;
    annotateTargets = annotationExtraction.annotateTargets;
  }

  let ytQuery: string | null = null;
  const youtubeMatch = cleanedText.match(/\[SEARCH_YOUTUBE:\s*(["']?)([\s\S]*?)\1\]/);
  if (youtubeMatch) {
    cleanedText = cleanedText.replace(/\[SEARCH_YOUTUBE:\s*(["']?)[\s\S]*?\1\]/g, "").trim();
    if (!isTypingActive) {
      ytQuery = youtubeMatch[2].trim();
    }
  }

  let browserUrl: string | null = null;
  let browserTitle: string | null = null;
  const browserMatch = cleanedText.match(/\[OPEN_BROWSER:\s*(["']?)([\s\S]*?)\1(?:\s*,\s*(["']?)([\s\S]*?)\3)?\]/);
  if (browserMatch) {
    cleanedText = cleanedText.replace(/\[OPEN_BROWSER:\s*(["']?)[\s\S]*?\1(?:\s*,\s*(["']?)[\s\S]*?\2)?\]/g, "").trim();
    if (!isTypingActive) {
      browserUrl = browserMatch[2].trim();
      browserTitle = browserMatch[4] ? browserMatch[4].trim() : null;
    }
  }

  // Robustly extract ALL <think>...</think> blocks (including multiple, nested, or unclosed thinking blocks)
  const thoughtBlocks: string[] = [];
  
  // 1. Extract all completed <think>...</think> blocks globally
  const completeThinkRegex = /<think>([\s\S]*?)<\/think>/gi;
  let thinkMatch;
  while ((thinkMatch = completeThinkRegex.exec(cleanedText)) !== null) {
    if (thinkMatch[1] && thinkMatch[1].trim()) {
      thoughtBlocks.push(thinkMatch[1].trim());
    }
  }
  // Strip all complete <think> blocks
  cleanedText = cleanedText.replace(/<think>[\s\S]*?<\/think>/gi, "");

  // 2. Extract any unclosed/trailing <think> block (either from active typing or unclosed tag)
  const openThinkMatch = cleanedText.match(/<think>([\s\S]*)/i);
  if (openThinkMatch) {
    if (openThinkMatch[1] && openThinkMatch[1].trim()) {
      thoughtBlocks.push(openThinkMatch[1].trim());
    }
    cleanedText = cleanedText.replace(/<think>[\s\S]*/i, "");
  }

  // 3. Clean up any leftover or orphaned </think> tags
  cleanedText = cleanedText.replace(/<\/think>/gi, "");

  // 4. Extract any loose search-reflection traces that might have leaked into text
  const searchTraceRegex = /(?:🔍\s*)?(?:Searching Google for|Searching the web for|Searching live web|Google Search:?|Web Search:?|DuckDuckGo:?)\s*["'][^"']+["']/gi;
  let traceMatch;
  while ((traceMatch = searchTraceRegex.exec(cleanedText)) !== null) {
    thoughtBlocks.push(traceMatch[0].trim());
  }
  cleanedText = cleanedText.replace(/(?:🔍\s*)?(?:Searching Google for|Searching the web for|Searching live web|Google Search:?|Web Search:?|DuckDuckGo:?)\s*["'][^"']+["']/gi, "");

  cleanedText = cleanedText.trim();
  const thoughtProcess: string | null = thoughtBlocks.length > 0 ? thoughtBlocks.join("\n\n---\n\n") : null;

  return (
    <div className="space-y-1.5 break-words">
      {thoughtProcess && (
        <ThoughtProcessCard thoughtProcess={thoughtProcess} isTypingActive={!!isTypingActive} />
      )}
      {cleanedText && (
        <div className="inline-block w-full">
          <JarvisMarkdownRenderer 
            content={cleanedText} 
          />
          {isTypingActive && (
            <motion.span
              animate={{ opacity: [1, 0, 1] }}
              transition={{ repeat: Infinity, duration: 0.8, ease: "easeInOut" }}
              className="inline-block w-1.5 h-3.5 bg-[#00f3ff] rounded-xs ml-1 align-middle"
            />
          )}
        </div>
      )}

      {pdfData && (
        <InteractivePDFCard data={pdfData} />
      )}

      {generatedFile && generatedFile.format === "pdf" && !isTypingActive && (
        <HTMLPDFCard htmlContent={generatedFile.content} />
      )}

      {!generatedFile && pdfHtml && (
        <HTMLPDFCard htmlContent={pdfHtml} />
      )}

      {annotatedPdfBase64 && (
        <AnnotatedPDFCard pdfBase64={annotatedPdfBase64} count={annotateTargets?.length || 0} />
      )}

      {ytQuery && (
        <YouTubeSearchEnhancedCardWrapper query={ytQuery} />
      )}

      {browserUrl && (
        <InteractiveBrowserCard url={browserUrl} title={browserTitle || ""} />
      )}
    </div>
  );
});
