import React, { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface ThoughtProcessCardProps {
  thoughtProcess: string;
  isTypingActive: boolean;
}

export function ThoughtProcessCard({ thoughtProcess, isTypingActive }: ThoughtProcessCardProps) {
  const [isOpen, setIsOpen] = useState(isTypingActive);

  // Auto-collapse when typing finishes
  useEffect(() => {
    if (!isTypingActive) {
      setIsOpen(false);
    } else {
      setIsOpen(true);
    }
  }, [isTypingActive]);

  if (!thoughtProcess) return null;

  return (
    <div className="mb-3 w-full border border-slate-700/40 rounded-xl overflow-hidden bg-slate-900/40">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-3.5 py-2 hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-2">
          {isTypingActive ? (
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              <span className="text-xs font-sans font-medium text-slate-300">Thinking...</span>
            </div>
          ) : (
            <span className="text-xs font-sans text-slate-400 font-medium">Thought process</span>
          )}
        </div>
        {isOpen ? <ChevronUp size={14} className="text-slate-400" /> : <ChevronDown size={14} className="text-slate-400" />}
      </button>

      {isOpen && (
        <div className="px-3.5 py-2.5 text-[13px] text-slate-400 font-sans border-t border-slate-800/80 leading-relaxed whitespace-pre-wrap">
          {thoughtProcess}
        </div>
      )}
    </div>
  );
}
