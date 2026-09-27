import { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  FileText,
  Youtube,
  Globe,
  Scan,
  ExternalLink,
  X,
  Cpu,
  Eye,
  Activity,
  Maximize2,
  ShieldCheck,
} from "lucide-react";

// ==========================================
// 1. PDF READING & ANALYSIS ANIMATION
// ==========================================
export interface PDFAnalysisProps {
  fileName?: string;
  pageCount?: number;
  isProcessing?: boolean;
  statusText?: string;
  onCancel?: () => void;
}

export function PDFAnalysisAnimation({
  fileName = "document.pdf",
  pageCount = 3,
  isProcessing = true,
  statusText = "Extracting semantic tokens & OCR structure...",
  onCancel,
}: PDFAnalysisProps) {
  const [activeStep, setActiveStep] = useState(0);
  const steps = [
    "Reading binary stream & metadata headers",
    "Parsing vector fonts & LaTeX equations",
    "Extracting semantic sections & tables",
    "Generating high-fidelity neural summary"
  ];

  useEffect(() => {
    if (!isProcessing) return;
    const interval = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % steps.length);
    }, 1800);
    return () => clearInterval(interval);
  }, [isProcessing, steps.length]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: -8 }}
      transition={{ type: "spring", stiffness: 350, damping: 28 }}
      className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/90 p-4 shadow-xl backdrop-blur-xl max-w-lg w-full my-2 text-zinc-100 font-sans"
    >
      {/* Scanner Line */}
      <motion.div
        animate={{ y: ["-10%", "280%"] }}
        transition={{
          repeat: Infinity,
          duration: 2.4,
          ease: "easeInOut",
        }}
        className="pointer-events-none absolute left-0 right-0 top-0 h-16 bg-gradient-to-b from-transparent via-zinc-400/10 to-transparent z-10"
      >
        <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-zinc-400/40 to-transparent" />
      </motion.div>

      {/* Header bar */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3 mb-3 relative z-20">
        <div className="flex items-center gap-2.5">
          <div className="relative w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 shrink-0">
            <FileText size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono font-semibold tracking-wider text-zinc-400 uppercase">
                PDF Analysis
              </span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono">
                {isProcessing ? "SCANNING" : "SYNTHESIZED"}
              </span>
            </div>
            <h4 className="text-xs sm:text-sm font-semibold truncate text-zinc-100">
              {fileName}
            </h4>
          </div>
        </div>

        {onCancel && (
          <button
            onClick={onCancel}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Document Layout Blueprint Animation */}
      <div className="relative rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 overflow-hidden mb-3">
        <div className="grid grid-cols-12 gap-2 relative z-10">
          {/* Animated Page Thumbnails / Slices */}
          {Array.from({ length: Math.min(pageCount, 3) }).map((_, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="col-span-4 rounded-lg bg-zinc-900 border border-zinc-800 p-2 flex flex-col gap-1.5 relative overflow-hidden"
            >
              <motion.div
                animate={{ opacity: [0.4, 0.9, 0.4] }}
                transition={{ repeat: Infinity, duration: 1.2, delay: idx * 0.2 }}
                className="h-1.5 w-3/4 rounded bg-zinc-600/50"
              />
              <div className="h-1 w-full rounded bg-zinc-800" />
              <div className="h-1 w-5/6 rounded bg-zinc-800" />
              <div className="h-1 w-2/3 rounded bg-zinc-800" />

              <div className="mt-1 h-3 w-full rounded border border-zinc-800 bg-zinc-800/40 flex items-center justify-between px-1">
                <span className="text-[7px] font-mono text-zinc-400">LaTeX</span>
                <span className="text-[7px] font-mono text-emerald-400">99%</span>
              </div>

              <span className="text-[8px] font-mono text-zinc-500 mt-auto text-right">
                P.{idx + 1}
              </span>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Progress Status Ticker */}
      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
        <div className="flex items-center gap-2 min-w-0">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
            className="w-3.5 h-3.5 border-2 border-zinc-400 border-t-transparent rounded-full shrink-0"
          />
          <span className="truncate text-zinc-300">
            {steps[activeStep] || statusText}
          </span>
        </div>
        <span className="text-zinc-400 font-medium shrink-0 ml-2">
          {Math.round(((activeStep + 1) / steps.length) * 100)}%
        </span>
      </div>

      {/* Animated Bottom Progress Line */}
      <div className="w-full bg-zinc-800 rounded-full h-1 mt-2.5 overflow-hidden">
        <motion.div
          animate={{
            width: [`${((activeStep) / steps.length) * 100}%`, `${((activeStep + 1) / steps.length) * 100}%`]
          }}
          transition={{ duration: 1.8, ease: "easeInOut" }}
          className="h-full bg-zinc-400"
        />
      </div>
    </motion.div>
  );
}


// ==========================================
// 2. PHOTO & IMAGE VISION SCANNER ANIMATION
// ==========================================
export interface PhotoAnalysisScannerProps {
  imageUrl?: string;
  isScanning?: boolean;
  label?: string;
  detectedObjects?: { name: string; confidence: string; box?: { top: number; left: number; width: number; height: number } }[];
  onOpenViewer?: () => void;
}

export function PhotoAnalysisScanner({
  imageUrl,
  isScanning = true,
  label = "Visual Analysis",
  detectedObjects = [
    { name: "PRIMARY SUBJECT", confidence: "99%", box: { top: 20, left: 25, width: 50, height: 55 } },
    { name: "TEXT / OCR", confidence: "98%", box: { top: 78, left: 15, width: 70, height: 18 } }
  ],
  onOpenViewer,
}: PhotoAnalysisScannerProps) {
  const [scanMode, setScanMode] = useState<"standard" | "thermal" | "wireframe">("standard");

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/90 shadow-xl backdrop-blur-2xl max-w-md w-full my-2 select-none font-sans"
    >
      {/* Top Status Bar */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-zinc-800 bg-zinc-950/60">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span className="text-[10px] font-mono font-semibold tracking-wider text-zinc-300 uppercase flex items-center gap-1.5">
            <Eye size={12} className="text-zinc-400" />
            {label}
          </span>
        </div>

        {/* Mode Selector */}
        <div className="flex items-center gap-1">
          {(["standard", "thermal", "wireframe"] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setScanMode(mode)}
              className={`px-2 py-0.5 rounded-md text-[9px] font-mono font-medium uppercase transition-all ${
                scanMode === mode
                  ? "bg-zinc-200 text-zinc-900 font-semibold"
                  : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {mode}
            </button>
          ))}
          {onOpenViewer && (
            <button
              onClick={onOpenViewer}
              className="p-1 text-zinc-400 hover:text-zinc-200 transition-colors ml-1"
              title="Maximize scan view"
            >
              <Maximize2 size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Image Viewport */}
      <div className="relative aspect-video w-full bg-zinc-950 overflow-hidden flex items-center justify-center">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt="Analysis target"
            className={`w-full h-full object-cover transition-all duration-500 ${
              scanMode === "thermal"
                ? "hue-rotate-180 saturate-200 contrast-150"
                : scanMode === "wireframe"
                ? "invert contrast-200 grayscale"
                : ""
            }`}
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-zinc-500 gap-2">
            <Scan size={32} className="text-zinc-600 animate-pulse" />
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
              Awaiting Image Stream
            </span>
          </div>
        )}

        {/* Laser Scan Beam */}
        {isScanning && (
          <motion.div
            animate={{ y: ["-10%", "190%"] }}
            transition={{
              repeat: Infinity,
              duration: 2.2,
              ease: "easeInOut",
            }}
            className="pointer-events-none absolute left-0 right-0 top-0 h-12 bg-gradient-to-b from-transparent via-zinc-400/15 to-transparent z-10"
          >
            <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-zinc-400/50 to-transparent" />
          </motion.div>
        )}

        {/* Dynamic Object Recognition Bounding Boxes */}
        {isScanning && detectedObjects.map((obj, i) => {
          const box = obj.box || { top: 25 + i * 20, left: 20 + i * 15, width: 45, height: 40 };
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: [0.7, 1, 0.7], scale: 1 }}
              transition={{ repeat: Infinity, duration: 2.5, delay: i * 0.4 }}
              className="absolute pointer-events-none border border-zinc-400/80 bg-zinc-400/10 rounded-xs"
              style={{
                top: `${box.top}%`,
                left: `${box.left}%`,
                width: `${box.width}%`,
                height: `${box.height}%`,
              }}
            >
              <div className="absolute -top-4 left-0 bg-zinc-900 border border-zinc-700 px-1.5 py-0.2 rounded text-[8px] font-mono text-zinc-300 flex items-center gap-1 shadow-md whitespace-nowrap">
                <span className="font-medium">{obj.name}</span>
                <span className="text-emerald-400 font-semibold">{obj.confidence}</span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Bottom Telemetry Metrics Bar */}
      <div className="px-3.5 py-2 bg-zinc-950 border-t border-zinc-800 flex items-center justify-between text-[9px] font-mono text-zinc-400">
        <div className="flex items-center gap-2">
          <span className="text-zinc-300 flex items-center gap-1">
            <Activity size={10} />
            RES: 1080P
          </span>
          <span className="text-zinc-700">|</span>
          <span className="text-emerald-400 font-medium">FPS: 60</span>
        </div>

        {/* Frequency equalizer animation */}
        <div className="flex items-end gap-0.5 h-2.5">
          {[8, 14, 6, 12, 16, 9, 13, 7].map((height, idx) => (
            <motion.div
              key={idx}
              animate={{ height: [height * 0.3, height, height * 0.4] }}
              transition={{ repeat: Infinity, duration: 0.8, delay: idx * 0.1 }}
              className="w-1 bg-zinc-500 rounded-xs"
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
}


// ==========================================
// 3. YOUTUBE SEARCH & STREAM ANIMATION
// ==========================================
export interface YouTubeSearchCardProps {
  query: string;
  onDismiss?: () => void;
}

export function YouTubeSearchEnhancedCard({ query, onDismiss }: YouTubeSearchCardProps) {
  const handleOpen = () => {
    window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, "_blank");
  };

  return (
    <div className="mt-2.5 relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/90 p-3 max-w-[400px] w-full text-left font-sans shadow-md">
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="absolute top-2 right-2 text-zinc-400 hover:text-zinc-200 p-1 rounded-md hover:bg-zinc-800 transition-all cursor-pointer"
          title="Dismiss"
        >
          <X size={14} />
        </button>
      )}

      <div className="flex items-center gap-2.5 mb-2">
        <div className="w-7 h-7 rounded-lg bg-red-500/10 text-red-400 flex items-center justify-center shrink-0 border border-red-500/20">
          <Youtube size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium text-zinc-400">YouTube Search</div>
          <div className="text-xs font-semibold text-zinc-100 truncate">"{query}"</div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleOpen}
        className="w-full py-1.5 px-3 rounded-lg flex items-center justify-center gap-1.5 text-xs font-medium text-zinc-200 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 hover:text-white transition-colors cursor-pointer"
      >
        <span>Watch on YouTube</span>
        <ExternalLink size={12} className="opacity-70" />
      </button>
    </div>
  );
}

// ==========================================
// 4. BROWSER & WEB SEARCH ANIMATION
// ==========================================
export interface BrowserSearchCardProps {
  url: string;
  title?: string;
  onDismiss?: () => void;
}

export function BrowserSearchEnhancedCard({ url, title, onDismiss }: BrowserSearchCardProps) {
  const formattedUrl = url.startsWith("http://") || url.startsWith("https://") ? url : `https://${url}`;
  const displayTitle = title || url.replace(/^https?:\/\/(www\.)?/, "");

  const handleOpen = () => {
    window.open(formattedUrl, "_blank");
  };

  return (
    <div className="mt-2.5 relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/90 p-3 max-w-[400px] w-full text-left font-sans shadow-md">
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="absolute top-2 right-2 text-zinc-400 hover:text-zinc-200 p-1 rounded-md hover:bg-zinc-800 transition-all cursor-pointer"
          title="Dismiss"
        >
          <X size={14} />
        </button>
      )}

      <div className="flex items-center gap-2.5 mb-2">
        <div className="w-7 h-7 rounded-lg bg-zinc-800 text-zinc-300 flex items-center justify-center shrink-0 border border-zinc-700">
          <Globe size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium text-zinc-400">Web Link</div>
          <div className="text-xs font-semibold text-zinc-100 truncate">{displayTitle}</div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleOpen}
        className="w-full py-1.5 px-3 rounded-lg flex items-center justify-center gap-1.5 text-xs font-medium text-zinc-200 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 hover:text-white transition-colors cursor-pointer"
      >
        <span>Open Link</span>
        <ExternalLink size={12} className="opacity-70" />
      </button>
    </div>
  );
}


// ==========================================
// 5. JARVIS CONTEXTUAL GENERATING / THINKING ANIMATION
// ==========================================
export interface JarvisGeneratingStatusProps {
  queryPrompt?: string;
  intent?: "general" | "pdf" | "image" | "youtube" | "web_search";
}

export function JarvisGeneratingStatus({
  queryPrompt = ""
}: JarvisGeneratingStatusProps) {
  const isImagePrompt = /image|photo|picture|monkey|palace|draw|আঁক|ছবি/i.test(queryPrompt);

  if (isImagePrompt) {
    return (
      <div className="flex items-center gap-2.5 py-2 px-3.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-zinc-300 text-xs w-fit my-1.5 shadow-sm">
        <div className="w-3.5 h-3.5 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin shrink-0" />
        <span className="font-sans font-medium text-zinc-200">Generating image...</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 py-2 px-1 text-zinc-500">
      <span className="w-2 h-2 rounded-full bg-zinc-400 animate-pulse" style={{ animationDelay: '0ms' }} />
      <span className="w-2 h-2 rounded-full bg-zinc-400 animate-pulse" style={{ animationDelay: '200ms' }} />
      <span className="w-2 h-2 rounded-full bg-zinc-400 animate-pulse" style={{ animationDelay: '400ms' }} />
    </div>
  );
}
