import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Globe, X, ExternalLink, Search, Copy, Check, Sparkles } from "lucide-react";
import { ExtractedSource } from "../../types";

interface SourcesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  sources: ExtractedSource[];
  searchQueries?: string[];
  messageTimestamp?: string;
}

export const SourcesDrawer: React.FC<SourcesDrawerProps> = ({
  isOpen,
  onClose,
  sources,
  searchQueries = [],
  messageTimestamp,
}) => {
  const [copiedUrl, setCopiedUrl] = React.useState<string | null>(null);

  const handleCopyLink = (url: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex flex-col justify-end select-none">
          {/* Backdrop Blur Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm cursor-pointer"
          />

          {/* Bottom Sheet Modal Chassis */}
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="relative w-full max-w-2xl mx-auto bg-[#070d1e] border-t border-x border-[#00f3ff]/25 rounded-t-[28px] shadow-[0_-10px_40px_rgba(0,0,0,0.8)] z-10 flex flex-col max-h-[82vh] overflow-hidden text-slate-100 font-sans"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Drag Indicator Pill */}
            <div className="pt-3 pb-1 flex justify-center items-center cursor-pointer" onClick={onClose}>
              <div className="w-12 h-1.5 rounded-full bg-white/20 hover:bg-white/40 transition-colors" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#00f3ff]/10 border border-[#00f3ff]/30 flex items-center justify-center text-[#00f3ff]">
                  <Globe size={16} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white tracking-tight">Sources</h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#00f3ff]/15 border border-[#00f3ff]/30 text-[11px] font-mono font-bold text-[#00f3ff]">
                      {sources.length} {sources.length === 1 ? "source" : "sources"}
                    </span>
                  </div>
                  {messageTimestamp && (
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                      Grounding verification for {messageTimestamp}
                    </p>
                  )}
                </div>
              </div>

              {/* Close Button */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                whileHover={{ scale: 1.05 }}
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close sources sheet"
              >
                <X size={16} />
              </motion.button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 scrollbar-thin scrollbar-thumb-white/10">
              {/* Search Queries Used (if any) */}
              {searchQueries && searchQueries.length > 0 && (
                <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                    <Search size={12} className="text-[#00f3ff]" />
                    <span>Search Queries Used</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {searchQueries.map((query, qIdx) => (
                      <span
                        key={qIdx}
                        className="px-2.5 py-1 rounded-xl bg-black/40 border border-white/10 text-[12px] text-slate-200 font-sans flex items-center gap-1.5"
                      >
                        <span className="text-cyan-400 text-[10px]">#</span>
                        {query}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Sources Cards Grid */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold px-1">
                  Verified Reference Links
                </div>

                {sources.map((source, index) => {
                  let cleanDomain = source.domain;
                  if (!cleanDomain) {
                    try {
                      cleanDomain = new URL(source.url).hostname.replace(/^www\./i, "");
                    } catch (_) {
                      cleanDomain = source.label;
                    }
                  }

                  const faviconSrc =
                    source.faviconUrl ||
                    `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(cleanDomain || "")}`;

                  return (
                    <motion.div
                      key={source.id || index}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.04 }}
                      onClick={() => window.open(source.url, "_blank", "noopener,noreferrer")}
                      className="group relative flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 hover:border-[#00f3ff]/40 transition-all cursor-pointer shadow-sm"
                    >
                      {/* Left: Favicon Container */}
                      <div className="w-10 h-10 rounded-xl bg-slate-900/90 border border-white/15 flex items-center justify-center p-2 shrink-0 group-hover:border-[#00f3ff]/50 shadow-inner transition-colors mt-0.5">
                        <img
                          src={faviconSrc}
                          alt=""
                          className="w-5 h-5 object-contain rounded-xs"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = "none";
                          }}
                          referrerPolicy="no-referrer"
                        />
                      </div>

                      {/* Middle: Content Info */}
                      <div className="flex-1 min-w-0 pr-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[11.5px] font-mono font-bold text-[#00f3ff] truncate">
                            {cleanDomain}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">• {index + 1}</span>
                        </div>
                        <h4 className="text-[13.5px] font-semibold text-white group-hover:text-cyan-200 transition-colors line-clamp-2 mt-0.5 leading-snug">
                          {source.label || cleanDomain}
                        </h4>
                        <p className="text-[11px] text-slate-400 truncate mt-1 font-mono">
                          {source.url}
                        </p>
                      </div>

                      {/* Right: Actions */}
                      <div className="flex items-center gap-1 shrink-0 self-center">
                        <button
                          type="button"
                          onClick={(e) => handleCopyLink(source.url, e)}
                          className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
                          title="Copy URL"
                        >
                          {copiedUrl === source.url ? (
                            <Check size={14} className="text-emerald-400" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                        <div className="p-2 rounded-xl bg-[#00f3ff]/10 text-[#00f3ff] group-hover:bg-[#00f3ff] group-hover:text-black transition-all">
                          <ExternalLink size={14} />
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Safe Area Padding */}
            <div className="p-3 bg-black/40 border-t border-white/5 text-center text-[11px] text-slate-500 font-mono safe-pb-area">
              Grounding via Multi-Engine Web Search & verified index
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
