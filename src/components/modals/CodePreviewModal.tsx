import React, { useState, useEffect, useRef } from "react";
import { X, Play, Copy, Check, ExternalLink, Terminal, Code2, Eye, Trash2 } from "lucide-react";
import { generateIframeSrcDoc, getSimulatedCodeOutput, openCodePreviewInNewTab } from "../../utils/codeRunner";

interface ConsoleLogItem {
  id: string;
  type: "log" | "warn" | "error" | "info";
  content: string;
  time: string;
}

interface CodePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  code: string;
  language: string;
}

export const CodePreviewModal: React.FC<CodePreviewModalProps> = ({
  isOpen,
  onClose,
  code,
  language,
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [activeTab, setActiveTab] = useState<"preview" | "code" | "console">("preview");
  const [consoleLogs, setConsoleLogs] = useState<ConsoleLogItem[]>([]);
  const [copied, setCopied] = useState(false);

  const langLower = (language || "").toLowerCase();
  const isVisual = ["html", "css", "javascript", "js", "svg", "xml"].includes(langLower);
  const iframeSrcDoc = React.useMemo(() => generateIframeSrcDoc(code, language), [code, language]);
  const simulatedOutput = React.useMemo(() => getSimulatedCodeOutput(code, language), [code, language]);

  // Listen for console logs sent via postMessage from the sandboxed iframe
  useEffect(() => {
    if (!isOpen) return;

    const handleMessage = (event: MessageEvent) => {
      // SECURITY REQUIREMENT: Strictly verify message source matches our sandboxed iframe's contentWindow
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) {
        return;
      }

      if (event.data && typeof event.data === "object") {
        if (event.data.type === "CONSOLE_LOG" || event.data.type === "JARVIS_RUNNER_LOG") {
          const logType: "log" | "warn" | "error" | "info" = 
            ["log", "warn", "error", "info"].includes(event.data.logType) 
              ? event.data.logType 
              : "log";

          const newLog: ConsoleLogItem = {
            id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            type: logType,
            content: String(event.data.content ?? ""),
            time: new Date().toLocaleTimeString(),
          };

          setConsoleLogs((prev) => [...prev.slice(-199), newLog]);
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenNewTab = () => {
    openCodePreviewInNewTab(code, language);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md">
      <div 
        className="w-full max-w-5xl h-[88vh] max-h-[850px] bg-[#030718] border border-cyan-500/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100"
        role="dialog"
        aria-modal="true"
        aria-labelledby="code-runner-title"
      >
        {/* Modal Header */}
        <div className="h-14 px-4 sm:px-6 bg-[#060c22] border-b border-cyan-500/20 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00f3ff] animate-pulse" />
              <h2 id="code-runner-title" className="text-xs sm:text-sm font-mono font-bold tracking-widest text-[#00f3ff]">
                JARVIS CODE RUNNER // {language.toUpperCase()}
              </h2>
            </div>
            <span className="hidden sm:inline-block text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300">
              SANDBOX ISOLATED
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenNewTab}
              title="Open sandboxed preview in new tab"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono text-cyan-300 bg-cyan-950/50 hover:bg-cyan-900/60 border border-cyan-500/30 transition-all cursor-pointer"
            >
              <ExternalLink size={13} />
              <span className="hidden sm:inline">New Tab</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Close runner modal"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="h-11 px-4 sm:px-6 bg-[#020512] border-b border-white/5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setActiveTab("preview")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer ${
                activeTab === "preview"
                  ? "bg-cyan-500/20 text-[#00f3ff] border border-cyan-500/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Eye size={13} />
              <span>{isVisual ? "Live Preview" : "Execution Output"}</span>
            </button>

            <button
              onClick={() => setActiveTab("code")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer ${
                activeTab === "code"
                  ? "bg-cyan-500/20 text-[#00f3ff] border border-cyan-500/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Code2 size={13} />
              <span>Source Code</span>
            </button>

            <button
              onClick={() => setActiveTab("console")}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer ${
                activeTab === "console"
                  ? "bg-cyan-500/20 text-[#00f3ff] border border-cyan-500/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Terminal size={13} />
              <span>Console</span>
              {consoleLogs.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-cyan-400 text-slate-950 font-bold font-mono">
                  {consoleLogs.length}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === "console" && consoleLogs.length > 0 && (
              <button
                onClick={() => setConsoleLogs([])}
                className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-red-400 font-mono transition-colors cursor-pointer"
                title="Clear console logs"
              >
                <Trash2 size={12} />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )}
            {activeTab === "code" && (
              <button
                onClick={handleCopyCode}
                className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300 font-mono transition-colors cursor-pointer"
              >
                {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-hidden relative p-4 bg-[#01030d]">
          {/* TAB 1: PREVIEW */}
          <div className={`w-full h-full flex flex-col ${activeTab === "preview" ? "flex" : "hidden"}`}>
            {isVisual ? (
              <div className="w-full h-full rounded-xl overflow-hidden border border-cyan-500/20 bg-white relative">
                {/* 
                  SECURITY CRITICAL:
                  1. sandbox="allow-scripts" ONLY (never add allow-same-origin!)
                  2. Strict CSP injected inside iframeSrcDoc
                */}
                <iframe
                  ref={iframeRef}
                  title="JARVIS Isolated Preview"
                  sandbox="allow-scripts"
                  srcDoc={iframeSrcDoc}
                  className="w-full h-full border-0"
                />
              </div>
            ) : (
              <div className="w-full h-full rounded-xl overflow-auto border border-cyan-500/20 bg-[#020512] p-4 font-mono text-xs text-cyan-300">
                <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-2 border-b border-white/5 pb-1">
                  Simulated Execution Console Output:
                </div>
                <pre className="whitespace-pre-wrap leading-relaxed">{simulatedOutput}</pre>
              </div>
            )}
          </div>

          {/* TAB 2: SOURCE CODE */}
          <div className={`w-full h-full overflow-auto rounded-xl border border-white/10 bg-[#020512] p-4 font-mono text-xs text-slate-200 ${activeTab === "code" ? "block" : "hidden"}`}>
            <pre className="whitespace-pre-wrap leading-relaxed">{code}</pre>
          </div>

          {/* TAB 3: CONSOLE OUTPUT */}
          <div className={`w-full h-full flex flex-col rounded-xl border border-white/10 bg-[#020512] overflow-hidden ${activeTab === "console" ? "flex" : "hidden"}`}>
            <div className="px-3 py-2 bg-[#04091a] border-b border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>CONSOLE MESSAGES (INTERCEPTED FROM SANDBOX)</span>
              <span>{consoleLogs.length} events</span>
            </div>
            <div className="flex-1 overflow-auto p-3 space-y-1.5 font-mono text-xs">
              {consoleLogs.length === 0 ? (
                <div className="text-slate-500 italic py-8 text-center text-xs">
                  No console logs captured yet. Execute code with `console.log(...)` to inspect outputs.
                </div>
              ) : (
                consoleLogs.map((log) => (
                  <div
                    key={log.id}
                    className={`flex items-start gap-2.5 p-2 rounded-lg border text-[11.5px] leading-relaxed ${
                      log.type === "error"
                        ? "bg-red-950/20 border-red-500/30 text-red-300"
                        : log.type === "warn"
                        ? "bg-amber-950/20 border-amber-500/30 text-amber-300"
                        : log.type === "info"
                        ? "bg-blue-950/20 border-blue-500/30 text-blue-300"
                        : "bg-cyan-950/10 border-cyan-500/15 text-slate-200"
                    }`}
                  >
                    <span className="text-[10px] text-slate-500 shrink-0 select-none mt-0.5">{log.time}</span>
                    <span className={`text-[10px] font-bold uppercase shrink-0 mt-0.5 ${
                      log.type === "error" ? "text-red-400" : log.type === "warn" ? "text-amber-400" : "text-cyan-400"
                    }`}>
                      [{log.type}]
                    </span>
                    <span className="whitespace-pre-wrap break-all flex-1">{log.content}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Modal Status Footer */}
        <div className="h-9 px-4 sm:px-6 bg-[#04081c] border-t border-cyan-500/15 flex items-center justify-between text-[10.5px] font-mono text-slate-400 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>SANDBOX POLICY: allow-scripts ONLY (No same-origin access to credentials or localStorage)</span>
          </div>
          <span className="hidden sm:inline text-slate-500">Press ESC to exit</span>
        </div>
      </div>
    </div>
  );
};
