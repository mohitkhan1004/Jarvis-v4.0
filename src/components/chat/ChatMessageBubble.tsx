import React, { memo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Check, 
  Copy, 
  Share2, 
  MoreVertical, 
  GitFork, 
  RotateCcw, 
  Lightbulb, 
  Globe, 
  FileText, 
  ExternalLink, 
  Database,
  Download,
  Mic,
  Sparkles,
  Radio
} from "lucide-react";
import { slideHorizontalVariants } from "../../lib/motion";
import { ChatMessageContent, parseMessageAndSources } from "./ChatMessageContent";
import { InlineWorkspaceCard } from "../InlineWorkspaceCard";
import { formatModelName } from "../../utils/modelHelpers";
import { ExtractedSource } from "../../types";

export interface ChatMessageBubbleProps {
  m: any;
  isCurrentlyTyping: boolean;
  lastPdfUrl: string | null;
  copiedMsgId: string | null;
  activeMsgMenuId: string | null;
  msgMenuPos: { top?: number; bottom?: number; left: number; placeAbove: boolean } | null;
  onCompleteTyping: (id: string) => void;
  onUserContextMenu: (e: any, m: any) => void;
  onTouchStart: (e: any, m: any) => void;
  onTouchEnd: () => void;
  onCopyMessage: (id: string, text: string) => void;
  onShareMessage: (text: string) => void;
  onToggleMsgMenu: (id: string, e: any) => void;
  onCloseMsgMenu: () => void;
  onBranchNewChat: (m: any) => void;
  onRetryMessage: (m: any) => void;
  onUseThinking: (m: any) => void;
  onSearchTheWeb: (m: any) => void;
  onDownloadPDF: (text: string) => void;
  onImageClick: (url: string) => void;
  onOpenSourcesDrawer?: (sources: ExtractedSource[], searchQueries?: string[], timestamp?: string) => void;
  setAttachedFile: any;
  setMessages: any;
}

