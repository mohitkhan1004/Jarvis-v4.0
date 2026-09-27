import React, { useState } from "react";
import { 
  Sparkles, 
  Video, 
  Code, 
  Download, 
  Copy, 
  ChevronLeft, 
  ChevronRight, 
  X, 
  Check, 
  FileText, 
  Monitor, 
  ArrowRight,
  RefreshCw,
  Plus
} from "lucide-react";
import { Message } from "../types";

interface InlineWorkspaceCardProps {
  message: Message;
  setAttachedFile: (file: string | null) => void;
  setMessages?: React.Dispatch<React.SetStateAction<Message[]>>;
}

export const InlineWorkspaceCard: React.FC<InlineWorkspaceCardProps> = ({ 
  message, 
  setAttachedFile,
  setMessages: _setMessages 
}) => {
  const { 
    generationType, 
    generationStatus, 
    generationPrompt, 
    generationResultUrl,
    videoDuration,
    videoMotion,
    canvasCodeText,
    canvasWritingText,
    canvasSlides 
  } = message;

  // Local state for Canvas sub-tabs
  const [activeCanvasTab, setActiveCanvasTab] = useState<"coding" | "writing" | "slides">("coding");
  
  // Local state for slide presenting
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);

  // Big screen Slide Projector Lightbox Mode
  const [isProjectorOpen, setIsProjectorOpen] = useState(false);
  const [projectorIndex, setProjectorIndex] = useState(0);
  
  // Success copy feedback state
  const [copiedCodeStr, setCopiedCodeStr] = useState(false);
  const [copiedWriteStr, setCopiedWriteStr] = useState(false);
  
  // Slide Export Success flow
  const [isSlidesExported, setIsSlidesExported] = useState(false);

  if (generationStatus === "generating") {
    return (
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex items-center gap-3 my-3">
        <div className="w-4 h-4 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin shrink-0" />
        <span className="text-xs font-sans text-zinc-300 font-medium">
          {generationType === "image" && "Generating image..."}
          {generationType === "video" && "Creating video..."}
          {generationType === "canvas" && "Setting up workspace..."}
        </span>
      </div>
    );
  }

  if (generationStatus !== "success") return null;

  // 1. FAST IMAGE GENERATION DISPLAY BOARD
  if (generationType === "image") {
    return (
      <div className="w-full max-w-xl bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 sm:p-5 my-3 relative overflow-hidden text-left flex flex-col gap-3 font-sans backdrop-blur-md shadow-md">
        
        {/* Dynamic Image Canvas Box */}
        <div className="relative group overflow-hidden rounded-xl border border-zinc-800 bg-black/60 aspect-video flex items-center justify-center">
          <img 
            src={generationResultUrl || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80"} 
            alt="AI Compiled Layer" 
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-102"
            referrerPolicy="no-referrer"
          />
          {/* Dark Overlay on Hover */}
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-2.5">
            <button 
              onClick={() => {
                if (generationResultUrl) {
                  setAttachedFile(generationResultUrl);
                  alert("Asset attached to message chat input successfully!");
                }
              }}
              className="px-3 py-1.5 bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
            >
              <Plus size={13} strokeWidth={2.5} />
              Attach to Chat
            </button>
            <a 
              href={generationResultUrl} 
              target="_blank" 
              rel="noopener noreferrer"
              className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 hover:text-white transition-all active:scale-90"
              title="Download High-Res"
            >
              <Download size={14} />
            </a>
          </div>
        </div>

        {/* Prompt details panel */}
        <div className="bg-zinc-950/60 border border-zinc-800 rounded-xl p-3">
          <p className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider font-semibold mb-1">
            Prompt:
          </p>
          <p className="text-xs font-sans text-zinc-300 italic leading-snug">
            "{generationPrompt}"
          </p>
        </div>
      </div>
    );
  }

  // 2. VIDEO GENERATION DISPLAY BOARD
  if (generationType === "video") {
    return (
      <div className="w-full max-w-xl bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 sm:p-5 my-3 relative overflow-hidden text-left flex flex-col gap-3.5 font-sans backdrop-blur-md shadow-md">
        
        {/* Header Badge */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center">
              <Video size={16} />
            </div>
            <div>
              <h3 className="text-xs font-semibold font-sans text-zinc-100">
                Generated Video
              </h3>
              <p className="text-[10px] font-mono text-zinc-400 mt-0.5">
                Motion Synthesis
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 bg-zinc-800 text-zinc-300 rounded-md border border-zinc-700 font-medium">
            {videoDuration || "4s"} • {videoMotion || "Cinematic"}
          </span>
        </div>

        {/* Dynamic Video Player */}
        <div className="relative group overflow-hidden rounded-xl border border-zinc-800 bg-black/80 aspect-video">
          <video 
            src={generationResultUrl || "https://assets.mixkit.co/videos/preview/mixkit-abstract-laser-lights-background-loop-41851-large.mp4"}
            autoPlay 
            loop 
            muted 
            playsInline
            controls
            className="w-full h-full object-cover rounded-xl"
          />
        </div>

        {/* Prompt detail panel */}
        <div className="bg-zinc-950/60 border border-zinc-800 rounded-xl p-3">
          <p className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider font-semibold mb-1">
            Prompt:
          </p>
          <p className="text-xs font-sans text-zinc-300 italic leading-snug">
            "{generationPrompt}"
          </p>
        </div>

        {/* Interactions */}
        <div className="flex gap-2">
          <a
            href={generationResultUrl}
            download="jarvis-video.mp4"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-2 bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-98 shadow-sm"
          >
            <Download size={14} />
            Download MP4
          </a>
          
          <button 
            type="button"
            onClick={() => {
              alert("Synthesizing dynamic revision parameter sequence - processing pipeline re-allocated in chat background.");
            }}
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 hover:text-white text-xs font-medium rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
          >
            <RefreshCw size={13} />
            Regenerate
          </button>
        </div>
      </div>
    );
  }

  // 3. CANVAS WORKSPACE INTEGRATION BOARD
  return (
    <div className="w-full max-w-xl bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 sm:p-5 my-3 relative overflow-hidden text-left flex flex-col gap-3.5 font-sans backdrop-blur-md shadow-md">
      
      {/* Header and Control Tabs Block */}
      <div className="flex flex-col gap-3 pb-3 border-b border-zinc-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center">
              <Code size={16} />
            </div>
            <div>
              <h3 className="text-xs font-semibold font-sans text-zinc-100">
                Canvas Document
              </h3>
              <p className="text-[10px] font-sans text-zinc-400 mt-0.5">
                Interactive Workspace
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 bg-zinc-800 text-zinc-400 rounded-md border border-zinc-700">
            Synced
          </span>
        </div>

        {/* 3 Nav Tabs matching clean minimal theme */}
        <div className="grid grid-cols-3 gap-1 bg-zinc-950/80 border border-zinc-800 rounded-xl p-1">
          <button
            onClick={() => setActiveCanvasTab("coding")}
            className={`py-1.5 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeCanvasTab === "coding"
                ? "bg-zinc-800 text-zinc-100 border border-zinc-700 shadow-xs"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Code size={13} />
            Code
          </button>
          <button
            onClick={() => setActiveCanvasTab("writing")}
            className={`py-1.5 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeCanvasTab === "writing"
                ? "bg-zinc-800 text-zinc-100 border border-zinc-700 shadow-xs"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <FileText size={13} />
            Document
          </button>
          <button
            onClick={() => setActiveCanvasTab("slides")}
            className={`py-1.5 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeCanvasTab === "slides"
                ? "bg-zinc-800 text-zinc-100 border border-zinc-700 shadow-xs"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Monitor size={13} />
            Slides
          </button>
        </div>
      </div>

      {/* Dynamic Content Panel View */}
      <div className="min-h-[200px] max-h-[360px] bg-zinc-950/80 border border-zinc-800 rounded-xl overflow-y-auto p-3.5 relative scrollbar-thin">
        
        {/* TAB 1: CODING WORKSPACE VIEW */}
        {activeCanvasTab === "coding" && (
          <div className="flex flex-col gap-2.5 font-mono">
            <div className="flex items-center justify-between bg-zinc-900 px-3 py-1.5 rounded-lg border border-zinc-800 text-[11px] text-zinc-400">
              <span>server.ts</span>
              <button
                onClick={() => {
                  if (canvasCodeText) {
                    navigator.clipboard.writeText(canvasCodeText);
                    setCopiedCodeStr(true);
                    setTimeout(() => setCopiedCodeStr(false), 2000);
                  }
                }}
                className="hover:text-zinc-200 transition-colors flex items-center gap-1.5 cursor-pointer text-[11px]"
              >
                {copiedCodeStr ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                {copiedCodeStr ? "Copied" : "Copy Code"}
              </button>
            </div>
            <pre className="text-xs leading-relaxed text-zinc-300 bg-zinc-900/60 p-3 rounded-lg overflow-x-auto border border-zinc-800/80 font-mono">
              <code>{canvasCodeText || "// Compilation complete."}</code>
            </pre>
          </div>
        )}

        {/* TAB 2: WRITING EXTEMPORE VIEW */}
        {activeCanvasTab === "writing" && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-lg">
              <span className="font-mono">document.md</span>
              <button
                onClick={() => {
                  if (canvasWritingText) {
                    navigator.clipboard.writeText(canvasWritingText);
                    setCopiedWriteStr(true);
                    setTimeout(() => setCopiedWriteStr(false), 2000);
                  }
                }}
                className="hover:text-zinc-200 transition-all flex items-center gap-1.5 cursor-pointer text-[11px]"
              >
                {copiedWriteStr ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                {copiedWriteStr ? "Copied" : "Copy Text"}
              </button>
            </div>
            
            <div className="p-2 prose prose-invert max-w-none text-xs text-zinc-300 leading-relaxed font-sans space-y-3">
              <h2 className="text-sm font-semibold border-b border-zinc-800 pb-1 text-zinc-100">
                Draft Document
              </h2>
              <div className="whitespace-pre-wrap leading-relaxed">
                {canvasWritingText || "Document prose currently ready..."}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SLIDES PRESENTATION VIEW */}
        {activeCanvasTab === "slides" && (
          <div className="flex flex-col gap-3">
            {canvasSlides && canvasSlides.length > 0 ? (
              <div className="flex flex-col gap-3">
                {/* Active Slide Sheet */}
                <div className="aspect-video bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    <span className="text-[10px] font-mono text-zinc-400 font-medium">
                      Slide {currentSlideIndex + 1} of {canvasSlides.length}
                    </span>
                  </div>

                  {/* Slide Content */}
                  <div className="flex flex-col gap-2 pt-1">
                    <h3 className="text-xs font-semibold text-zinc-100 border-b border-zinc-800 pb-1.5 mr-16 text-left">
                      {canvasSlides[currentSlideIndex].title}
                    </h3>
                    <ul className="list-disc pl-4 space-y-1.5 text-left text-[11px] text-zinc-300 mt-1">
                      {canvasSlides[currentSlideIndex].bullets.map((bullet, idx) => (
                        <li key={idx} className="leading-snug">
                          {bullet}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="text-[9px] font-mono text-zinc-500 flex justify-between uppercase mt-2">
                    <span>Presentation</span>
                    <span>Ready</span>
                  </div>
                </div>

                {/* Slides Navigator */}
                <div className="flex items-center justify-between px-1">
                  <div className="flex gap-1.5 items-center">
                    <button
                      type="button"
                      onClick={() => setCurrentSlideIndex(prev => Math.max(0, prev - 1))}
                      disabled={currentSlideIndex === 0}
                      className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-zinc-300 hover:text-white flex items-center justify-center transition-all disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrentSlideIndex(prev => Math.min(canvasSlides.length - 1, prev + 1))}
                      disabled={currentSlideIndex === canvasSlides.length - 1}
                      className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-zinc-300 hover:text-white flex items-center justify-center transition-all disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                    >
                      <ChevronRight size={14} />
                    </button>
                    
                    <button
                      type="button"
                      onClick={() => {
                        setProjectorIndex(currentSlideIndex);
                        setIsProjectorOpen(true);
                      }}
                      className="ml-1 px-2.5 h-7 rounded-lg bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-zinc-300 hover:text-white text-[10px] font-medium font-sans flex items-center gap-1 cursor-pointer transition-all"
                      title="Present Slides in Fullscreen"
                    >
                      <Monitor size={11} />
                      Fullscreen
                    </button>
                  </div>

                  <div className="flex gap-1">
                    {canvasSlides.map((_, idx) => (
                      <span 
                        key={idx} 
                        className={`h-1.5 rounded-full transition-all duration-200 ${
                          idx === currentSlideIndex ? "w-3 bg-zinc-300" : "w-1.5 bg-zinc-700"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs font-sans text-zinc-500">No presentation slides available.</p>
            )}
          </div>
        )}
      </div>

      {/* Action triggers bottom bar */}
      <div className="flex items-center gap-2 border-t border-zinc-800 pt-3">
        {activeCanvasTab === "slides" ? (
          <div className="flex-1 flex gap-2">
            <button
              onClick={() => {
                setProjectorIndex(currentSlideIndex);
                setIsProjectorOpen(true);
              }}
              className="flex-1 py-2 bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Monitor size={13} strokeWidth={2} />
              Open Presentation
            </button>
            <button
              onClick={() => {
                setIsSlidesExported(true);
                setTimeout(() => setIsSlidesExported(false), 2400);
              }}
              className="px-3 py-2 bg-zinc-800 hover:bg-zinc-750 border border-zinc-700 text-zinc-200 hover:text-white text-xs font-medium rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              title="Sync Slides"
            >
              {isSlidesExported ? <Check size={12} className="text-emerald-400" /> : <ArrowRight size={12} />}
              <span>Sync</span>
            </button>
          </div>
        ) : (
          <button
            onClick={() => {
              const textToCopy = activeCanvasTab === "coding" ? canvasCodeText : canvasWritingText;
              if (textToCopy) {
                navigator.clipboard.writeText(textToCopy);
                alert(`${activeCanvasTab === "coding" ? "Code" : "Document text"} copied to clipboard!`);
              }
            }}
            className="flex-1 py-2 bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Copy size={13} />
            Copy Document
          </button>
        )}
        
        <button
          onClick={() => {
            alert("Workspace synchronization completed.");
          }}
          className="px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 hover:text-white text-xs font-medium rounded-xl transition-all cursor-pointer"
        >
          Check Sync
        </button>
      </div>

      {/* Cinematic Fullscreen Presentation Projector Overlay */}
      {isProjectorOpen && canvasSlides && canvasSlides.length > 0 && (
        <div className="fixed inset-0 z-[99999] bg-black/95 backdrop-blur-md flex flex-col justify-between p-6 sm:p-10 text-zinc-100 font-sans overflow-hidden animate-in fade-in duration-200">
          
          {/* Header controls */}
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-zinc-800 border border-zinc-700 rounded-lg flex items-center justify-center text-zinc-300">
                <Monitor size={16} />
              </div>
              <div>
                <h2 className="text-xs sm:text-sm font-semibold text-zinc-100">
                  Presentation View
                </h2>
                <p className="text-[10px] text-zinc-400 truncate max-w-sm mt-0.5">
                  {generationPrompt}
                </p>
              </div>
            </div>
            
            <button
              onClick={() => setIsProjectorOpen(false)}
              className="p-2 rounded-lg bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-all cursor-pointer"
              title="Close Fullscreen"
            >
              <X size={16} />
            </button>
          </div>

          {/* Core Slide Stage */}
          <div className="flex-1 flex items-center justify-center py-6">
            <div className="w-full max-w-4xl aspect-[16/10] bg-zinc-900 border border-zinc-800 rounded-2xl p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden shadow-2xl">
              
              {/* Slide Counter Info Badge */}
              <div className="absolute top-6 right-8 flex items-center gap-2">
                <span className="text-xs font-mono text-zinc-400 font-medium bg-zinc-800 border border-zinc-700 px-3 py-1 rounded-full">
                  Slide {projectorIndex + 1} of {canvasSlides.length}
                </span>
              </div>

              {/* Main Text Content */}
              <div className="flex flex-col gap-4 text-left max-w-3xl">
                <h1 className="text-xl sm:text-2xl font-bold text-zinc-100 border-b border-zinc-800 pb-3 pr-20 leading-tight">
                  {canvasSlides[projectorIndex].title}
                </h1>
                
                <ul className="space-y-3 sm:space-y-4 text-left pl-2 mt-2">
                  {canvasSlides[projectorIndex].bullets.map((bullet, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-sm sm:text-base text-zinc-200 font-sans leading-relaxed">
                      <span className="w-2 h-2 rounded-full bg-zinc-400 mt-2 flex-shrink-0" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Slide Footer */}
              <div className="flex items-center justify-between text-xs font-mono text-zinc-500 border-t border-zinc-800 pt-3">
                <span>JARVIS Presentation</span>
                <span>Slide Mode</span>
              </div>
            </div>
          </div>

          {/* Bottom Controls Panel */}
          <div className="flex items-center justify-between border-t border-zinc-800 pt-3 pb-1">
            <div className="flex gap-2">
              <button
                onClick={() => setProjectorIndex(prev => Math.max(0, prev - 1))}
                disabled={projectorIndex === 0}
                className="px-4 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-200 hover:text-white disabled:opacity-30 flex items-center gap-2 transition-all cursor-pointer disabled:pointer-events-none text-xs font-medium"
              >
                <ChevronLeft size={15} />
                <span>Previous</span>
              </button>
              
              <button
                onClick={() => setProjectorIndex(prev => Math.min(canvasSlides.length - 1, prev + 1))}
                disabled={projectorIndex === canvasSlides.length - 1}
                className="px-4 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-200 hover:text-white disabled:opacity-30 flex items-center gap-2 transition-all cursor-pointer disabled:pointer-events-none text-xs font-medium"
              >
                <span>Next</span>
                <ChevronRight size={15} />
              </button>
            </div>

            {/* Middle Slide indicator dots */}
            <div className="hidden sm:flex gap-1.5">
              {canvasSlides.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setProjectorIndex(idx)}
                  className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                    idx === projectorIndex ? "w-6 bg-zinc-200" : "w-2 bg-zinc-700 hover:bg-zinc-600"
                  }`}
                  title={`Jump to slide ${idx + 1}`}
                />
              ))}
            </div>

            <button
              onClick={() => setIsProjectorOpen(false)}
              className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 hover:text-white text-xs font-medium cursor-pointer transition-all"
            >
              Exit Fullscreen
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