export const ChatMessageBubble = memo(function ChatMessageBubble({
  m,
  isCurrentlyTyping,
  lastPdfUrl,
  copiedMsgId,
  activeMsgMenuId,
  msgMenuPos,
  onCompleteTyping,
  onUserContextMenu,
  onTouchStart,
  onTouchEnd,
  onCopyMessage,
  onShareMessage,
  onToggleMsgMenu,
  onCloseMsgMenu,
  onBranchNewChat,
  onRetryMessage,
  onUseThinking,
  onSearchTheWeb,
  onDownloadPDF,
  onImageClick,
  onOpenSourcesDrawer,
  setAttachedFile,
  setMessages,
}: ChatMessageBubbleProps) {
  const messageSources = React.useMemo(() => {
    if (Array.isArray(m.sources) && m.sources.length > 0) {
      return m.sources;
    }
    const parsed = parseMessageAndSources(m.text || "");
    return parsed.sources;
  }, [m.sources, m.text]);
  return (
    <motion.div
      key={m.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      style={{ transformOrigin: m.sender === "user" ? "bottom right" : "bottom left" }}
      className={`w-full max-w-full flex flex-col font-sans ${m.sender === "user" ? "items-end" : "items-start"}`}
    >
      {/* Message content layout */}
      <div 
        onClick={() => {
          if (isCurrentlyTyping) {
            onCompleteTyping(m.id);
          }
        }}
        onContextMenu={(e: any) => {
          if (m.sender === "user") {
            onUserContextMenu(e, m);
          }
        }}
        onTouchStart={(e: any) => {
          if (m.sender === "user") {
            onTouchStart(e, m);
          }
        }}
        onTouchEnd={() => {
          if (m.sender === "user") {
            onTouchEnd();
          }
        }}
        className={`chat-message-bubble leading-relaxed relative font-sans min-w-0 overflow-hidden break-words select-text cursor-text transition-all duration-200 ${
          isCurrentlyTyping ? "cursor-pointer select-none" : ""
        } ${
          m.sender === "user"
            ? "max-w-[88%] sm:max-w-[80%] md:max-w-[72%] p-3 sm:p-4 px-3.5 sm:px-5 rounded-[22px] rounded-br-sm liquid-bubble-user text-zinc-100 text-[13.5px] sm:text-[14px] md:text-[14.5px] self-end ml-auto font-sans"
            : "w-full max-w-4xl p-2.5 sm:p-4 pl-0 py-2 bg-transparent text-zinc-100 border-none shadow-none text-[14px] sm:text-[14.5px] md:text-[15px] self-start"
        }`}
        title={isCurrentlyTyping ? "Click to instantly complete typing" : undefined}
      >
        {m.attachment && (
          <div className={`mb-3 overflow-hidden rounded-xl border border-zinc-700/60 shadow-md relative group ${
            m.sender === "jarvis" ? "max-w-xl" : "max-w-xs"
          }`}>
            {m.attachmentType?.startsWith('audio/') ? (
              <audio 
                controls 
                src={m.attachment} 
                className="w-full h-12"
              />
            ) : (
              <div className="relative">
                <img 
                  src={m.attachment} 
                  alt="Visual Layer" 
                  onClick={() => onImageClick(m.attachment)}
                  className={`w-full object-cover rounded cursor-zoom-in hover:opacity-95 active:scale-[0.99] transition-all ${
                    m.sender === "jarvis" ? "max-h-96" : "max-h-32"
                  }`} 
                  referrerPolicy="no-referrer" 
                />
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                  <a
                    href={m.attachment}
                    download={`jarvis-artwork-${Date.now()}.png`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="p-1.5 rounded-lg bg-black/70 backdrop-blur-md border border-white/20 text-white hover:text-cyan-400 hover:bg-black/90 transition-all shadow-md cursor-pointer"
                    title="Download Image"
                  >
                    <Download size={14} />
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
        {m.sender === "user" && m.isDriveSynced && (
          <div className="flex items-center gap-1.5 mb-2 px-2.5 py-1.5 bg-zinc-800/80 backdrop-blur-md rounded-lg border border-zinc-700 shadow-sm w-fit">
            <svg viewBox="0 0 48 48" className="w-3.5 h-3.5 shrink-0">
              <path fill="#FFC107" d="M17 7l6.5 11.5L17 30l-6.5-11.5z"></path>
              <path fill="#1976D2" d="M30 30l6.5-11.5L43 30z"></path>
              <path fill="#4CAF50" d="M17 30h13l-6.5 11.5z"></path>
            </svg>
            <span className="text-[10px] font-medium text-zinc-200">Saved in Google Drive</span>
            {m.driveLink && (
              <a href={m.driveLink} target="_blank" rel="noopener noreferrer" className="ml-1.5 p-1 hover:bg-zinc-700 rounded-full transition-colors cursor-pointer active:scale-95" title="View in Drive">
                <ExternalLink size={10} className="text-zinc-400 hover:text-zinc-200" />
              </a>
            )}
          </div>
        )}
        {m.sender === "user" && m.isLiveTranscript && (
          <div className="flex items-center gap-1.5 mb-1.5 px-2.5 py-0.5 bg-zinc-800 rounded-full border border-zinc-700 w-fit text-[10.5px] font-medium text-zinc-300 select-none shadow-sm backdrop-blur-sm">
            <Mic size={10.5} className="text-zinc-400" />
            <span>Live Voice</span>
          </div>
        )}
        {m.sender === "jarvis" && m.isLiveTranscript && (
          <div className="flex items-center gap-1.5 mb-2 px-2.5 py-0.5 bg-zinc-800/90 rounded-full border border-zinc-700/80 w-fit text-[10.5px] font-medium text-zinc-300 select-none shadow-sm backdrop-blur-sm">
            <Radio size={11} className="text-zinc-400" />
            <span className="font-medium text-zinc-200">Live Voice Turn</span>
            {m.modelUsed && (
              <span className="text-zinc-400 text-[9.5px] font-mono ml-0.5">({formatModelName(m.modelUsed)})</span>
            )}
          </div>
        )}
        <div className="font-sans text-[14.5px] sm:text-[15px] leading-relaxed select-text cursor-text text-slate-100">
          {m.generationStatus === "generating" && !m.attachment && (!m.text || m.text.trim() === "") ? (
            <div className="py-2 flex items-center gap-1.5 h-6 select-none">
              <motion.span
                className="w-2 h-2 rounded-full bg-zinc-400"
                animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut", delay: 0 }}
              />
              <motion.span
                className="w-2 h-2 rounded-full bg-zinc-400"
                animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut", delay: 0.2 }}
              />
              <motion.span
                className="w-2 h-2 rounded-full bg-zinc-400"
                animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut", delay: 0.4 }}
              />
            </div>
          ) : (
            <ChatMessageContent 
              text={m.text} 
              sender={m.sender}
              latestPdfUrl={lastPdfUrl}
              isTypingActive={isCurrentlyTyping}
              onTypingComplete={() => onCompleteTyping(m.id)}
            />
          )}
        </div>

        {m.sender === "jarvis" && m.savedMemoryText && (
          <motion.div 
            variants={slideHorizontalVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: 0.2, duration: 0.3 }}
            className="mt-3 inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-zinc-800/80 border border-zinc-700 text-zinc-300 text-xs font-mono max-w-sm backdrop-blur-sm select-none"
          >
            <div className="w-6 h-6 rounded-lg bg-zinc-700/60 border border-zinc-600 flex items-center justify-center shrink-0">
              <Database size={11} className="text-zinc-300" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="font-sans font-semibold text-zinc-300 uppercase text-[8px] tracking-widest leading-none block mb-0.5">
                Memory Saved
              </span>
              <span className="text-zinc-300 text-[10.5px] font-sans font-medium truncate block leading-snug">
                “{m.savedMemoryText}”
              </span>
            </div>
          </motion.div>
        )}

        {m.generationType && (
          <InlineWorkspaceCard 
            message={m} 
            setAttachedFile={setAttachedFile} 
            setMessages={setMessages} 
          />
        )}

        {/* Icon Action Bar for JARVIS messages - strictly hidden during generation or when text is empty */}
        {m.sender !== "user" && !isCurrentlyTyping && m.generationStatus !== "generating" && Boolean(m.text && m.text.trim()) && (
          <div className="mt-2.5 flex items-center gap-1 sm:gap-2 select-none text-zinc-400 relative">
            {/* 1. Copy Icon Button */}
            <button
              onClick={() => onCopyMessage(m.id, m.text)}
              className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
              title="Copy message"
            >
              {copiedMsgId === m.id ? (
                <Check size={16} className="text-emerald-400" />
              ) : (
                <Copy size={16} />
              )}
            </button>

            {/* 3. Share Icon Button */}
            <button
              onClick={() => onShareMessage(m.text)}
              className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
              title="Share message"
            >
              <Share2 size={16} />
            </button>

            {/* 4. More Options (3 dots) Icon Button */}
            <div className="relative">
              <button
                onClick={(e) => onToggleMsgMenu(m.id, e)}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  activeMsgMenuId === m.id
                    ? "text-zinc-100 bg-zinc-800"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
                }`}
                title="More options"
              >
                <MoreVertical size={16} />
              </button>

              {/* Floating Popup Window using fixed viewport positioning */}
              <AnimatePresence>
                {activeMsgMenuId === m.id && (
                  <>
                    {/* Backdrop overlay to close menu on click outside */}
                    <div 
                      className="fixed inset-0 z-50 bg-transparent"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCloseMsgMenu();
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        onCloseMsgMenu();
                      }}
                    />
                    <motion.div
                      initial={{ opacity: 0, scale: 0.92, y: msgMenuPos?.placeAbove ? 6 : -6 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.92, y: msgMenuPos?.placeAbove ? 6 : -6 }}
                      transition={{ duration: 0.15, ease: "easeOut" }}
                      style={{
                        position: "fixed",
                        top: msgMenuPos?.top !== undefined ? `${msgMenuPos.top}px` : undefined,
                        bottom: msgMenuPos?.bottom !== undefined ? `${msgMenuPos.bottom}px` : undefined,
                        left: `${msgMenuPos?.left ?? 12}px`,
                      }}
                      className="w-54 bg-[#1e1f25] border border-zinc-700/80 rounded-2xl p-2.5 z-[9999] text-left select-none text-zinc-100 font-sans shadow-xl"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Header Timestamp */}
                      <div className="text-[11px] font-medium text-zinc-400 px-2 py-1 select-none">
                        {m.timestamp ? (m.timestamp.includes("AM") || m.timestamp.includes("PM") ? `Today, ${m.timestamp}` : m.timestamp) : `Today, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                      </div>

                      {/* Branch in new chat */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onCloseMsgMenu();
                          onBranchNewChat(m);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:bg-zinc-700/60 hover:text-white transition-all cursor-pointer text-left"
                      >
                        <GitFork size={15} className="text-zinc-400 shrink-0" />
                        <span>Branch in new chat</span>
                      </button>

                      <div className="my-1.5 border-b border-zinc-700/50" />

                      {/* Model used header */}
                      <div className="text-[11px] font-medium text-zinc-400 px-2 py-0.5 select-none">
                        {`Used ${formatModelName(m.modelUsed)}`}
                      </div>

                      {/* Retry */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onCloseMsgMenu();
                          onRetryMessage(m);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:bg-zinc-700/60 hover:text-white transition-all cursor-pointer text-left"
                      >
                        <RotateCcw size={15} className="text-zinc-400 shrink-0" />
                        <span>Retry</span>
                      </button>

                      {/* Use Thinking */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onCloseMsgMenu();
                          onUseThinking(m);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:bg-zinc-700/60 hover:text-white transition-all cursor-pointer text-left"
                      >
                        <Lightbulb size={15} className="text-zinc-400 shrink-0" />
                        <span>
                          {Boolean(m.attachment || m.attachmentType?.includes("image") || m.modelUsed?.includes("image"))
                            ? "Use Thinking (Flash Image)"
                            : "Use Thinking"}
                        </span>
                      </button>

                      {/* Search the web */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onCloseMsgMenu();
                          onSearchTheWeb(m);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:bg-zinc-700/60 hover:text-white transition-all cursor-pointer text-left"
                      >
                        <Globe size={15} className="text-zinc-400 shrink-0" />
                        <span>Search the web</span>
                      </button>

                      {/* Make PDF */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onCloseMsgMenu();
                          onDownloadPDF(m.text);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:bg-zinc-700/60 hover:text-white transition-all cursor-pointer text-left"
                      >
                        <FileText size={15} className="text-zinc-400 shrink-0" />
                        <span>Make PDF</span>
                      </button>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* 5. ChatGPT-Style Sources Pill Button */}
            {messageSources && messageSources.length > 0 && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                whileHover={{ scale: 1.03 }}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSourcesDrawer?.(messageSources, m.searchQueries, m.timestamp);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-800/80 hover:bg-zinc-700/80 border border-zinc-700 text-zinc-300 hover:text-white transition-all cursor-pointer select-none group shadow-xs ml-1"
                title="View verified research sources"
              >
                {/* Overlapping favicon badges */}
                <div className="flex items-center -space-x-1.5">
                  {messageSources.slice(0, 3).map((s, idx) => {
                    let cleanDomain = s.domain;
                    if (!cleanDomain) {
                      try {
                        cleanDomain = new URL(s.url).hostname.replace(/^www\./i, "");
                      } catch (_) {
                        cleanDomain = s.label;
                      }
                    }
                    const faviconSrc =
                      s.faviconUrl ||
                      `https://www.google.com/s2/favicons?sz=32&domain=${encodeURIComponent(cleanDomain || "")}`;
                    return (
                      <div
                        key={idx}
                        className="w-4 h-4 rounded-full bg-zinc-900 border border-zinc-600 overflow-hidden flex items-center justify-center p-0.5 shrink-0 shadow-sm"
                        style={{ zIndex: 3 - idx }}
                      >
                        <img
                          src={faviconSrc}
                          alt=""
                          className="w-full h-full object-contain rounded-full"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = "none";
                          }}
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    );
                  })}
                </div>

                <span className="text-[11.5px] font-medium tracking-tight text-zinc-300 group-hover:text-white transition-colors">
                  Sources
                </span>
                {messageSources.length > 1 && (
                  <span className="text-[10px] font-mono font-medium text-zinc-400 group-hover:text-zinc-200">
                    {messageSources.length}
                  </span>
                )}
              </motion.button>
            )}
          </div>
        )}
      </div>
      {m.sender === "user" && (
        <div className="flex items-center gap-2 mt-1 px-1.5 text-[8.5px] font-mono tracking-wider justify-end self-end mr-2">
          <span className="tracking-widest text-zinc-500 uppercase select-none font-medium">
            {m.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      )}
    </motion.div>
  );
});
