import { annotatePdf } from "./utils/pdfAnnotator";
import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useVoiceEngine } from './hooks/useVoiceEngine';
import { useJarvisAI } from './hooks/useJarvisAI';
import TextareaAutosize from "react-textarea-autosize";
import { buildSystemPrompt } from "./prompts/prompt-manager";
import { useFirebaseAutoSync } from "./hooks/useFirebaseAutoSync";
import { useChatScroll } from "./hooks/useChatScroll";
import { jsPDF } from "jspdf";
import * as htmlToImage from "html-to-image";
import { motion, AnimatePresence } from "motion/react";
import { AttachmentSheet } from "./components/chat/AttachmentSheet";

import { SystemAsleepOverlay } from "./components/modals/SystemAsleepOverlay";
import { PDFProcessingOverlay } from "./components/modals/PDFProcessingOverlay";
import { pageVariants, slideHorizontalVariants, settingsContainerVariants, settingsItemVariants } from "./lib/motion";
import Prism from "prismjs";
import "prismjs/themes/prism-tomorrow.css";
// Load general language components for Prism syntax highlighting
import "prismjs/components/prism-bash";
import "prismjs/components/prism-css";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-json";
import "prismjs/components/prism-markup";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-python";
import "prismjs/components/prism-sql";
import {
  MessageSquare, MoreVertical, GitFork, RotateCcw, Lightbulb,
  Sparkles,
  Search,
  Volume2,
  VolumeX,
  Plus,
  Trash2,
  Settings,
  Image as ImageIcon,
  ExternalLink,
  Power,
  User,
  Mic,
  MicOff,
  Mail,
  Play,
  Menu,
  X,
  Lock,
  Share2,
  Camera,
  Sliders,
  LogOut,
  Globe,
  Activity,
  MapPin,
  Navigation,
  Eye,
  EyeOff,
  Info,
  ChevronRight,
  ChevronDown,
  Layers,
  Loader2, Square,
  Copy,
  Check,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Brain,
  Edit2,
  Pencil,
  HardDrive,
  Compass,
  RefreshCw,
  Database,
  Pause,
  Paperclip,
  Video,
  ArrowLeft,
  Palette,
  LogIn,
  Pin,
  Edit3,
  Monitor,
  PhoneOff,
  Zap,
  Cloud,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Cpu,
  FileText,
  Download
} from "lucide-react";

import { Message } from "./types";
import { onSnapshot, doc } from "firebase/firestore";
import {
  auth,
  googleSignIn,
  initAuth,
  logout as googleLogout,
  setAccessToken,
  emailSignInClick,
  emailSignUpClick,
  sendPasswordReset,
  safeCopyToClipboard,
  updateAuthDisplayName,
  db,
  getUserDocId,
  handleFirestoreError,
  OperationType,
  logout
} from "./firebase";
import {
  syncUserProfileToCloud,
  deleteLegacyStringFieldsFromCloud,
  fetchUserProfileFromCloud,
  syncDialogueToCloud,
  recoverAllDialoguesFromCloud,
  syncKeepNoteToCloud,
  deleteKeepNoteFromCloud,
  recoverAllKeepNotesFromCloud,
  syncChatMessageToCloud,
  recoverAllChatMessagesFromCloud,
  syncChatSessionToCloud,
  deleteChatSessionFromCloud,
  recoverAllChatSessionsFromCloud,
  syncJarvisMemoryToCloud,
  deleteJarvisMemoryFromCloud,
  recoverAllJarvisMemoriesFromCloud,
  syncJarvisBehaviorRuleToCloud,
  deleteJarvisBehaviorRuleFromCloud,
  recoverAllJarvisBehaviorRulesFromCloud,
  syncVoiceMessageToCloud,
  deleteVoiceMessageFromCloud,
  recoverAllVoiceMessagesFromCloud
} from './services/cloudSync';
import FluidOrb from "./components/FluidOrb";
import { renderMathAndRichStyles as renderMathAndRichStylesKaTeX } from "./components/MathRenderer";
import { InteractivePDFCard, HTMLPDFCard, PDFData, PDFSection, normalizeMathForPdf, formatMathBeforePdfRender } from "./components/InteractivePDFCard";
import { 
  YouTubeSearchEnhancedCard, 
  BrowserSearchEnhancedCard, 
  JarvisGeneratingStatus,
} from "./components/MediaAnalysisCards";
import { translations } from "./translations";
import GoogleWorkspaceDashboard from "./components/GoogleWorkspaceDashboard";
import WeatherWidget from "./components/WeatherWidget";
import FluidTypewriter from "./components/FluidTypewriter";
import { ThoughtProcessCard } from "./components/ThoughtProcessCard";
import { InlineWorkspaceCard } from "./components/InlineWorkspaceCard";
import { JARVIS_LOGO_BASE64 } from "./assets/logo";
import { JarvisMarkdownRenderer } from "./components/chat/JarvisMarkdownRenderer";
import { OnboardingModal } from "./components/modals/OnboardingModal";
import { RenameDialog, DeleteDialog, LogoutModal } from "./components/modals/ConfirmDialogs";
import { AddCharacteristicModal } from "./components/modals/AddCharacteristicModal";
import { HistoryDrawer } from "./components/modals/HistoryDrawer";

interface ChatMessageContentProps {
  text: string;
  sender?: string;
  latestPdfUrl?: string | null;
}

function getLanguageMandatePrompt(lang: "English" | "Hindi" | "Bengali" | "Benglish" | "Mix", isForVoice = false): string {
  const dynamicRules = `
DYNAMIC LANGUAGE ADAPTIVITY MANDATE: In addition to the designated language setting, you MUST be dynamically adaptive to the user's explicit language commands on the fly. 
- If the user tells you "talk to me in Bengali", "বাংলায় বলো", "speak Bengali", "Bengali please", switch to native script Bengali!
- If they tell you "speak Benglish", "Bengali english speaking", or "Benglish me bolo", switch to Benglish (Bengali written phonetically in English/Latin letters, e.g., 'Kemon acho?', 'Kire, ki khobor?').
- If they tell you "speak Hindi", "Hindi me baat karo", "Hinglish please", switch to Hinglish (Hindi written phonetically in English/Latin letters, e.g., 'Aap kaise hain?', 'Kya chal raha hai?').
- If they tell you "speak English", "talk in English", return to standard English!
- If the user talks in a mix of languages, respond in that mixed language style naturally (like talking in mix language). Always match the user ordered language prompt immediately!`;

  if (lang === "Bengali") {
    return isForVoice 
      ? `LANGUAGE MANDATE: You MUST speak, converse, and reply fully in natural, authentic Indian Bengali (West Bengal style, not Bangladeshi style) written exclusively using the native Bengali script (e.g. 'বাংলা', 'কিরে কেমন আছিস?', 'কেমন আছো?', 'আমি ভালো আছি'). NEVER write using transliterated English/Latin script (commonly known as 'Banglish'). Write fully in native Bengali Unicode characters so the text-to-speech engine speaks it natively. Ensure your vocabulary and phrasing conform strictly to Indian Bengali standard usage. ${dynamicRules}`
      : `LANGUAGE MANDATE: You MUST speak, converse, and reply fully in natural, authentic Indian Bengali (West Bengal style, not Bangladeshi style) written exclusively using the native Bengali script (e.g. 'বাংলা', 'কিরে কেমন আছিস?', 'কেমন আছো?', 'আমি ভালো আছি'). NEVER write using transliterated English/Latin script (commonly known as 'Banglish'). Write fully in native Bengali Unicode characters. Ensure your vocabulary and phrasing conform strictly to Indian Bengali standard usage. Be conversant and warm. ${dynamicRules}`;
  } else if (lang === "Benglish") {
    return `LANGUAGE MANDATE: You MUST speak, converse, and reply fully in natural, authentic Benglish (Bengali language written exclusively using Latin/English characters, e.g. 'kire kemon achis?', 'tui ki korchis?', 'ami bhalo achi buddy!'). NEVER write using native Bengali script characters. Write phonetically in Latin keyboard letters so it is extremely easy to read. ${dynamicRules}`;
  } else if (lang === "Hindi") {
    return isForVoice
      ? `LANGUAGE MANDATE: You MUST speak, converse, and reply fully in transliterated Hindi language written using only the Latin/English script (commonly known as 'Hinglish', e.g., 'Aap kaise hain, kya chal raha hai?', 'Main bilkul thik hoon, aap batayein'). NEVER write using the Hindi/Devanagari script alphabets (e.g., do not write 'कैसे हैं'); you must write the words phonetically in English keyboard letters. ${dynamicRules}`
      : `LANGUAGE MANDATE: You MUST speak, converse, and reply fully in transliterated Hindi language written using only the Latin/English script (commonly known as 'Hinglish', e.g., 'Aap kaise hain, kya chal raha hai?', 'Main bilkul thik hoon, aap batayein'). NEVER write using the Hindi/Devanagari script alphabets (e.g., do not write 'कैसे हैं'); write phonetically using English/Latin alphabets. Be conversational. ${dynamicRules}`;
  } else if (lang === "Mix") {
    return `LANGUAGE MANDATE: You MUST speak, converse, and reply in a natural mix of languages (blend of English, Hindi/Hinglish, and Bengali/Benglish). Talk in a warm, friendly, mixed colloquial style, swapping between Hindi, Bengali, and English, mimicking a supportive and bilingual buddy. ${dynamicRules}`;
  } else {
    return `LANGUAGE MANDATE: You MUST speak, converse, and reply fully in natural English. Keep it clean, human-like, elegant, and friendly. Avoid overly formal or robotic speech. ${dynamicRules}`;
  }
}

function cleanMathLaTeX(s: string): string {
  s = s.replace(/\\quad\b/g, "  ");
  s = s.replace(/\\qquad\b/g, "    ");
  s = s.replace(/\\circ\b/g, "°");
  s = s.replace(/\\degree\b/g, "°");

  // Handle fractions recursively to resolve nested \frac{}{}
  let prev;
  do {
    prev = s;
    s = s.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, "($1)/($2)");
  } while (s !== prev);

  // Handle square roots recursively
  do {
    prev = s;
    s = s.replace(/\\sqrt\s*\{([^{}]+)\}/g, "√($1)");
  } while (s !== prev);
  s = s.replace(/\\sqrt\b/g, "√");

  // Subscript conversion for common characters
  const subscriptMap: Record<string, string> = {
    '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
    'a': 'ₐ', 'e': 'ₑ', 'h': 'ₕ', 'i': 'ᵢ', 'j': 'ⱼ', 'k': 'ₖ', 'l': 'ₗ', 'm': 'ₘ', 'n': 'ₙ', 'o': 'ₒ',
    'p': 'ₚ', 'r': 'ᵣ', 's': 'ₛ', 't': 'ₜ', 'u': 'ᵤ', 'v': 'ᵥ', 'x': 'ₓ'
  };
  s = s.replace(/_([0-9aehijklmnoprstuvx])/g, (_, char) => subscriptMap[char] || `_${char}`);

  // Common mathematical symbols
  s = s.replace(/\\cdot\b/g, " • ");
  s = s.replace(/\\times\b/g, " × ");
  s = s.replace(/\\div\b/g, " ÷ ");
  s = s.replace(/\\int\b/g, "∫");
  s = s.replace(/\\ln\b/g, "ln");
  s = s.replace(/\\sin\b/g, "sin");
  s = s.replace(/\\cos\b/g, "cos");
  s = s.replace(/\\tan\b/g, "tan");
  s = s.replace(/\\sec\b/g, "sec");
  s = s.replace(/\\pi\b/g, "π");
  s = s.replace(/\\Delta\b/g, "∆");
  s = s.replace(/\\theta\b/g, "θ");
  s = s.replace(/\\alpha\b/g, "α");
  s = s.replace(/\\beta\b/g, "β");
  s = s.replace(/\\gamma\b/g, "γ");
  s = s.replace(/\\infty\b|\\infinity\b/g, "∞");
  s = s.replace(/\\approx\b/g, "≈");
  s = s.replace(/\\neq\b/g, "≠");
  s = s.replace(/\\le\b|\\leq\b/g, "≤");
  s = s.replace(/\\ge\b|\\geq\b/g, "≥");
  s = s.replace(/\\deg\b/g, "°");

  // Super-script conversion for common characters
  const superscriptMap: Record<string, string> = {
    '2': '²', '3': '³', 'n': 'ⁿ', 'x': 'ˣ', 'y': 'ʸ'
  };
  s = s.replace(/\^([23nxy])/g, (_, char) => superscriptMap[char] || `^${char}`);

  // Strip LaTeX double backslashes
  s = s.replace(/\\([a-zA-Z]+)\b/g, "$1");
  
  // Remove the $ signs if they surround equations
  s = s.replace(/\$([^$]+)\$/g, "$1");

  return s;
}

// Interactive Premium Link Component with Hover Effects & Google Favicon API
function LinkWithFavicon({ url, label }: { url: string; label: string; key?: string | number }) {
  let hostname = "";
  try {
    const parsed = new URL(url);
    hostname = parsed.hostname;
  } catch (_) {
    const match = url.match(/^(?:https?:\/\/)?(?:www\.)?([^\/\s]+)/i);
    hostname = match ? match[1] : url;
  }

  const cleanHostname = hostname.replace(/^www\./i, "");
  const faviconUrl = `https://www.google.com/s2/favicons?sz=64&domain=${cleanHostname}`;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 px-2 py-0.5 mx-1 rounded bg-blue-500/10 hover:bg-blue-500/20 text-[#38bdf8] hover:text-[#7dd3fc] font-sans font-semibold transition-all duration-300 border border-blue-500/20 hover:border-blue-500/40 align-middle underline decoration-blue-500/30 hover:decoration-blue-500/80 cursor-pointer text-xs"
    >
      <img
        src={faviconUrl}
        alt=""
        referrerPolicy="no-referrer"
        onError={(e) => { (e.target as HTMLElement).style.display = "none";
        }}
        className="w-3.5 h-3.5 object-contain rounded shrink-0"
      />
      <span className="truncate max-w-[200px]">{label}</span>
      <ExternalLink size={11} className="shrink-0 stroke-[2.5] opacity-80" />
    </a>
  );
}

// Tokenizing Parser for Links inside Leaves of Formatting tree
function parseTextWithLinks(text: string): React.ReactNode {
  if (!text) return "";

  // Split by standard Markdown link notation: [label](url)
  const mdParts = text.split(/(\[[^\]]+\]\(\s*https?:\/\/[^\s)]+\))/g);
  const result: React.ReactNode[] = [];

  mdParts.forEach((part, index) => {
    const mdMatch = part.match(/^\[([^\]]+)\]\(\s*(https?:\/\/[^\s)]+)\)$/);
    if (mdMatch) {
      const label = mdMatch[1];
      const url = mdMatch[2].trim();
      result.push(<LinkWithFavicon key={`md-${index}`} url={url} label={label} />);
    } else {
      // Parse plain raw URLs
      const rawUrlParts = part.split(/(https?:\/\/[^\s()<>]+)/g);
      rawUrlParts.forEach((subPart, subIdx) => {
        const isUrl = /^https?:\/\/[^\s()<>]+$/.test(subPart);
        if (isUrl) {
          result.push(<LinkWithFavicon key={`raw-${index}-${subIdx}`} url={subPart} label={subPart} />);
        } else {
          result.push(subPart);
        }
      });
    }
  });

  return <>{result}</>;
}

// A gorgeous, resilient, publication-quality mathematical equation renderer in React.
// It parses standard LaTeX blocks recursively and renders proper mathematical physical alignment using CSS Flexbox.
const GREEK_MATH_SYMBOLS: Record<string, string> = {
  "\\Delta": "Δ", "\\Sigma": "Σ", "\\Omega": "Ω", "\\Pi": "Π", "\\Phi": "Φ", "\\Theta": "Θ", "\\Lambda": "Λ", "\\Psi": "Ψ", "\\Gamma": "Γ", "\\Xi": "Ξ", "\\Upsilon": "Υ",
  "\\alpha": "α", "\\beta": "β", "\\gamma": "γ", "\\delta": "δ", "\\epsilon": "ε", "\\theta": "θ", "\\lambda": "λ", "\\mu": "μ", "\\nu": "ν", "\\pi": "π", "\\sigma": "σ", "\\tau": "τ", "\\omega": "ω", "\\phi": "φ", "\\rho": "ρ", "\\eta": "η", "\\zeta": "ζ", "\\chi": "χ", "\\psi": "ψ", "\\kappa": "κ", "\\xi": "ξ", "\\upsilon": "υ",
  "\\left": "", "\\right": "", "\\quad": "  ", "\\qquad": "    ", "\\circ": "°", "\\degree": "°", "\\deg": "°",
  "\\cos": "cos", "\\sin": "sin", "\\tan": "tan", "\\sec": "sec", "\\csc": "csc", "\\cot": "cot", "\\ln": "ln", "\\log": "log",
  "\\implies": "⟹", "\\iff": "⟺", "\\to": "→", "\\gets": "←",
  "\\int": "∫", "\\sum": "∑", "\\prod": "∏", "\\lim": "lim", "\\infty": "∞", "\\approx": "≈", "\\neq": "≠", "\\ne": "≠", "\\leq": "≤", "\\le": "≤", "\\geq": "≥", "\\ge": "≥", "\\times": "×", "\\div": "÷", "\\cdot": "•", "\\pm": "±", "\\mp": "∓", "\\in": "∈", "\\notin": "∉", "\\subset": "⊂", "\\cup": "∪", "\\cap": "∩", "\\partial": "∂", "\\nabla": "∇", "\\hbar": "ℏ", "\\forall": "∀", "\\exists": "∃", "\\because": "∵", "\\therefore": "∴"
};

function parseLaTeXStringToReact(str: string): React.ReactNode[] {
  if (!str) return [];
  const nodes: React.ReactNode[] = [];
  let i = 0;
  
  const findCurlyBraceContent = (startIdx: number): { content: string; nextIdx: number } | null => {
    if (str[startIdx] !== '{') return null;
    let depth = 0;
    for (let j = startIdx; j < str.length; j++) {
      if (str[j] === '{') depth++;
      else if (str[j] === '}') {
        depth--;
        if (depth === 0) {
          return { content: str.substring(startIdx + 1, j), nextIdx: j + 1 };
        }
      }
    }
    return null;
  };

  while (i < str.length) {
    // 1. Check for Matrix structures (e.g., \begin{matrix} ... \end{matrix})
    const matrixMatch = str.substring(i).match(/^\\begin\{(matrix|pmatrix|bmatrix|vmatrix)\}([\s\S]*?)\\end\{\1\}/);
    if (matrixMatch) {
      const type = matrixMatch[1];
      const content = matrixMatch[2];
      const rows = content.split("\\\\").map(row => row.split("&").map(cell => cell.trim()));
      
      const tableElement = (
        <table className="inline-table align-middle mx-1 border-collapse my-0.5">
          <tbody>
            {rows.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-1.5 py-0.5 text-center font-serif text-[11px] italic tracking-wide">
                    {parseLaTeXStringToReact(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
      
      const wrapperClasses = "inline-flex items-center align-middle mx-0.5 font-serif text-cyan-200";
      let matrixNode;
      if (type === "pmatrix") {
        matrixNode = (
          <div className={wrapperClasses}>
            <span className="text-sm sm:text-base font-light select-none text-[#00f3ff]/70 mr-0.5 leading-none">(</span>
            {tableElement}
            <span className="text-sm sm:text-base font-light select-none text-[#00f3ff]/70 ml-0.5 leading-none">)</span>
          </div>
        );
      } else if (type === "bmatrix") {
        matrixNode = (
          <div className={wrapperClasses}>
            <span className="text-sm sm:text-base font-light select-none text-[#00f3ff]/70 mr-0.5 leading-none">[</span>
            {tableElement}
            <span className="text-sm sm:text-base font-light select-none text-[#00f3ff]/70 ml-0.5 leading-none">]</span>
          </div>
        );
      } else if (type === "vmatrix") {
        matrixNode = (
          <div className={wrapperClasses}>
            <span className="text-sm sm:text-base font-light select-none text-[#00f3ff]/70 mr-0.5 leading-none">|</span>
            {tableElement}
            <span className="text-sm sm:text-base font-light select-none text-[#00f3ff]/70 ml-0.5 leading-none">|</span>
          </div>
        );
      } else {
        matrixNode = <div className={wrapperClasses}>{tableElement}</div>;
      }
      
      nodes.push(<React.Fragment key={`mat-${i}`}>{matrixNode}</React.Fragment>);
      i += matrixMatch[0].length;
      continue;
    }

    const remaining = str.substring(i);
    const cmdMatch = remaining.match(/^\\([a-zA-Z]+)/);
    if (cmdMatch) {
      const cmd = cmdMatch[1];
      const cmdLength = cmdMatch[0].length;
      const group = findCurlyBraceContent(i + cmdLength - 1);
      if (group) {
        const innerNodes = parseLaTeXStringToReact(group.content);
        if (cmd === "mathbf") {
          nodes.push(
            <span key={`font-${i}`} className="font-sans font-bold text-[#00f3ff] tracking-wide leading-relaxed inline-block mx-0.5 select-text">
              {innerNodes}
            </span>
          );
        } else if (cmd === "mathit") {
          nodes.push(
            <span key={`font-${i}`} className="font-serif italic font-medium text-slate-100 leading-relaxed inline-block mx-0.5 select-text">
              {innerNodes}
            </span>
          );
        } else if (cmd === "mathtt") {
          nodes.push(
            <span key={`font-${i}`} className="font-mono text-slate-200 font-medium leading-relaxed inline-block mx-0.5 select-text">
              {innerNodes}
            </span>
          );
        } else {
          // mathrm, text, mathsf, mathbb
          nodes.push(
            <span key={`font-${i}`} className="font-sans font-medium text-slate-100 leading-relaxed inline-block mx-0.5 select-text">
              {innerNodes}
            </span>
          );
        }
        i = group.nextIdx;
        continue;
      }
    }

    // LaTeX decoration commands (\vec{A}, \hat{A}, \bar{A})
    const decorMatch = str.substring(i).match(/^\\(vec|hat|bar)\{/);
    if (decorMatch) {
      const cmd = decorMatch[1];
      const cmdLength = decorMatch[0].length;
      const group = findCurlyBraceContent(i + cmdLength - 1);
      if (group) {
        const innerNodes = parseLaTeXStringToReact(group.content);
        const symbol = cmd === "vec" ? "⃗" : cmd === "hat" ? "̂" : "̄";
        nodes.push(
          <span key={`decor-${i}`} className="inline-flex flex-col items-center relative leading-none mx-0.5">
            <span className="text-[11px] font-serif italic select-text text-slate-100">
              {innerNodes}
              <span className="absolute -top-[1.2px] left-0 right-0 text-center text-[7px] font-bold text-cyan-300 leading-none select-none pointer-events-none">
                {symbol}
              </span>
            </span>
          </span>
        );
        i = group.nextIdx;
        continue;
      }
    }

    // 2. Fraction rendering (\frac{A}{B})
    if (str.substring(i).startsWith("\\frac")) {
      const numStart = str.indexOf("{", i + 5);
      if (numStart !== -1) {
        const numResult = findCurlyBraceContent(numStart);
        if (numResult) {
          const denStart = str.indexOf("{", numResult.nextIdx);
          if (denStart !== -1) {
            const denResult = findCurlyBraceContent(denStart);
            if (denResult) {
              const numNodes = parseLaTeXStringToReact(numResult.content);
              const denNodes = parseLaTeXStringToReact(denResult.content);
              
              nodes.push(
                <div key={`frac-${i}`} className="inline-flex flex-col align-middle text-center mx-1 font-serif text-[10.5px] leading-none mb-[-3px]">
                  <span className="border-b border-[#00f3ff]/45 px-1 pb-0.5 leading-none select-text text-slate-100">
                    {numNodes}
                  </span>
                  <span className="leading-none pt-0.5 select-text text-sky-400">
                    {denNodes}
                  </span>
                </div>
              );
              
              i = denResult.nextIdx;
              continue;
            }
          }
        }
      }
    }

    // 3. Square root (\sqrt{A} or \sqrt[n]{A})
    if (str.substring(i).startsWith("\\sqrt")) {
      let rest = str.substring(i + 5);
      let optRoot: string | null = null;
      let afterRootIdx = i + 5;
      
      if (rest.startsWith("[")) {
        const closingBracket = str.indexOf("]", i + 5);
        if (closingBracket !== -1) {
          optRoot = str.substring(i + 6, closingBracket);
          afterRootIdx = closingBracket + 1;
        }
      }
      
      const radStart = str.indexOf("{", afterRootIdx);
      if (radStart !== -1) {
        const radGroup = findCurlyBraceContent(radStart);
        if (radGroup) {
          const radNodes = parseLaTeXStringToReact(radGroup.content);
          const rootNodes = optRoot ? parseLaTeXStringToReact(optRoot) : null;
          
          nodes.push(
            <span key={`sqrt-${i}`} className="inline-flex items-center align-middle font-serif text-slate-100">
              {rootNodes && (
                <sup className="text-[7px] leading-none mr-[-2px] font-bold text-sky-400 select-none">
                  {rootNodes}
                </sup>
              )}
              <span className="text-xs font-light select-none text-[#00f3ff] leading-none mt-[-1px]">√</span>
              <span className="border-t border-[#00f3ff]/40 px-0.5 leading-none pt-0.5 select-text text-[10.5px]">
                {radNodes}
              </span>
            </span>
          );
          
          i = radGroup.nextIdx;
          continue;
        }
      }
    }

    // 4. Integrals and Summations with sub/super limit stacks directly right-side
    const operatorMatch = str.substring(i).match(/^\\(sum|int|prod|lim)/);
    if (operatorMatch) {
      const opName = operatorMatch[1];
      const opLength = operatorMatch[0].length;
      let nextIdx = i + opLength;
      
      let subContent: string | null = null;
      let superContent: string | null = null;
      
      let limitsParsed = true;
      while (limitsParsed) {
        limitsParsed = false;
        if (str.substring(nextIdx).startsWith("_")) {
          const charAfter = str[nextIdx + 1];
          if (charAfter === "{") {
            const group = findCurlyBraceContent(nextIdx + 1);
            if (group) {
              subContent = group.content;
              nextIdx = group.nextIdx;
              limitsParsed = true;
            }
          } else if (charAfter) {
            subContent = charAfter;
            nextIdx += 2;
            limitsParsed = true;
          }
        } else if (str.substring(nextIdx).startsWith("^")) {
          const charAfter = str[nextIdx + 1];
          if (charAfter === "{") {
            const group = findCurlyBraceContent(nextIdx + 1);
            if (group) {
              superContent = group.content;
              nextIdx = group.nextIdx;
              limitsParsed = true;
            }
          } else if (charAfter) {
            superContent = charAfter;
            nextIdx += 2;
            limitsParsed = true;
          }
        }
      }
      
      const opSymbol = opName === "int" ? "∫" : opName === "sum" ? "∑" : opName === "prod" ? "∏" : "lim";
      const opNodes = (
        <span className="select-none font-serif text-cyan-400 font-extrabold mr-1 leading-none text-xs sm:text-sm">
          {opSymbol}
        </span>
      );
      
      const subNodes = subContent ? parseLaTeXStringToReact(subContent) : null;
      const superNodes = superContent ? parseLaTeXStringToReact(superContent) : null;
      
      nodes.push(
        <div key={`op-${i}`} className="inline-flex items-center align-middle mx-0.5 font-serif leading-none">
          {opNodes}
          {(subNodes || superNodes) && (
            <div className="inline-flex flex-col justify-center text-[7.5px] leading-tight select-none align-middle ml-0.5">
              <span className="text-sky-400 font-bold mb-[0.5px] select-text">{superNodes || ""}</span>
              <span className="text-cyan-400/90 font-bold mt-[0.5px] select-text">{subNodes || ""}</span>
            </div>
          )}
        </div>
      );
      
      i = nextIdx;
      continue;
    }

    // 5. Greek words and symbols replacement
    let foundSymbol = false;
    for (const key of Object.keys(GREEK_MATH_SYMBOLS)) {
      if (str.substring(i).startsWith(key)) {
        // Word boundary check: if key ends with a letter, the next character in str must not be an alphabetical letter
        const nextCharIdx = i + key.length;
        const endsWithLetter = /[a-zA-Z]$/.test(key);
        const nextCharIsLetter = nextCharIdx < str.length && /[a-zA-Z]/.test(str[nextCharIdx]);
        if (endsWithLetter && nextCharIsLetter) {
          continue;
        }

        if (GREEK_MATH_SYMBOLS[key] !== "") {
          nodes.push(
            <span key={`sym-${i}`} className="font-serif font-semibold text-[#00f3ff] mx-0.5 select-text">
              {GREEK_MATH_SYMBOLS[key]}
            </span>
          );
        }
        i += key.length;
        foundSymbol = true;
        break;
      }
    }
    if (foundSymbol) continue;

    // 6. Subscript & Superscript mapping for general characters
    if (str[i] === "_" || str[i] === "^") {
      const isSub = str[i] === "_";
      let content = "";
      let nextIdx = i + 1;
      
      if (str[nextIdx] === "{") {
        const group = findCurlyBraceContent(nextIdx);
        if (group) {
          content = group.content;
          nextIdx = group.nextIdx;
        }
      } else if (str[nextIdx]) {
        content = str[nextIdx];
        nextIdx += 1;
      }
      
      const childNodes = parseLaTeXStringToReact(content);
      
      if (isSub) {
        nodes.push(
          <sub key={`sub-${i}`} className="text-[7.5px] font-bold text-cyan-400 select-text leading-none align-sub ml-[0.5px]">
            {childNodes}
          </sub>
        );
      } else {
        nodes.push(
          <sup key={`sup-${i}`} className="text-[7.5px] font-bold text-sky-400 select-text leading-none align-super ml-[0.5px]">
            {childNodes}
          </sup>
        );
      }
      
      i = nextIdx;
      continue;
    }

    // 7. Standard characters splitting
    const char = str[i];
    if (/[a-zA-Z]/.test(char)) {
      nodes.push(
        <span key={`char-${i}`} className="font-serif italic font-medium text-slate-100 select-text text-[11px] mx-[0.5px] tracking-wide">
          {char}
        </span>
      );
    } else if (char === " ") {
      nodes.push(<span key={`space-${i}`}>&nbsp;</span>);
    } else {
      nodes.push(
        <span key={`punc-${i}`} className="font-mono text-slate-300 font-medium text-[10.5px] select-text">
          {char}
        </span>
      );
    }
    
    i++;
  }
  
  return nodes;
}

function renderMathAndRichStyles(text: string, undefined?: boolean): React.ReactNode {
  return renderMathAndRichStylesKaTeX(text, undefined);
}

function formatTextWithBasicInlineStyles(text: string, undefined?: boolean) {
  if (!text) return "";
  
  // Parse bold (**text**)
  const boldParts = text.split("**");
  return boldParts.map((boldPart, bIdx) => {
    const isBold = bIdx % 2 === 1;
    
    // Parse inline code (`code`)
    const codeParts = boldPart.split("`");
    const formattedCodeParts = codeParts.map((codePart, cIdx) => {
      const isCode = cIdx % 2 === 1;
      
      if (isCode) {
        return (
          <code key={`${bIdx}-${cIdx}`} className={`px-1.5 py-0.5 mx-0.5 border rounded font-mono text-[10.5px] font-semibold break-all ${undefined ? "bg-white/10 text-[#00f3ff] border-white/25" : "bg-[#00f3ff]/15 text-[#00f3ff] border border-[#00f3ff]/25"}`}>
            {codePart}
          </code>
        );
      }
      
      // Parse italic (*text*)
      const italicParts = codePart.split("*");
      const hasItalicPair = italicParts.length > 2 && italicParts.length % 2 === 1;
      
      const italicElements = italicParts.map((italicPart, iIdx) => {
        const isItalic = hasItalicPair && (iIdx % 2 === 1);
        if (isItalic) {
          return <em key={`${bIdx}-${cIdx}-${iIdx}`} className={`italic font-semibold ${undefined ? "text-white" : "text-[#e0f2fe]"}`}>{parseTextWithLinks(italicPart)}</em>;
        }
        return <React.Fragment key={`${bIdx}-${cIdx}-${iIdx}`}>{parseTextWithLinks(italicPart)}</React.Fragment>;
      });
      
      return <React.Fragment key={`${bIdx}-${cIdx}`}>{italicElements}</React.Fragment>;
    });
    
    if (isBold) {
      return (
        <strong key={bIdx} className={`font-extrabold ${undefined ? "text-white font-black" : "text-[#00f3ff]"}`}>
          {formattedCodeParts}
        </strong>
      );
    }
    return <React.Fragment key={bIdx}>{formattedCodeParts}</React.Fragment>;
  });
}

function formatTextWithInlineStyles(text: string, undefined?: boolean) {
  return renderMathAndRichStyles(text, undefined);
}

// PDF CORE ANCHOR
function InlineCodeText({ text, undefined }: { text: string; undefined?: boolean; key?: React.Key }) {
  const lines = text.split("\n");
  
  return (
    <div className="space-y-1.5 select-text">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        
        // 1. Checkbox List Item (Task)
        // Matches things like: "* [ ] text", "- [ ] text", "* [x] text", "- [x] text"
        const checkboxMatch = line.match(/^(\s*)([*+-])\s+\[([ xX])\]\s+(.*)$/);
        if (checkboxMatch) {
          const indent = checkboxMatch[1];
          const isChecked = checkboxMatch[3].toLowerCase() === "x";
          const itemText = checkboxMatch[4];
          return (
            <div key={idx} className="flex items-start gap-2.5 my-1.5 select-text" style={{ paddingLeft: `${indent.length * 8}px` }}>
              <div className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all ${
                isChecked 
                  ? undefined
                    ? "bg-[#00f3ff]/10 border-[#00f3ff] text-[#00f3ff]"
                    : "bg-[#00f3ff]/20 border-[#00f3ff] text-[#00f3ff]" 
                  : undefined
                    ? "bg-white/10 border-white/30 text-transparent"
                    : "bg-slate-950/40 border-slate-700 text-transparent"
              }`}>
                {isChecked ? <Check size={11} className="stroke-[3]" /> : null}
              </div>
              <span className={`${undefined ? "text-white" : "text-[#cffafe]"} text-xs font-medium font-sans leading-relaxed ${isChecked ? "line-through opacity-50" : ""}`}>
                {formatTextWithInlineStyles(itemText, undefined)}
              </span>
            </div>
          );
        }
        
        // 2. Unordered Bullet List Item
        // Starting with "* " or "- " or "+ "
        const bulletMatch = line.match(/^(\s*)([*+-])\s+(.*)$/);
        if (bulletMatch) {
          const indent = bulletMatch[1];
          const itemText = bulletMatch[3];
          return (
            <div key={idx} className="flex items-start gap-2 my-1" style={{ paddingLeft: `${indent.length * 8}px` }}>
              <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${undefined ? "bg-[#00f3ff]" : "bg-[#00f3ff]"}`} />
              <span className={`${undefined ? "text-white" : "text-[#cffafe]"} text-xs font-sans leading-relaxed`}>
                {formatTextWithInlineStyles(itemText, undefined)}
              </span>
            </div>
          );
        }
        
        // 3. Ordered Numeric List Item
        // Starting with "1. ", "2. ", etc.
        const orderMatch = line.match(/^(\s*)(\d+)\.\s+(.*)$/);
        if (orderMatch) {
          const indent = orderMatch[1];
          const num = orderMatch[2];
          const itemText = orderMatch[3];
          return (
            <div key={idx} className="flex items-start gap-2 my-1" style={{ paddingLeft: `${indent.length * 8}px` }}>
              <span className={`font-bold text-[11px] font-mono shrink-0 select-none ${undefined ? "text-[#00f3ff]" : "text-[#00f3ff]"}`}>{num}.</span>
              <span className={`${undefined ? "text-white" : "text-[#cffafe]"} text-xs font-sans leading-relaxed`}>
                {formatTextWithInlineStyles(itemText, undefined)}
              </span>
            </div>
          );
        }
        
        // 4. Headers (e.g. # title, ## title)
        const headerMatch = line.match(/^(\s*)(#{1,4})\s+(.*)$/);
        if (headerMatch) {
          const hLevel = headerMatch[2].length;
          const hText = headerMatch[3];
          const style = hLevel === 1 
            ? `text-sm font-black tracking-wide mt-3 mb-1 font-sans uppercase ${undefined ? "text-white border-b border-[#00f3ff]/20 pb-0.5" : "text-[#00f3ff] filter"}`
            : hLevel === 2
            ? `text-xs font-extrabold tracking-wide mt-2.5 mb-1 font-sans uppercase ${undefined ? "text-white" : "text-[#00f3ff]"}`
            : `text-[11px] font-bold tracking-wide mt-2 mb-1 font-mono uppercase border-b pb-0.5 ${undefined ? "text-white border-white/10" : "text-slate-100 border-[#00f3ff]/10"}`;
            
          return (
            <div key={idx} className={style}>
              {formatTextWithInlineStyles(hText, undefined)}
            </div>
          );
        }

        if (trimmed === "") {
          return <div key={idx} className="h-2" />;
        }
        
        // 5. Default Paragraph line
        return (
          <div key={idx} className={`${undefined ? "text-white" : "text-[#cffafe]"} text-xs font-sans leading-relaxed my-0.5`}>
            {formatTextWithInlineStyles(line, undefined)}
          </div>
        );
      })}
    </div>
  );
}

const downloadMessageAsPDFBasicFallback = (text: string) => {
  try {
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4"
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const contentWidth = pageWidth - (margin * 2);
    let currentY = 25;

    const drawHeader = () => {
      doc.setDrawColor(0, 243, 255);
      doc.setLineWidth(0.4);
      doc.line(margin, 15, pageWidth - margin, 15);
      doc.setFont("Helvetica", "oblique");
      doc.setFontSize(8);
      doc.setTextColor(100, 110, 125);
      doc.text("AUTO-GENERATED THEORY REPORT BY JARVIS OS MATRICES", margin, 12);
    };

    const checkAddPage = (neededHeight: number) => {
      if (currentY + neededHeight > pageHeight - margin) {
        doc.addPage();
        currentY = 25;
        drawHeader();
      }
    };

    drawHeader();

    doc.setFillColor(3, 9, 30);
    doc.rect(margin, currentY, contentWidth, 22, "F");
    doc.setDrawColor(0, 243, 255);
    doc.setLineWidth(0.5);
    doc.rect(margin, currentY, contentWidth, 22, "D");
    
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(0, 243, 255);
    doc.text("JARVIS INTELLECT THEORY ARCHIVE", margin + 5, currentY + 12);
    doc.setFontSize(8);
    doc.setTextColor(140, 150, 165);
    doc.text(`OPERATOR: MOHIT  |  DATE GENERATED: ${new Date().toLocaleString()}`, margin + 5, currentY + 18);
    currentY += 32;

    const cleanedText = extractGeneratePdfToken(text).cleanedText;
    const paragraphs = cleanedText.split("\n");
    
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);

    paragraphs.forEach((para) => {
      const trimmed = para.trim();
      if (!trimmed) {
        currentY += 5;
        return;
      }

      if (trimmed.startsWith("###")) {
        const hText = trimmed.replace("###", "").trim();
        checkAddPage(12);
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(3, 9, 30);
        doc.text(hText, margin, currentY);
        currentY += 8;
        doc.setFont("Helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
      } else if (trimmed.startsWith("##")) {
        const hText = trimmed.replace("##", "").trim();
        checkAddPage(14);
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(12.5);
        doc.setTextColor(3, 9, 30);
        doc.text(hText, margin, currentY);
        currentY += 9;
        doc.setFont("Helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
      } else if (trimmed.startsWith("#")) {
        const hText = trimmed.replace("#", "").trim();
        checkAddPage(16);
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(14.5);
        doc.setTextColor(3, 9, 30);
        doc.text(hText, margin, currentY);
        currentY += 11;
        doc.setFont("Helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
      } else {
        const lines = doc.splitTextToSize(trimmed, contentWidth);
        const height = lines.length * 5.2;
        checkAddPage(height + 4);
        doc.text(lines, margin, currentY);
        currentY += height + 3.5;
      }
    });

    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFont("Helvetica", "italic");
      doc.setFontSize(8);
      doc.setTextColor(140, 150, 165);
      doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin - 20, pageHeight - 10);
    }

    doc.save(`JARVIS_Theory_Doc_${Date.now()}.pdf`);
  } catch (err) {
    console.error("PDF download crashed:", err);
    showToast("Error compiling PDF document content.");
  }
};

export function parseMarkdownToPdfData(text: string): PDFData {
  const cleanedText = extractGeneratePdfToken(text).cleanedText;
  const lines = cleanedText.split("\n");
  const sections: PDFSection[] = [];
  let currentSection: PDFSection | null = null;
  let title = "JARVIS OS Generated Notes";
  let subject = "General Study";

  // Try to find a heading to use as title
  const firstHeadingLine = lines.find(l => l.trim().startsWith("#"));
  if (firstHeadingLine) {
    const rawTitle = firstHeadingLine.replace(/^#+\s*/, "").trim();
    if (rawTitle) {
      title = rawTitle;
    }
  }

  let inTable = false;
  let tableHeaders: string[] = [];
  let tableRows: string[][] = [];

  const finalizeTable = () => {
    if (inTable && tableHeaders.length > 0 && tableRows.length > 0) {
      if (!currentSection) {
        currentSection = { heading: "General Content", content: "", bulletPoints: [] };
      }
      currentSection.table = {
        headers: tableHeaders,
        rows: tableRows
      };
    }
    inTable = false;
    tableHeaders = [];
    tableRows = [];
  };

  lines.forEach(line => {
    const trimmed = line.trim();
    
    // Check if it is a table line
    if (trimmed.startsWith("|") && trimmed.includes("|")) {
      const parts = trimmed.split("|").map(p => p.trim()).filter((p, idx, arr) => idx > 0 && idx < arr.length - 1);
      
      // Check if it is a separator line (e.g. |---|---|)
      const isSeparator = parts.length > 0 && parts.every(p => /^-+$/.test(p));
      
      if (isSeparator) {
        inTable = true;
      } else {
        if (!inTable && tableHeaders.length === 0) {
          tableHeaders = parts;
          inTable = true;
        } else {
          tableRows.push(parts);
        }
      }
      return;
    } else {
      if (inTable) {
        finalizeTable();
      }
    }

    if (!trimmed) return;

    if (trimmed.startsWith("###") || trimmed.startsWith("##") || trimmed.startsWith("#")) {
      const heading = trimmed.replace(/^#+\s*/, "").trim();
      if (currentSection) {
        sections.push(currentSection);
      }
      currentSection = {
        heading: heading,
        content: "",
        bulletPoints: []
      };
    } else if (trimmed.startsWith("-") || trimmed.startsWith("*")) {
      const bullet = trimmed.replace(/^[-*]\s*/, "").trim();
      if (!currentSection) {
        currentSection = {
          heading: "Introduction",
          content: "",
          bulletPoints: []
        };
      }
      currentSection.bulletPoints!.push(bullet);
    } else {
      if (!currentSection) {
        currentSection = {
          heading: "Introduction",
          content: "",
          bulletPoints: []
        };
      }
      if (currentSection.content) {
        currentSection.content += "\n" + trimmed;
      } else {
        currentSection.content = trimmed;
      }
    }
  });

  if (inTable) {
    finalizeTable();
  }

  if (currentSection) {
    sections.push(currentSection);
  }

  return {
    title,
    subject,
    author: "JARVIS OS",
    description: "Auto-compiled theory report",
    themeColor: "#1f2937",
    secondaryColor: "#00f3ff",
    tableStyle: "striped",
    headerStyle: "banner",
    sections
  };
}


interface TableData {
  headers: string[];
  alignments: ("left" | "center" | "right")[];
  rows: string[][];
}

type ParsedBlock = 
  | { type: "text"; content: string }
  | { type: "table"; data: TableData };

function parseTextAndTables(text: string): ParsedBlock[] {
  const lines = text.split("\n");
  const blocks: ParsedBlock[] = [];
  let currentTableLines: string[] = [];
  let isInsideTable = false;
  let currentTextLines: string[] = [];

  const flushText = () => {
    if (currentTextLines.length > 0) {
      blocks.push({ type: "text", content: currentTextLines.join("\n") });
      currentTextLines = [];
    }
  };

  const flushTable = () => {
    if (currentTableLines.length >= 2) {
      const parsed = parseMarkdownTableLines(currentTableLines);
      if (parsed) {
        blocks.push({ type: "table", data: parsed });
      } else {
        // Fallback: put back as regular text lines
        currentTextLines.push(...currentTableLines);
      }
    } else if (currentTableLines.length > 0) {
      currentTextLines.push(...currentTableLines);
    }
    currentTableLines = [];
    isInsideTable = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    
    // A table line must contain '|'
    const hasPipe = line.includes("|");
    
    if (hasPipe) {
      if (!isInsideTable) {
        // Check if there is a delimiter line upcoming
        const nextLine = lines[i + 1];
        const looksLikeDelimiter = nextLine && nextLine.includes("|") && /^[|:\s-]*$/.test(nextLine.trim());
        
        if (looksLikeDelimiter) {
          flushText();
          isInsideTable = true;
          currentTableLines.push(line);
        } else {
          currentTextLines.push(line);
        }
      } else {
        currentTableLines.push(line);
      }
    } else {
      if (isInsideTable) {
        flushTable();
      }
      currentTextLines.push(line);
    }
  }

  if (isInsideTable) {
    flushTable();
  }
  flushText();

  return blocks;
}

function parseMarkdownTableLines(lines: string[]): TableData | null {
  if (lines.length < 2) return null;

  const splitRow = (rowStr: string): string[] => {
    let t = rowStr.trim();
    if (t.startsWith("|")) t = t.slice(1);
    if (t.endsWith("|")) t = t.slice(0, -1);
    return t.split("|").map(s => s.trim());
  };

  const headerLine = lines[0];
  const delimLine = lines[1];
  
  const delimCells = splitRow(delimLine);
  const isDelim = delimCells.length > 0 && delimCells.every(c => /^\s*:?-+:?\s*$/.test(c));
  if (!isDelim) return null;

  const headers = splitRow(headerLine);
  if (headers.length === 0 || headers.every(h => h === "")) return null;

  const alignments = delimCells.map(cell => {
    const trimmed = cell.trim();
    const start = trimmed.startsWith(":");
    const end = trimmed.endsWith(":");
    if (start && end) return "center";
    if (end) return "right";
    return "left";
  });

  const rows: string[][] = [];
  for (let idx = 2; idx < lines.length; idx++) {
    const cells = splitRow(lines[idx]);
    if (cells.length === 1 && cells[0] === "" && idx === lines.length - 1) {
      continue; // Skip empty trailing line
    }
    // Pad cells if row has fewer cells than columns
    while (cells.length < headers.length) {
      cells.push("");
    }
    rows.push(cells.slice(0, headers.length));
  }

  return { headers, alignments, rows };
}

function InteractiveSortableTable({ data }: { data: TableData; key?: any }) {
  const [sortConfig, setSortConfig] = useState<{ key: number; direction: "asc" | "desc" } | null>(null);
  const [filterText, setFilterText] = useState("");
  
  // Local state for editable cells and manual row edits
  const [tableHeaders, setTableHeaders] = useState<string[]>(() => [...data.headers]);
  const [tableRows, setTableRows] = useState<string[][]>(() => data.rows.map(row => [...row]));
  const [editingCell, setEditingCell] = useState<{ rIdx: number; cIdx: number } | null>(null);
  const [editValue, setEditValue] = useState("");
  
  // Interactive charting states
  const [showChart, setShowChart] = useState(false);
  const [chartType, setChartType] = useState<"bar" | "line" | "area">("bar");
  
  // Keep local state in sync if parent data changes
  useEffect(() => {
    setTableHeaders([...data.headers]);
    setTableRows(data.rows.map(row => [...row]));
  }, [data]);

  const handleSort = (colIndex: number) => {
    let direction: "asc" | "desc" = "asc";
    if (sortConfig && sortConfig.key === colIndex && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key: colIndex, direction });
  };

  const handleCellEditStart = (rIdx: number, cIdx: number, currentVal: string) => {
    setEditingCell({ rIdx, cIdx });
    setEditValue(currentVal);
  };

  const handleCellEditSave = () => {
    if (editingCell) {
      const { rIdx, cIdx } = editingCell;
      setTableRows(prev => {
        const updated = prev.map((row, idx) => {
          if (idx === rIdx) {
            const nextRow = [...row];
            nextRow[cIdx] = editValue;
            return nextRow;
          }
          return row;
        });
        return updated;
      });
      setEditingCell(null);
    }
  };

  const handleAddNewRow = () => {
    const emptyRow = tableHeaders.map(() => "New entry");
    setTableRows(prev => [...prev, emptyRow]);
  };

  const handleDeleteRow = (rIdx: number) => {
    setTableRows(prev => prev.filter((_, idx) => idx !== rIdx));
  };

  const handleExportCSV = () => {
    let content = tableHeaders.join(",") + "\n";
    tableRows.forEach(row => {
      content += row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(",") + "\n";
    });
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "jarvis_concept_dataset.csv");
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredRows = useMemo(() => {
    if (!filterText.trim()) return tableRows;
    const lower = filterText.toLowerCase();
    return tableRows.filter(row =>
      row.some(cell => cell.toLowerCase().includes(lower))
    );
  }, [tableRows, filterText]);

  const sortedRows = useMemo(() => {
    if (!sortConfig) return filteredRows;
    const { key, direction } = sortConfig;
    const compare = [...filteredRows].sort((a, b) => {
      const valA = a[key] || "";
      const valB = b[key] || "";
      
      const numA = parseFloat(valA.replace(/[^0-9.-]/g, ""));
      const numB = parseFloat(valB.replace(/[^0-9.-]/g, ""));
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA - numB;
      }
      return valA.localeCompare(valB, undefined, { numeric: true, sensitivity: "base" });
    });
    return direction === "asc" ? compare : compare.reverse();
  }, [filteredRows, sortConfig]);

  // Charting parameters
  const numericColumns = useMemo(() => {
    const indexes: number[] = [];
    tableHeaders.forEach((_, colIdx) => {
      let numericCount = 0;
      let nonNanoCount = 0;
      tableRows.forEach(row => {
        const val = row[colIdx] || "";
        if (val.trim() === "") return;
        const num = parseFloat(val.replace(/[^0-9.-]/g, ""));
        if (!isNaN(num)) {
          numericCount++;
        }
        nonNanoCount++;
      });
      if (nonNanoCount > 0 && (numericCount / nonNanoCount) >= 0.5) {
        indexes.push(colIdx);
      }
    });
    return indexes;
  }, [tableHeaders, tableRows]);

  const [yColIdx, setYColIdx] = useState<number>(0);
  const [xColIdx, setXColIdx] = useState<number>(0);
  
  useEffect(() => {
    if (numericColumns.length > 0 && !numericColumns.includes(yColIdx)) {
      setYColIdx(numericColumns[0]);
    }
  }, [numericColumns, yColIdx]);

  // Construct chart dataset
  const chartData = useMemo(() => {
    if (numericColumns.length === 0) return [];
    
    return tableRows.map((row, rIdx) => {
      const xLabel = row[xColIdx] || `${rIdx + 1}`;
      const rawY = row[yColIdx] || "0";
      const yValue = parseFloat(rawY.replace(/[^0-9.-]/g, "")) || 0;
      return { xLabel, yValue };
    });
  }, [tableRows, xColIdx, yColIdx, numericColumns]);

  // SVG Coordinates translation
  const svgChart = useMemo(() => {
    if (chartData.length === 0) return null;
    
    const svgW = 540;
    const svgH = 180;
    const padL = 50;
    const padR = 20;
    const padT = 20;
    const padB = 30;
    
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;
    
    const yValues = chartData.map(d => d.yValue);
    const maxY = Math.max(1, ...yValues) * 1.15;
    const minY = Math.min(0, ...yValues) < 0 ? Math.min(...yValues) * 1.15 : 0;
    const deltaY = maxY - minY;
    
    const getX = (idx: number) => {
      if (chartData.length <= 1) return padL + plotW / 2;
      return padL + (idx / (chartData.length - 1)) * plotW;
    };
    
    const getY = (val: number) => {
      const ratio = (val - minY) / deltaY;
      return svgH - padB - ratio * plotH;
    };
    
    const gridCount = 4;
    const gridLines = [];
    for (let i = 0; i <= gridCount; i++) {
      const gridVal = minY + (i / gridCount) * deltaY;
      const yPos = getY(gridVal);
      gridLines.push(
        <g key={`grid-${i}`} className="opacity-20 animate-in fade-in duration-300">
          <line x1={padL} y1={yPos} x2={svgW - padR} y2={yPos} stroke="#00f3ff" strokeWidth="0.5" strokeDasharray="3,3" />
          <text x={padL - 8} y={yPos + 3} textAnchor="end" className="fill-[#00f3ff]/70 font-mono text-[8px]">{gridVal.toFixed(1)}</text>
        </g>
      );
    }
    
    let plotOutput = null;
    if (chartType === "bar") {
      const barW = Math.max(2, (plotW / chartData.length) * 0.6);
      plotOutput = chartData.map((d, idx) => {
        const xPos = getX(idx) - barW / 2;
        const originY = getY(0);
        const barY = getY(d.yValue);
        const h = Math.abs(originY - barY);
        const topY = d.yValue >= 0 ? barY : originY;
        
        return (
          <g key={idx} className="group cursor-pointer">
            <rect
              x={xPos}
              y={topY}
              width={barW}
              height={Math.max(1, h)}
              fill="url(#cyber-grad-y)"
              className="hover:opacity-90 transition-opacity"
              rx={1.5}
            />
            <rect x={xPos} y={barY - 1} width={barW} height={2} fill="#00f3ff" />
            <title>{`${d.xLabel}: ${d.yValue}`}</title>
          </g>
        );
      });
    } else if (chartType === "line") {
      const points = chartData.map((d, idx) => `${getX(idx)},${getY(d.yValue)}`).join(" ");
      plotOutput = (
        <g>
          <polyline points={points} fill="none" stroke="#00f3ff" strokeWidth="2" />
          {chartData.map((d, idx) => (
            <circle
              key={idx}
              cx={getX(idx)}
              cy={getY(d.yValue)}
              r={3.5}
              fill="#03071c"
              stroke="#00f3ff"
              strokeWidth="1.5"
              className="cursor-pointer hover:r-4 transition-all"
            >
              <title>{`${d.xLabel}: ${d.yValue}`}</title>
            </circle>
          ))}
        </g>
      );
    } else if (chartType === "area") {
      const points = chartData.map((d, idx) => `${getX(idx)},${getY(d.yValue)}`);
      const areaPoints = `${getX(0)},${getY(0)} ` + points.join(" ") + ` ${getX(chartData.length - 1)},${getY(0)}`;
      plotOutput = (
        <g>
          <polygon points={areaPoints} fill="url(#cyber-area-grad)" className="opacity-35" />
          <polyline points={points.join(" ")} fill="none" stroke="#00f3ff" strokeWidth="1.5" />
          {chartData.map((d, idx) => (
            <circle
              key={idx}
              cx={getX(idx)}
              cy={getY(d.yValue)}
              r={2.5}
              fill="#00f3ff"
            >
              <title>{`${d.xLabel}: ${d.yValue}`}</title>
            </circle>
          ))}
        </g>
      );
    }

    return (
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-44 select-none">
        <defs>
          <linearGradient id="cyber-grad-y" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00f3ff" />
            <stop offset="100%" stopColor="#09183d" />
          </linearGradient>
          <linearGradient id="cyber-area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00f3ff" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#00f3ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {gridLines}
        {plotOutput}
        <g className="opacity-45">
          {chartData.map((d, idx) => {
            if (chartData.length > 8 && idx % Math.ceil(chartData.length / 5) !== 0) return null;
            return (
              <text
                key={idx}
                x={getX(idx)}
                y={svgH - 12}
                textAnchor="middle"
                className="fill-[#00f3ff] font-mono text-[7px]"
              >
                {d.xLabel.length > 11 ? `${d.xLabel.substring(0, 9)}..` : d.xLabel}
              </text>
            );
          })}
        </g>
        <line x1={padL} y1={getY(0)} x2={svgW - padR} y2={getY(0)} stroke="#00f3ff" strokeWidth="0.8" className="opacity-40" />
      </svg>
    );
  }, [chartData, chartType]);

  return (
    <div className="my-4 border border-[#00f3ff]/20 bg-[#04081c]/90 rounded-xl overflow-hidden backdrop-blur-md select-text max-w-full">
      {/* Header and Controls */}
      <div className="flex flex-wrap items-center gap-2 p-2.5 bg-[#091430]/70 border-b border-[#00f3ff]/10">
        <span className="text-[9px] font-mono font-bold text-[#00f3ff] uppercase tracking-wider px-2 py-0.5 rounded bg-[#00f3ff]/10 border border-[#00f3ff]/25 select-none shrink-0">
          Interactive Data Grid
        </span>
        
        {/* Actions bar toolbar inside table */}
        <div className="flex items-center gap-1.5 select-none shrink-0">
          {numericColumns.length > 0 && (
            <button
              onClick={() => setShowChart(!showChart)}
              className={`p-1 px-2 rounded font-mono text-[9px] font-bold border transition-all cursor-pointer ${
                showChart
                  ? "bg-[#00f3ff]/20 text-[#00f3ff] border-[#00f3ff]/50"
                  : "bg-transparent text-slate-400 border-slate-700 hover:border-[#00f3ff]/30 hover:text-slate-200"
              }`}
            >
              📊 CHART PLOTTER
            </button>
          )}
          <button
            onClick={handleExportCSV}
            className="p-1 px-2 rounded font-mono text-[9px] font-bold border bg-transparent text-slate-400 border-slate-700 hover:border-slate-500 hover:text-white transition-all cursor-pointer flex items-center gap-1"
            title="Download CSV"
          >
            <Download size={10} /> CSV
          </button>
          <button
            onClick={handleAddNewRow}
            className="p-1 px-2 rounded font-mono text-[9px] font-bold border bg-[#00f3ff]/5 text-slate-300 border-[#00f3ff]/20 hover:bg-[#00f3ff]/15 hover:text-white transition-all cursor-pointer flex items-center gap-1"
            title="Append Row"
          >
            <Plus size={10} /> ROW
          </button>
        </div>

        {/* Quick Search */}
        <div className="relative flex-1 max-w-xs ml-auto min-w-[120px]">
          <input
            type="text"
            placeholder="Quick search data..."
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            className="w-full bg-slate-950/80 border border-[#00f3ff]/20 rounded-lg py-1 px-2 pl-7 text-[10.5px] text-[#cffafe] font-mono outline-none focus:border-[#00f3ff] focus:transition-all placeholder-[#00f3ff]/35"
          />
          <Search className="absolute left-2.5 top-2.5 text-[#00f3ff]/50" size={11} />
          {filterText && (
            <button
              onClick={() => setFilterText("")}
              className="absolute right-2 top-1.5 text-slate-400 hover:text-white font-bold text-[9px] px-1"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Embedded Chart View */}
      {showChart && chartData.length > 0 && (
        <div className="p-3 bg-[#020512] border-b border-[#00f3ff]/10 animate-in slide-in-from-left duration-300">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[9px] font-mono text-cyan-400 font-bold uppercase tracking-wider">Dynamic Visual Metrics</span>
            <div className="flex items-center gap-2">
              <span className="text-[8px] text-slate-500 font-mono">TYPE:</span>
              <div className="flex rounded border border-[#00f3ff]/20 overflow-hidden font-mono text-[7.5px] font-black">
                {["bar", "line", "area"].map((t) => (
                  <button
                    key={t}
                    onClick={() => setChartType(t as any)}
                    className={`px-1.5 py-0.5 border-r last:border-r-0 border-[#00f3ff]/20 uppercase cursor-pointer ${
                      chartType === t ? "bg-[#00f3ff]/20 text-[#00f3ff]" : "bg-transparent text-slate-400 hover:text-white"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              
              <span className="text-[8px] text-slate-500 font-mono ml-1">Y-AXIS:</span>
              <select
                value={yColIdx}
                onChange={(e) => setYColIdx(parseInt(e.target.value))}
                className="bg-slate-950 border border-[#00f3ff]/20 rounded text-[8px] font-mono text-cyan-300 outline-none p-0.5"
              >
                {numericColumns.map(idx => (
                  <option key={idx} value={idx}>{tableHeaders[idx] || `Col ${idx + 1}`}</option>
                ))}
              </select>

              <span className="text-[8px] text-slate-500 font-mono ml-1">X-AXIS:</span>
              <select
                value={xColIdx}
                onChange={(e) => setXColIdx(parseInt(e.target.value))}
                className="bg-slate-950 border border-[#00f3ff]/20 rounded text-[8px] font-mono text-cyan-300 outline-none p-0.5"
              >
                {tableHeaders.map((hdr, idx) => (
                  <option key={idx} value={idx}>{hdr || `Col ${idx + 1}`}</option>
                ))}
              </select>
            </div>
          </div>
          {svgChart}
        </div>
      )}

      {/* Tabular Layout */}
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full table-auto text-left text-xs font-mono">
          <thead>
            <tr className="bg-[#091430]/75 border-b border-[#00f3ff]/15 select-none">
              {tableHeaders.map((header, idx) => {
                const alignClass = 
                  data.alignments[idx] === "center" ? "text-center" : 
                  data.alignments[idx] === "right" ? "text-right" : "text-left";
                
                const isSortedCol = sortConfig?.key === idx;
                
                return (
                  <th
                    key={idx}
                    className={`py-2 px-3 text-[10.5px] font-bold text-[#00f3ff] transition-colors uppercase whitespace-nowrap select-none ${alignClass}`}
                  >
                    <div className="flex items-center gap-1.5 justify-between">
                      <span className="truncate flex-1 cursor-pointer hover:text-white" onClick={() => handleSort(idx)}>{header}</span>
                      <span className="text-[#00f3ff]/50 shrink-0 cursor-pointer" onClick={() => handleSort(idx)}>
                        {isSortedCol ? (
                          sortConfig.direction === "asc" ? <ArrowUp size={11} className="stroke-[3]" /> : <ArrowDown size={11} className="stroke-[3]" />
                        ) : (
                          <ArrowUpDown size={10} className="opacity-40 hover:opacity-100" />
                        )}
                      </span>
                    </div>
                  </th>
                );
              })}
              <th className="py-2 px-3 w-10 text-center text-[10.5px] font-bold text-slate-500 select-none">OPS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/40">
            {sortedRows.length === 0 ? (
              <tr>
                <td colSpan={tableHeaders.length + 1} className="text-center py-6 text-slate-500 font-mono text-[10.5px]">
                  NO MATCHING DATA ENTRIES FOUND
                </td>
              </tr>
            ) : (
              sortedRows.map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  className={`hover:bg-[#00f3ff]/5 transition-colors duration-150 group ${
                    rowIdx % 2 === 0 ? "bg-transparent" : "bg-[#09122b]/30"
                  }`}
                >
                  {row.map((cell, colIdx) => {
                    const alignClass = 
                      data.alignments[colIdx] === "center" ? "text-center" : 
                      data.alignments[colIdx] === "right" ? "text-right" : "text-left";
                    
                    const isEditing = editingCell?.rIdx === rowIdx && editingCell?.cIdx === colIdx;
                    
                    return (
                      <td
                        key={colIdx}
                        className={`py-2 px-3 text-[11px] text-slate-300 font-sans leading-normal cursor-pointer hover:bg-slate-900/50 relative group/cell ${alignClass}`}
                        onClick={() => {
                          if (!isEditing) handleCellEditStart(rowIdx, colIdx, cell);
                        }}
                      >
                        {isEditing ? (
                          <input
                            type="text"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={handleCellEditSave}
                            onKeyDown={(e) => { if (e.key === "Enter") handleCellEditSave();
                              if (e.key === "Escape") setEditingCell(null);
                            }}
                            autoFocus
                            className="bg-slate-950 border border-[#00f3ff] rounded p-0.5 w-full text-[11px] font-mono text-cyan-200 outline-none"
                          />
                        ) : (
                          <>
                            <span>{formatTextWithInlineStyles(cell)}</span>
                            {/* Visual cell editor pencil overlay */}
                            <span className="hidden group-cell-hover/cell:inline-block ml-1 opacity-25 text-[#00f3ff] text-[8px] uppercase select-none">edit</span>
                          </>
                        )}
                      </td>
                    );
                  })}
                  <td className="py-2 px-3 text-center align-middle relative">
                    <button
                      onClick={() => handleDeleteRow(rowIdx)}
                      className="text-slate-500 hover:text-red-400 p-1 rounded hover:bg-red-500/10 transition-colors cursor-pointer select-none"
                      title="Delete Entry Row"
                    >
                      <Trash2 size={11} className="mx-auto" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="flex justify-between items-center px-3 py-1.5 bg-slate-900/10 border-t border-[#00f3ff]/5 text-[9px] text-slate-500 font-bold font-mono">
        <span>showing {sortedRows.length} of {tableRows.length} rows</span>
        {(sortConfig || filterText) && (
          <button 
            onClick={() => {
              setSortConfig(null);
              setFilterText("");
            }} 
            className="text-[#00f3ff]/60 hover:text-[#00f3ff] transition-colors cursor-pointer uppercase"
          >
            Clear sorting filters
          </button>
        )}
      </div>
    </div>
  );
}

function YouTubeSearchEnhancedCardWrapper({ query }: { query: string }) {
  const [isDismissed, setIsDismissed] = useState(false);
  if (isDismissed) return null;
  return <YouTubeSearchEnhancedCard query={query} onDismiss={() => setIsDismissed(true)} />;
}

function InteractiveBrowserCard({ url, title }: { url: string; title?: string }) {
  const [isDismissed, setIsDismissed] = useState(false);
  if (isDismissed) return null;
  return <BrowserSearchEnhancedCard url={url} title={title} onDismiss={() => setIsDismissed(true)} />;
}

interface ExtractedSource {
  id: string;
  label: string;
  url: string;
  engine: string;
}

function parseMessageAndSources(rawText: string) {
  const sources: ExtractedSource[] = [];
  if (!rawText) return { mainText: "", sources };

  const lines = rawText.split("\n");
  const filteredLines: string[] = [];

  for (let line of lines) {
    const trimmed = line.trim();
    
    // Skip reference headers completely
    if (trimmed.toLowerCase().includes("web search sources:") || trimmed.toLowerCase() === "sources:") {
      continue;
    }

    // Match bulleted or raw google source formats
    const sourceMatch = trimmed.match(/^[*•+-]\s+\*?\*?Source\s*\(([^)]+)\)\*?\*?:?\s*\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/i);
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

    const directMatch = trimmed.match(/^Source\s*\(([^)]+)\):\s*\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/i);
    if (directMatch) {
      const engine = directMatch[1].trim();
      const label = directMatch[2].trim();
      const url = directMatch[3].trim();
      sources.push({
        id: `${label}-${url}-${sources.length}`,
        label,
        url,
        engine
      });
      continue;
    }

    filteredLines.push(line);
  }

  const mainText = filteredLines.join("\n").trim();
  return { mainText, sources };
}

function SourcesReferenceGrid({ sources }: { sources: ExtractedSource[] }) {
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
              <div className="w-7 h-7 rounded-lg bg-black/60 border border-[#00f3ff]/30 flex items-center justify-center p-1 group-hover:border-[#00f3ff] shrink-0 group-hover:">
                <img
                  src={faviconUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={(e) => { (e.target as HTMLElement).style.display = "none";
                  }}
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

function tryRepairAndParseJson(jsonStr: string): any {
  let str = jsonStr.trim();
  
  // 1. Direct parse
  try {
    return JSON.parse(str);
  } catch (_) {}

  // 2. Pre-clean control characters and backslashes
  // Replace true newlines inside double-quotes with \n to avoid JSON parse failures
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

  // Try parsing again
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

function extractAnnotatePdfToken(text: string): { cleanedText: string; annotateTargets: any[] | null } {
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

function extractGeneratePdfToken(text: string): { cleanedText: string; pdfData: any; pdfHtml: string | null; rawJson: string | null } {
  const tokenPrefix = "[GENERATE_PDF:";
  const startIndex = text.indexOf(tokenPrefix);
  if (startIndex === -1) {
    return { cleanedText: text, pdfData: null, pdfHtml: null, rawJson: null };
  }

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

  // Clean the text by removing the exact fullToken block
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

function ChatMessageContent({ text, isTypingActive, onTypingComplete, sender }: ChatMessageContentProps & { isTypingActive?: boolean; onTypingComplete?: () => void }) {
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

    // Dynamic typing speed:
    const targetDuration = Math.min(1200, Math.max(400, totalLen * 2.5));
    const tickInterval = 16; // ~60fps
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
    // Clean up empty lines or double spaces left behind by the removed blocks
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

  const { latestPdfUrl } = arguments[0] as ChatMessageContentProps;

  const [annotatedPdfBase64, setAnnotatedPdfBase64] = useState<string | null>(null);

  useEffect(() => {
    if (!isTypingActive && annotationExtraction.annotateTargets && latestPdfUrl) {
      // Execute annotation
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

  let thoughtProcess: string | null = null;
  const thinkMatch = cleanedText.match(/<think>([\s\S]*?)<\/think>/i);
  if (thinkMatch) {
    thoughtProcess = thinkMatch[1].trim();
    cleanedText = cleanedText.replace(/<think>[\s\S]*?<\/think>/i, "").trim();
  } else if (isTypingActive) {
    const partialThinkMatch = cleanedText.match(/<think>([\s\S]*)/i);
    if (partialThinkMatch) {
       thoughtProcess = partialThinkMatch[1].trim();
       cleanedText = cleanedText.replace(/<think>([\s\S]*)/i, "").trim();
    }
  }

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

      {pdfHtml && (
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

      {sources && sources.length > 0 && !isTypingActive && (
        <SourcesReferenceGrid sources={sources} />
      )}
    </div>
  );
}

function generateIframeSrcDoc(code: string, language: string) {
  const consoleInterceptScript = `
    <script>
      (function() {
        const _log = console.log;
        const _error = console.error;
        const _warn = console.warn;
        
        function sendToParent(type, args) {
          try {
            const serialized = Array.from(args).map(arg => {
              if (typeof arg === 'object') {
                try { return JSON.stringify(arg); } catch(e) { return String(arg); }
              }
              return String(arg);
            }).join(' ');
            window.parent.postMessage({ type: 'CONSOLE_LOG', logType: type, content: serialized }, '*');
          } catch(e) {}
        }
        
        console.log = function() {
          sendToParent('log', arguments);
          _log.apply(console, arguments);
        };
        console.error = function() {
          sendToParent('error', arguments);
          _error.apply(console, arguments);
        };
        console.warn = function() {
          sendToParent('warn', arguments);
          _warn.apply(console, arguments);
        };
        
        window.onerror = function(message, source, lineno, colno, error) {
          if (message && (message === 'Script error.' || message.toString().includes('Script error'))) {
            return true; // Ignore cross-origin, uninformative script errors
          }
          sendToParent('error', [message + ' (line ' + lineno + ')']);
          return false;
        };
      })();
    </script>
  `;

  const lang = language.toLowerCase();
  
  if (lang === "html") {
    if (code.includes("<head>")) {
      return code.replace("<head>", `<head>\n${consoleInterceptScript}\n`);
    }
    return `<!DOCTYPE html><html><head>${consoleInterceptScript}</head><body>${code}</body></html>`;
  }
  
  if (lang === "css") {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        ${consoleInterceptScript}
        <style>${code}</style>
      </head>
      <body style="padding: 20px; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #fafafa; color: #1e293b;">
        <div style="max-width: 450px; margin: 0 auto; padding: 24px; border-radius: 12px; background: white; box-sizing: border-box; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.05);">
          <h3 style="margin-top: 0; color: #0f172a; font-size: 16px; font-weight: 700;">CSS Live Preview Container</h3>
          <p style="font-size: 13px; color: #475569; line-height: 1.5;">This workspace is styled under your loaded style sheets.</p>
          <div style="display: flex; gap: 8px; margin-top: 16px;">
            <button style="padding: 8px 16px; font-size: 12px; font-weight: 600; border-radius: 6px; cursor: pointer; color: white; background: #00f3ff; border: none; ">Primary action</button>
            <button style="padding: 8px 16px; font-size: 12px; font-weight: 600; border-radius: 6px; cursor: pointer; background: transparent; border: 1px solid #cbd5e1; color: #475569;">Secondary action</button>
          </div>
        </div>
      </body>
      </html>
    `;
  }
  
  if (lang === "javascript" || lang === "js") {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        ${consoleInterceptScript}
      </head>
      <body style="padding: 15px; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #03071c; color: #f1f5f9;">
        <div style="padding: 12px; border-radius: 8px; background: rgba(0, 243, 255, 0.03); border: 1px solid rgba(0, 243, 255, 0.15);">
          <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
            <span style="font-size: 11px; font-weight: 700; color: #00f3ff; font-family: monospace;">EXECUTION BUFFER STATUS</span>
          </div>
          <p style="font-size: 10px; color: #94a3b8; font-family: monospace; margin: 0 0 8px 0;">Script executing parent routines inline...</p>
          <div id="output" style="padding: 8px; border-radius: 6px; background: #01040f; border: 1px solid rgba(0, 243, 255, 0.08); font-family: monospace; font-size: 10.5px; color: #67e8f9; min-height: 30px; white-space: pre-wrap;">(Waiting execution events)</div>
        </div>
        <script>
          const outputElement = document.getElementById('output');
          window.write = function(...args) {
            outputElement.innerText = (outputElement.innerText === "(Waiting execution events)" ? "" : outputElement.innerText) + args.join(' ') + '\\n';
          };
          try {
            console.log("Secure JS Sandbox Boot complete.");
            ${code}
          } catch(err) {
            console.error(err.message || String(err));
          }
        </script>
      </body>
      </html>
    `;
  }
  
  if (lang === "svg" || lang === "xml") {
    if (code.trim().startsWith("<svg")) {
      return `<!DOCTYPE html><html><body style="display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #fafafa; padding: 15px;">${code}</body></html>`;
    }
    return code;
  }
  
  return "";
}

function getSimulatedCodeOutput(code: string, language: string) {
  const lang = language.toLowerCase();
  
  if (lang === "json") {
    try {
      const parsed = JSON.parse(code);
      return `[JSON structure parsed successfully]\n• Root type: ${Array.isArray(parsed) ? "Array" : "Object"}\n• Field keys: ${Object.keys(parsed).join(", ")}\n\nFormat check: valid specification JSON.`;
    } catch(e: any) {
      return `🔴 Parsing Mismatch: Invalid JSON Spec\n${e.message || String(e)}`;
    }
  }
  
  if (lang === "sql") {
    const lines = [];
    if (code.toLowerCase().includes("select")) {
      lines.push("⚙️ SQL Query Engine matching traces...");
      lines.push("✓ Scanning indexes and execution plans...");
      lines.push("✓ Transaction committed successfully (OK)");
      lines.push("\nData rows output (SIMULATED):");
      lines.push("+----+-------------+------------------------+");
      lines.push("| id | first_name  | login_status           |");
      lines.push("+----+-------------+------------------------+");
      lines.push("| 1  | Jarvis SYS  | ACTIVE DIRECTORY       |");
      lines.push("| 2  | Engineer    | VISITOR CREDENTIAL     |");
      lines.push("+----+-------------+------------------------+");
      lines.push("(2 rows returned in 0.04s)");
    } else {
      lines.push("⚙️ SQL Mutation Parser matching...");
      lines.push("✓ Statement run successfully. Database indexes updated.");
      lines.push("✓ Rows altered: 1 row inside operator database.");
    }
    return lines.join("\n");
  }

  // Python simulator parser
  const lines = code.split("\n");
  const extractedPrints: string[] = [];
  
  lines.forEach(line => {
    // Match print statements with dynamic content
    const printMatch = line.match(/print\s*\(\s*f?["']([\s\S]*?)["']\s*\)/);
    if (printMatch) {
      extractedPrints.push(printMatch[1]);
    } else {
      const simpleValMatch = line.match(/print\s*\(\s*([a-zA-Z_0-9]+)\s*\)/);
      if (simpleValMatch) {
        extractedPrints.push(`[Variable value of ${simpleValMatch[1]}]`);
      }
    }
  });

  if (extractedPrints.length > 0) {
    return extractedPrints.map(p => `>>> ${p}`).join("\n");
  }

  return `⚙️ Secure Python runtime environment started...\n✓ Standard dependencies validated\n✓ Compiled successfully containing zero warnings\n\n[Console Return - Exit Code (0)]`;
}

function openCodePreviewInNewTab(code: string, language: string) {
  const langLower = language.toLowerCase();
  const isVisual = ["html", "css", "javascript", "js", "svg", "xml"].includes(langLower);
  
  // Create safe string representations for the code viewer panel
  const safeCode = code.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  
  // Escape backticks, backslashes, and target tags so they can be injected safely inside the new tab template script
  const escapedCodeString = code
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\$/g, "\\$")
    .replace(/<\/script>/g, "<\\/script>");

  const simulatedOutput = getSimulatedCodeOutput(code, language);
  const escapedSimulatedOutput = simulatedOutput
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\$/g, "\\$");

  const iframeSrcDoc = generateIframeSrcDoc(code, language);
  const escapedIframeSrcDoc = iframeSrcDoc
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\$/g, "\\$")
    .replace(/<\/script>/g, "<\\/script>");

  const htmlContent = `<!DOCTYPE html>
<html lang="en" class="h-full">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>🤖 JARVIS Core Code Sandbox Workspace - Run Preview</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
  <script>
    tailwind.config = {
      theme: {
        extend: {
          colors: {
            cyber: {
              bg: '#02050f',
              card: '#070d24',
              accent: '#00f3ff',
              border: 'rgba(0, 243, 255, 0.2)',
              text: '#f1f5f9'
            }
          },
          fontFamily: {
            sans: ['Inter', 'sans-serif'],
            mono: ['JetBrains Mono', 'monospace']
          }
        }
      }
    }
  </script>
  <style>
    body {
      font-family: 'Inter', sans-serif;
      background-color: #02050f;
      color: #f1f5f9;
    }
    .custom-scrollbar::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    .custom-scrollbar::-webkit-scrollbar-track {
      background: rgba(0, 243, 255, 0.02);
    }
    .custom-scrollbar::-webkit-scrollbar-thumb {
      background: rgba(0, 243, 255, 0.15);
      border-radius: 4px;
    }
    .custom-scrollbar::-webkit-scrollbar-thumb:hover {
      background: rgba(0, 243, 255, 0.3);
    }
  </style>
</head>
<body class="h-full flex flex-col overflow-hidden">
  
  <!-- Header App Bar -->
  <header class="flex items-center justify-between px-5 py-3 bg-[#050b1d] border-b border-cyber/border shrink-0">
    <div class="flex items-center gap-3">
      <div class="w-2.5 h-2.5 rounded-full bg-[#00f3ff] animate-pulse"></div>
      <div>
        <h1 class="text-sm font-black tracking-wider text-white font-mono flex items-center gap-1.5">
          🤖 JARVIS <span class="text-[#00f3ff]">SYSTEM RUNNER v2.5</span>
        </h1>
        <p class="text-[9px] text-[#00f3ff]/50 font-mono tracking-wide uppercase select-none">EXPERIMENTAL CODE SANDBOX ENVIRONMENT</p>
      </div>
    </div>
    
    <div class="flex items-center gap-3">
      <span class="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-[#00f3ff]/10 text-[#00f3ff] border border-[#00f3ff]/30 font-mono uppercase tracking-widest text-xs">
        ${language}
      </span>
      <button onclick="window.close()" class="text-xs font-bold text-rose-400/90 hover:text-rose-400 hover:bg-rose-500/10 border border-rose-500/25 px-3 py-1 rounded transition-all focus:outline-none cursor-pointer">
        CLOSE WORKSPACE
      </button>
    </div>
  </header>

  <!-- Main Container -->
  <main class="flex-1 flex overflow-hidden">
    <!-- Left Navigation & Sidebar Info -->
    <aside class="w-60 bg-[#040817] border-r border-cyber/border flex flex-col justify-between p-4 hidden md:flex shrink-0">
      <div class="space-y-5">
        <div>
          <h2 class="text-[10px] font-black tracking-widest text-[#00f3ff]/60 uppercase mb-2 font-mono">WORKSPACE DETAILS</h2>
          <div class="bg-black/40 p-3 rounded-lg border border-cyber/border space-y-2 text-xs font-mono">
            <div class="flex justify-between"><span class="text-gray-400 font-medium">Environment:</span> <span class="text-[#00f3ff] font-bold">Node.js sandbox</span></div>
            <div class="flex justify-between"><span class="text-gray-400 font-medium">Engine status:</span> <span class="text-emerald-400 font-bold flex items-center gap-1">● READY</span></div>
            <div class="flex justify-between"><span class="text-gray-400 font-medium">Timestamp:</span> <span class="text-gray-300">${new Date().toLocaleTimeString()}</span></div>
          </div>
        </div>

        <div>
          <h2 class="text-[10px] font-black tracking-widest text-[#00f3ff]/60 uppercase mb-2 font-mono">CONTROLS & ACTION</h2>
          <div class="flex flex-col gap-2">
            <button onclick="copyToClipboard()" class="w-full flex items-center justify-center gap-2 text-xs font-bold bg-[#00f3ff]/10 hover:bg-[#00f3ff]/20 text-[#00f3ff] border border-[#00f3ff]/30 py-2 rounded-lg transition-all focus:outline-none cursor-pointer">
              📄 COPY CODE SOURCE
            </button>
            <button onclick="window.location.reload()" class="w-full flex items-center justify-center gap-2 text-xs font-bold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/25 py-2 rounded-lg transition-all focus:outline-none cursor-pointer">
              🔄 RERUN & COMPILE
            </button>
          </div>
        </div>

        <div class="pt-1">
          <h2 class="text-[10px] font-black tracking-widest text-[#00f3ff]/60 uppercase mb-2 font-mono">SUPPORTED RUNTIMES</h2>
          <p class="text-[10px] text-gray-400 leading-relaxed font-mono">
            JARVIS parses Python simulator prints, SQL mutations, JSON objects, CSS layouts, JS logic, and fully responsive HTML pages.
          </p>
        </div>
      </div>

      <div class="text-[9px] text-[#00f3ff]/40 font-mono text-center">
        POWERED BY DEEPMIND GEMINI 3.5
      </div>
    </aside>

    <!-- Right Workspace Panel -->
    <div class="flex-1 flex flex-col overflow-hidden bg-cyber/bg relative">
      <!-- Workspace View Select Tabs -->
      <div class="flex items-center justify-between px-4 bg-[#030614] border-b border-cyber/border shrink-0 select-none">
        <div class="flex items-center gap-1 py-1">
          ${isVisual ? `
          <button id="btn-preview" onclick="switchTab('preview')" class="flex items-center gap-2 text-xs font-bold px-4 py-3 border-b-2 border-[#00f3ff] text-white focus:outline-none transition-all cursor-pointer font-mono">
            🖥️ VISUAL LIVE VIEWPORT
          </button>
          ` : ''}
          <button id="btn-terminal" onclick="switchTab('terminal')" class="flex items-center gap-2 text-xs font-bold px-4 py-3 border-b-2 border-transparent text-gray-400 hover:text-white focus:outline-none transition-all cursor-pointer font-mono">
            📟 TERMINAL STDOUT LOGS
          </button>
          <button id="btn-source" onclick="switchTab('source')" class="flex items-center gap-2 text-xs font-bold px-4 py-3 border-b-2 border-transparent text-gray-400 hover:text-white focus:outline-none transition-all cursor-pointer font-mono">
            💾 SOURCE WORKSPACE
          </button>
        </div>

        <div class="text-[10px] text-[#00f3ff]/70 font-mono flex items-center gap-1.5 pr-2">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          REALTIME AGENT INTEGRATION ACTIVATED
        </div>
      </div>

      <!-- Tab Contents Area -->
      <div class="flex-1 overflow-hidden relative">
        <!-- Tab 1: Live IFrame Viewport -->
        ${isVisual ? `
        <div id="tab-preview" class="w-full h-full bg-white relative">
          <iframe id="preview-iframe" sandbox="allow-scripts allow-modals allow-same-origin" class="w-full h-full border-none bg-white" title="Live Preview Container"></iframe>
        </div>
        ` : ''}

        <!-- Tab 2: Terminal Output Logs -->
        <div id="tab-terminal" class="w-full h-full bg-[#01040f] p-5 flex flex-col font-mono text-xs overflow-y-auto custom-scrollbar ${isVisual ? 'hidden' : ''}">
          <div class="flex items-center justify-between border-b border-cyber/border pb-2 mb-3">
            <span class="text-[10px] text-[#00f3ff] font-bold tracking-wider">📟 TERMINAL STANDARD EXECUTOR</span>
            <button onclick="clearTerminal()" class="text-[9px] bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 px-2 py-0.5 rounded transition-all focus:outline-none cursor-pointer">
              CLEAR TERM
            </button>
          </div>
          <div id="console-output" class="flex-1 space-y-1.5 overflow-y-auto custom-scrollbar font-mono leading-relaxed text-slate-300 pr-2">
            <!-- Simulated runtime logs go here -->
          </div>
        </div>

        <!-- Tab 3: Code Viewer -->
        <div id="tab-source" class="w-full h-full p-5 bg-[#01030b] overflow-auto custom-scrollbar hidden">
          <div class="flex items-center justify-between border-b border-cyber/border pb-2 mb-3">
            <span class="text-[10px] text-gray-450 font-mono uppercase tracking-wider">📜 RAW COMPILED CODE TEXT</span>
          </div>
          <pre class="font-mono text-[11px] text-slate-200 leading-relaxed whitespace-pre pl-1"><code id="code-content">${safeCode}</code></pre>
        </div>
      </div>
    </div>
  </main>

  <!-- Custom Floating Toast notifications -->
    <span class="w-1.5 h-1.5 rounded-full bg-[#00f3ff] animate-pulse"></span>
  </div>

  <script>
    const code = \`${escapedCodeString}\`;
    const simulatedStdout = \`${escapedSimulatedOutput}\`;
    const iframeSrcDoc = \`${escapedIframeSrcDoc}\`;
    const language = "${language.toLowerCase()}";
    const isVisual = ${isVisual};

    let activeTab = isVisual ? "preview" : "terminal";
    const consoleOutputEl = document.getElementById("console-output");

    // Initialize application preview
    document.addEventListener("DOMContentLoaded", () => {
      // 1. Loading standard logs or simulated logs
      if (simulatedStdout) {
        logToTerminal(simulatedStdout, "info");
      }
      
      logToTerminal("🚀 JARVIS Sandbox runtime initialization complete.", "sys");
      logToTerminal("⚙️ Host compilation process bound successfully.", "sys");

      // 2. Set srcDoc if rendering is visual
      if (isVisual) {
        const previewIframe = document.getElementById("preview-iframe");
        if (previewIframe) {
          previewIframe.srcdoc = iframeSrcDoc;
        }
      }

      // 3. Listen to messages from child iframe console.log interceptions
      window.addEventListener("message", (e) => { if (e.data && e.data.type === 'CONSOLE_LOG') {
          let category = "log";
          if (e.data.logType === 'error') category = "error";
          if (e.data.logType === 'warn') category = "warn";
          
          logToTerminal(e.data.content, category);
        }
      });
    });

    function logToTerminal(message, type = "log") {
      if (!consoleOutputEl) return;
      const row = document.createElement("div");
      
      // Filter empty lines or standard separators
      if (!message || message.trim() === "") return;
      
      row.className = "py-1.5 border-l-2 pl-2 rounded-r bg-black/5 " + 
        (type === "error" ? "border-rose-500 text-rose-400 bg-rose-500/5 font-semibold" :
         type === "warn" ? "border-amber-500 text-amber-300 bg-amber-500/5 font-medium" :
         type === "sys" ? "border-[#00f3ff] text-[#00f3ff] bg-[#00f3ff]/5 font-black" :
         "border-emerald-500 text-slate-200");
      
      const time = new Date().toLocaleTimeString();
      row.innerHTML = \`<span class="text-slate-500 text-[9px] font-mono mr-2">[\${time}]</span> <span class="font-mono whitespace-pre-wrap break-all">\${message}</span>\`;
      
      consoleOutputEl.appendChild(row);
      consoleOutputEl.scrollTop = consoleOutputEl.scrollHeight;
    }

    function switchTab(tabId) {
      activeTab = tabId;
      
      // Update UI Tabs Styles
      const btnPreview = document.getElementById("btn-preview");
      const btnTerminal = document.getElementById("btn-terminal");
      const btnSource = document.getElementById("btn-source");
      
      const tabPreview = document.getElementById("tab-preview");
      const tabTerminal = document.getElementById("tab-terminal");
      const tabSource = document.getElementById("tab-source");

      if (btnPreview) btnPreview.className = "flex items-center gap-2 text-xs font-bold px-4 py-3 border-b-2 " + (tabId === "preview" ? "border-[#00f3ff] text-white" : "border-transparent text-gray-400 hover:text-white") + " focus:outline-none transition-all cursor-pointer font-mono";
      if (btnTerminal) btnTerminal.className = "flex items-center gap-2 text-xs font-bold px-4 py-3 border-b-2 " + (tabId === "terminal" ? "border-[#00f3ff] text-white" : "border-transparent text-gray-400 hover:text-white") + " focus:outline-none transition-all cursor-pointer font-mono";
      if (btnSource) btnSource.className = "flex items-center gap-2 text-xs font-bold px-4 py-3 border-b-2 " + (tabId === "source" ? "border-[#00f3ff] text-white" : "border-transparent text-gray-400 hover:text-white") + " focus:outline-none transition-all cursor-pointer font-mono";

      if (tabPreview) {
        if (tabId === "preview") tabPreview.classList.remove("hidden");
        else tabPreview.classList.add("hidden");
      }
      if (tabTerminal) {
        if (tabId === "terminal") tabTerminal.classList.remove("hidden");
        else tabTerminal.classList.add("hidden");
      }
      if (tabSource) {
        if (tabId === "source") tabSource.classList.remove("hidden");
        else tabSource.classList.add("hidden");
      }
    }

    function showToast(message) {
      setTimeout(() => {
      }, 2000);
    }

    async function copyToClipboard() {
      try {
        await navigator.clipboard.writeText(code);
        showToast("✓ SOURCE CODE COPIED...");
      } catch(err) {
        showToast("⚠️ COPY ERROR: " + err);
      }
    }

    function clearTerminal() {
      if (consoleOutputEl) {
        consoleOutputEl.innerHTML = "";
        logToTerminal("🗑️ Console output stream cleared.", "sys");
      }
    }
  </script>
</body>
</html>`;

  const newWindow = window.open("", "_blank");
  if (newWindow) {
    newWindow.document.open();
    newWindow.document.write(htmlContent);
    newWindow.document.close();
  } else {
      showToast("⚠️ Run Code opened in window was blocked. Please allow popups for this site so Jarvis can render the live workspace preview.");
  }
}

function CodeBlock({ code, language }: { code: string; language: string; key?: React.Key }) {
  const [copied, setCopied] = useState(false);
  
  const handleCopy = async () => {
    try {
      const ok = await safeCopyToClipboard(code);
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (err) {
      console.error("Failed to copy text: ", err);
    }
  };

  const isRunnable = ["html", "css", "javascript", "js", "python", "py", "json", "svg", "xml", "sql"].includes(language.toLowerCase());

  const cleanLang = language.toLowerCase().trim();
  let prismLang = "markup"; // default for html/xml/svg
  if (["javascript", "js"].includes(cleanLang)) {
    prismLang = "javascript";
  } else if (["typescript", "ts"].includes(cleanLang)) {
    prismLang = "typescript";
  } else if (["css"].includes(cleanLang)) {
    prismLang = "css";
  } else if (["json"].includes(cleanLang)) {
    prismLang = "json";
  } else if (["python", "py"].includes(cleanLang)) {
    prismLang = "python";
  } else if (["bash", "sh", "shell"].includes(cleanLang)) {
    prismLang = "bash";
  } else if (["sql"].includes(cleanLang)) {
    prismLang = "sql";
  } else if (["html", "xml", "svg"].includes(cleanLang)) {
    prismLang = "markup";
  } else if (Prism.languages[cleanLang]) {
    prismLang = cleanLang;
  }

  const highlightedCode = useMemo(() => {
    const grammar = Prism.languages[prismLang] || Prism.languages.markup;
    try {
      return Prism.highlight(code, grammar, prismLang);
    } catch (err) {
      console.warn("Prism highlight error for language:", language, err);
      // Native fallback
      return code.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
  }, [code, prismLang, language]);
  
  return (
    <div className="my-2 border border-[#00f3ff]/25 rounded-xl overflow-hidden bg-[#030612]/95 font-mono text-[10.5px] max-w-full text-left">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#070c1e] border-b border-[#00f3ff]/15 select-none font-mono">
        <span className="text-[9px] text-[#00f3ff]/85 font-black uppercase tracking-wider">
          {language}
        </span>
        <div className="flex items-center gap-2.5">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 text-[9px] text-[#00f3ff]/60 hover:text-[#00f3ff] transition-colors focus:outline-none cursor-pointer font-bold"
            title="Copy code to clipboard"
          >
            {copied ? (
              <>
                <Check size={11} className="text-emerald-400 font-extrabold" />
                <span className="text-emerald-400 font-black">COPIED</span>
              </>
            ) : (
              <>
                <Copy size={11} />
                <span>COPY</span>
              </>
            )}
          </button>

          {isRunnable && (
            <button
              onClick={() => openCodePreviewInNewTab(code, language)}
              className="flex items-center gap-1.5 text-[9px] px-2.5 py-0.5 rounded border border-[#00f3ff]/40 bg-[#00f3ff]/10 text-[#00f3ff]/85 hover:text-white hover:bg-[#00f3ff]/20 hover:border-[#00f3ff] transition-all focus:outline-none cursor-pointer font-black tracking-wider uppercase active:scale-95"
              title="Run or preview code in a full-screen standalone workspace tab"
            >
              <span>▶ RUN CODE</span>
            </button>
          )}
        </div>
      </div>
      
      {/* Code Text pre body */}
      <pre className={`p-3.5 overflow-x-auto text-slate-200 leading-normal font-mono whitespace-pre-wrap break-words text-[11px] max-w-full language-${prismLang}`}>
        <code className={`language-${prismLang}`} dangerouslySetInnerHTML={{ __html: highlightedCode }} />
      </pre>
    </div>
  );
}

;

;

const emotionLabels: { [key: string]: { label: string; icon: string; style: string } } = {
  happy: { label: "Happy", icon: "😊", style: "bg-emerald-950/40 text-emerald-300 border border-emerald-500/40" },
  angry: { label: "Angry", icon: "😡", style: "bg-rose-950/40 text-rose-300 border border-rose-500/40 animate-pulse" },
  cry: { label: "Sorrow", icon: "😢", style: "bg-blue-950/40 text-blue-300 border border-blue-500/40" },
  laughing: { label: "Laughing", icon: "😂", style: "bg-amber-950/40 text-amber-300 border border-amber-500/40" },
  surprised: { label: "Surprised", icon: "😮", style: "bg-purple-950/40 text-purple-300 border border-purple-500/40" },
  disturbed: { label: "Disturbed", icon: "🥴", style: "bg-orange-950/40 text-orange-300 border border-orange-500/40" },
  sleepy: { label: "Sleepy", icon: "😴", style: "bg-indigo-950/40 text-indigo-300 border border-indigo-500/40" },
  love: { label: "Love", icon: "❤️", style: "bg-pink-950/40 text-pink-300 border border-pink-500/40" },
  contemplative: { label: "Contemplative", icon: "🤔", style: "bg-purple-950/40 text-purple-300 border border-purple-500/40" },
  bored: { label: "Bored", icon: "🥱", style: "bg-slate-900/60 text-slate-300 border border-slate-500/40" },
  skeptical: { label: "Skeptical", icon: "🤨", style: "bg-amber-950/40 text-amber-300 border border-amber-500/40" },
  normal: { label: "Calibrated", icon: "🤖", style: "bg-cyan-950/40 text-[#00f3ff] border border-[#00f3ff]/40" }
};

const detectEmotionFromText = (text: string): "normal" | "happy" | "angry" | "cry" | "laughing" | "surprised" | "disturbed" | "sleepy" | "love" | "contemplative" | "bored" | "skeptical" => {
  if (!text) return "normal";

  // 1. Check for explicit [EMOTION:type] tags first
  const explicitMatch = text.match(/\[EMOTION:\s*([a-z]+)\]/i);
  if (explicitMatch && explicitMatch[1]) {
    const emotionType = explicitMatch[1].toLowerCase();
    if (["normal", "happy", "angry", "cry", "laughing", "surprised", "disturbed", "sleepy", "love", "contemplative", "bored", "skeptical"].includes(emotionType)) {
      return emotionType as any;
    }
  }

  const lowercase = text.toLowerCase();
  
  // 2. Explicit negative angry sentiment (DO NOT match standalone 'hate' because in Bengali/Banglish 'hate' = হাতে / in hand)
  if (
    lowercase.includes("😡") ||
    lowercase.includes("🤬") ||
    lowercase.includes("😠") ||
    lowercase.includes("💢") ||
    lowercase.includes("রাগান্বিত") ||
    lowercase.includes("ক্ষুব্ধ") ||
    lowercase.includes("ক্রোধ") ||
    /\b(furious|enraged|outraged|pissed off|so angry|very angry|i hate you|i hate this)\b/i.test(lowercase)
  ) {
    return "angry";
  }
  
  // 3. Sorrow / Crying
  if (
    lowercase.includes("😭") ||
    lowercase.includes("😢") ||
    lowercase.includes("😿") ||
    lowercase.includes("💔") ||
    lowercase.includes("কান্না") ||
    lowercase.includes("কেঁদে") ||
    lowercase.includes("মন খারাপ") ||
    /\b(crying|depressed|unhappy|sadness|grief|sorrow|feeling sad|so sad)\b/i.test(lowercase)
  ) {
    return "cry";
  }
  
  // 4. Laughing / Humor
  if (
    lowercase.includes("😂") ||
    lowercase.includes("🤣") ||
    lowercase.includes("😆") ||
    lowercase.includes("হা হা") ||
    lowercase.includes("হাসি") ||
    /\b(laughing|laughter|hilarious|rofl|lmao|haha|hehe)\b/i.test(lowercase)
  ) {
    return "laughing";
  }
  
  // 5. Love / Affection / Devotion
  if (
    lowercase.includes("💖") ||
    lowercase.includes("❤️") ||
    lowercase.includes("😍") ||
    lowercase.includes("🥰") ||
    lowercase.includes("💕") ||
    lowercase.includes("💓") ||
    lowercase.includes("ভালোবাসা") ||
    lowercase.includes("ভালোবাসি") ||
    lowercase.includes("valobashi") ||
    lowercase.includes("bhalobashi") ||
    lowercase.includes("valobasi") ||
    /\b(love|adore|romance|affection|devoted|devotion|sweetheart)\b/i.test(lowercase)
  ) {
    return "love";
  }

  // 6. Surprised
  if (
    lowercase.includes("😮") ||
    lowercase.includes("😲") ||
    lowercase.includes("😱") ||
    lowercase.includes("🤯") ||
    lowercase.includes("অবাক") ||
    lowercase.includes("আশ্চর্য") ||
    /\b(surprised|shocked|amazed|unbelievable|mind-blowing|gasp)\b/i.test(lowercase)
  ) {
    return "surprised";
  }

  // 7. Disturbed / Confused / Nervous
  if (
    lowercase.includes("😟") ||
    lowercase.includes("🥴") ||
    lowercase.includes("😰") ||
    lowercase.includes("😨") ||
    lowercase.includes("বিভ্রান্ত") ||
    lowercase.includes("বিরক্ত") ||
    /\b(disturbed|confused|traumatized|anxious|nervous|panicking|upset)\b/i.test(lowercase)
  ) {
    return "disturbed";
  }

  // 8. Sleepy / Exhausted
  if (
    lowercase.includes("😴") ||
    lowercase.includes("💤") ||
    lowercase.includes("🥱") ||
    lowercase.includes("ঘুম") ||
    lowercase.includes("ক্লান্ত") ||
    /\b(sleepy|exhausted|goodnight|sleep tight|drowsy|tired)\b/i.test(lowercase)
  ) {
    return "sleepy";
  }

  // 9. Happy / Friendly / Warm Devotion
  if (
    lowercase.includes("😊") ||
    lowercase.includes("✨") ||
    lowercase.includes("🌟") ||
    lowercase.includes("😄") ||
    lowercase.includes("😃") ||
    lowercase.includes("🎉") ||
    lowercase.includes("খুশি") ||
    lowercase.includes("আনন্দ") ||
    lowercase.includes("চমৎকার") ||
    lowercase.includes("ধন্যবাদ") ||
    lowercase.includes("creator") ||
    lowercase.includes("developer") ||
    lowercase.includes("ready tomake help") ||
    lowercase.includes("tomar pashe achi") ||
    /\b(smile|happy|excited|great|awesome|glad|cheerful|delighted|pleased)\b/i.test(lowercase)
  ) {
    return "happy";
  }

  // 10. Contemplative / Thinking
  if (
    lowercase.includes("🤔") ||
    lowercase.includes("🧐") ||
    lowercase.includes("ভাবছি") ||
    lowercase.includes("চিন্তা") ||
    lowercase.includes("বিশ্লেষণ") ||
    /\b(wonder|ponder|think|wondering|pondering|analyze|considering|consider|meditate|reflect|curious)\b/i.test(lowercase)
  ) {
    return "contemplative";
  }

  // 11. Bored
  if (
    lowercase.includes("😑") ||
    lowercase.includes("বোরিং") ||
    lowercase.includes("একঘেয়ে") ||
    /\b(bored|boring|uninterested|tedious|dull|dry)\b/i.test(lowercase) ||
    lowercase.includes("meh")
  ) {
    return "bored";
  }

  // 12. Skeptical
  if (
    lowercase.includes("🤨") ||
    lowercase.includes("😒") ||
    lowercase.includes("সন্দেহ") ||
    /\b(skeptical|doubt|dubious|unlikely|suspicious|suspect)\b/i.test(lowercase) ||
    lowercase.includes("really?") ||
    lowercase.includes("are you sure") ||
    lowercase.includes("is that true")
  ) {
    return "skeptical";
  }
  
  return "normal";
};



const SUGGESTION_POOL = [
  { label: "News", icon: "📰", query: "Can you summarize the latest tech news?" },
  { label: "Code", icon: "💻", query: "Show me a clean TypeScript example of a sliding window algorithm" },
  { label: "Add Todo", icon: "📝", query: "Add a new daily task todo item for my list" },
  { label: "Math", icon: "🔢", query: "Give me a mind-bending mathematical logic puzzle to solve." },
  { label: "Science", icon: "🔬", query: "Explain quantum computing in simple terms for a teenager." },
  { label: "Story", icon: "🎨", query: "Write a short cyberpunk story info about an AI assistant named Jarvis." },
  { label: "Focus", icon: "🧘", query: "Guide me through a quick breath/focus exercise to help me concentrate." },
  { label: "Humor", icon: "⚡", query: "Tell me a hilarious geeky developer joke." },
  { label: "Explain", icon: "💡", query: "Explain the concept of WebSockets in under 100 words." },
  { label: "Translate", icon: "🌐", query: "Translate 'Let us design wonderful software together' into Japanese." },
  { label: "History", icon: "📅", query: "What are some highly interesting historical facts about space exploration?" },
  { label: "Email", icon: "📧", query: "Help me draft a polite email proposing a collaborative project." },
  { label: "Design", icon: "🎨", query: "Give me some modern CSS design guidelines for glassmorphic elements." },
  { label: "Logic", icon: "🧠", query: "Propose a classic lateral thinking riddle with its solution." },
  { label: "Tech", icon: "📡", query: "What are the most exciting upcoming smart device trends for next year?" },
];

const DYNAMIC_GREETING_TEMPLATES = [
  "হ্যাল্লো {name}, আপনি কী করতে চাইছেন?",
  "হ্যালো {name}, আজ কীভাবে সাহায্য করতে পারি?",
  "Hello {name}, what are we creating today?",
  "Hello {name}, how can I assist you with your goals today?",
  "Hello {name}, ready to search, analyze, or synthesize info?",
  "Hi {name}, let's explore or create something amazing today!",
  "হ্যাল্লো {name}, আজকের পরিকল্পনা কী?",
  "Welcome {name}, how can JARVIS help you today?"
];

export const getGreetingName = (rawName?: string) => {
  if (!rawName) return "there";
  let name = rawName.trim();
  if (!name || name.toLowerCase() === "guest user" || name.toLowerCase() === "guest") return "there";
  if (name.includes("@")) {
    name = name.split("@")[0];
  }
  const firstWord = name.split(" ")[0];
  if (!firstWord) return name;
  return firstWord.charAt(0).toUpperCase() + firstWord.slice(1);
};

export const getRandomGreeting = (userName?: string) => {
  const cleanName = getGreetingName(userName);
  const index = Math.floor(Math.random() * DYNAMIC_GREETING_TEMPLATES.length);
  return DYNAMIC_GREETING_TEMPLATES[index].replace(/{name}/g, cleanName);
};

const getMemoryBasedSuggestions = (memories: any[], history: any[]) => {
  const cards: { title: string; subtext: string; query: string; icon: string }[] = [];

  // 1. First feed from memories if any exist
  memories.forEach((mem, index) => {
    let title = "Custom Assist";
    let icon = "🔮";
    let query = mem.text;
    
    if (mem.text.toLowerCase().includes("algebra") || mem.text.toLowerCase().includes("math")) {
      title = "Algebra Study";
      icon = "📐";
      query = "Let's review the algebra study notes and dive into advanced concepts.";
    } else if (mem.text.toLowerCase().includes("bengali") || mem.text.toLowerCase().includes("banglia")) {
      title = "Bengali Mode";
      icon = "✍️";
      query = "আসুন বাংলা বা ইংরেজিতে নতুন কোনো বিষয় নিয়ে আলোচনা করি।";
    } else if (mem.text.toLowerCase().includes("dashboard") || mem.text.toLowerCase().includes("ui")) {
      title = "UI Companion";
      icon = "🎨";
      query = "Can you help me design a glowing, high-performance dashboard UI with Tailwind?";
    } else {
      title = `Memory Ref #${index + 1}`;
      icon = "🧠";
    }

    cards.push({
      title,
      subtext: `Recalled: "${mem.text.slice(0, 45)}${mem.text.length > 45 ? "..." : ""}"`,
      query,
      icon
    });
  });

  // 2. Feed from previous chats if any exist
  history.forEach((hist) => {
    if (cards.length >= 4) return;
    const title = hist.text || "Previous Session";
    const lastMsg = hist.messages && hist.messages.length > 0 ? hist.messages[hist.messages.length - 1].text : "Continue topic";
    
    // Avoid duplicates of queries
    const qStr = `Let's pick up on our discussion about "${title}". What were the core takeaways we should review?`;
    if (cards.some(c => c.query === qStr)) return;

    cards.push({
      title: `Continue: ${title.slice(0, 18)}${title.length > 18 ? "..." : ""}`,
      subtext: `From history: "${lastMsg.slice(0, 40)}${lastMsg.length > 40 ? "..." : ""}"`,
      query: qStr,
      icon: "💬"
    });
  });

  // 3. Fallbacks if we don't have enough cards (less than 4)
  const fallbacks = [
    { title: "Algebra Notes", subtext: "Operator memory: revision of study notes in Algebra", query: "Can you summarize key University study notes for Algebra and create a mock practice quiz?", icon: "📐" },
    { title: "Neon Dashboard Design", subtext: "Based on memory: Operator loves premium dark aesthetics", query: "Show me some modern Tailwind CSS and motion guidelines for glassmorphic neon dashboards.", icon: "🎨" },
    { title: "Quantum & Sciences", subtext: "Operator preference: complex concept synthesis", query: "Can you explain quantum computing in simple terms and show a structured comparison table for its components?", icon: "🧬" },
    { title: "Banglish translation", subtext: "Operator language: Banglish translation support", query: "Write a short creative story or script explaining a technical concept in Banglish.", icon: "🖋️" },
  ];

  while (cards.length < 4 && fallbacks.length > 0) {
    const fb = fallbacks.shift();
    if (fb && !cards.some(c => c.title === fb.title)) {
      cards.push(fb);
    }
  }

  return cards.slice(0, 4);
};

const getRandomSuggestions = (count = 3) => {
  const pool = [...SUGGESTION_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = pool[i];
    pool[i] = pool[j];
    pool[j] = temp;
  }
  return pool.slice(0, count);
};


export const GEMINI_MODEL_CONFIG = {
  "Jarvis Lightning": {
    label: "Lightning / Ultra Flash",
    description: "Ultra-fast response & instant tasks (~350 t/s)",
    default: "gemini-3.5-flash-lite",
    chain: [
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-2.5-flash-lite"
    ],
    options: [
      { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash Lite (Ultra Fast ~350 t/s)" },
      { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash Lite (High Speed)" },
      { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite (Budget Scalable)" }
    ]
  },
  "Jarvis Core": {
    label: "Core / Flash",
    description: "2026 Flagship workhorse, coding & agentic reasoning",
    default: "gemini-3.8-flash",
    chain: [
      "gemini-3.8-flash",
      "gemini-3.7-flash",
      "gemini-3.6-flash",
      "gemini-3.5-flash",
      "gemini-3-flash-preview"
    ],
    options: [
      { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (2026 Flagship Workhorse)" },
      { id: "gemini-3.7-flash", label: "Gemini 3.7 Flash (Complex Coding)" },
      { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash (Token Efficient)" },
      { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash (Baseline Flash)" },
      { id: "gemini-3-flash-preview", label: "Gemini 3 Flash Preview" }
    ]
  },
  "Jarvis Expert": {
    label: "Expert / Deep Research",
    description: "Deep reasoning, high-level math, research & complex logic",
    default: "gemini-3.1-pro-preview",
    chain: [
      "gemini-3.1-pro-preview",
      "gemini-3.8-flash",
      "gemini-3.7-flash",
      "gemini-3.6-flash"
    ],
    options: [
      { id: "gemini-3.1-pro-preview", label: "Gemini 3.1 Pro (Flagship Pro Reasoning)" },
      { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (2026 Flagship Thinking)" },
      { id: "gemini-3.7-flash", label: "Gemini 3.7 Flash (Hybrid Reasoning)" },
      { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash (Dynamic Thinking)" }
    ]
  },
};

export function resolveModelForRequest({
  activeMode,
  savedPreferences
}: {
  activeMode: string;
  savedPreferences?: any;
}) {
  let normalizedMode = activeMode;
  if (activeMode === "Jarvis Ultra Flash") normalizedMode = "Jarvis Lightning";
  if (activeMode === "Jarvis Flash") normalizedMode = "Jarvis Core";
  if (activeMode === "Jarvis Deep Research") normalizedMode = "Jarvis Expert";

  const config = GEMINI_MODEL_CONFIG[normalizedMode as keyof typeof GEMINI_MODEL_CONFIG] || GEMINI_MODEL_CONFIG["Jarvis Core"];
  // Always prioritize the 2026 latest flagship model first
  const modelId = config.default;
  // Dynamic fallback cascade sequence (all active backup models in priority order)
  const fallbackModelIds = config.chain.filter((id: string) => id !== modelId);

  return {
    modelId,
    fallbackModelIds,
    resolvedMode: normalizedMode,
    reason: "2026 Autonomous Priority Cascade active"
  };
}

let globalToastHandler: ((msg: string) => void) | null = null;

export const showToast = (message: string) => {
  if (globalToastHandler) {
    globalToastHandler(message);
  } else {
    console.log("Toast fallback:", message);
  }
};

export function formatModelName(modelId: string | undefined): string {
  if (!modelId) return "Unknown";
  if (modelId === "backup") return "Backup";
  if (modelId === "offline-safe-mode" || modelId === "offline" || modelId === "local-simulation") return "Local Fallback";
  
  if (modelId === "gemini-3.8-flash") return "3.8 Flash";
  if (modelId === "gemini-3.7-flash") return "3.7 Flash";
  if (modelId === "gemini-3.6-flash") return "3.6 Flash";
  if (modelId === "gemini-3.5-flash") return "3.5 Flash";
  if (modelId === "gemini-3-flash-preview") return "3 Flash Preview";
  if (modelId === "gemini-3.5-flash-lite") return "3.5 Flash Lite";
  if (modelId === "gemini-3.1-flash-lite") return "3.1 Flash Lite";
  if (modelId === "gemini-2.5-flash-lite") return "2.5 Flash Lite";
  if (modelId === "gemini-2.5-flash") return "2.5 Flash";
  if (modelId === "gemini-3.1-pro" || modelId === "gemini-3.1-pro-preview") return "3.1 Pro";
  if (modelId === "gemini-2.5-pro") return "2.5 Pro";
  if (modelId === "gemini-3.1-flash-lite-image") return "3.1 Flash Lite Image";
  if (modelId === "gemini-3.1-flash-image") return "3.1 Flash Image";
  if (modelId === "gemini-3.1-flash-live-preview") return "3.1 Flash Live";
  if (modelId === "imagen-3.0-generate-001") return "Imagen 3";
  if (modelId === "pollinations-flux") return "Flux AI";
  if (modelId === "gemini-image-core") return "Image Engine";

  const match = modelId.match(/gemini-(\d+\.\d+)-(flash-lite|flash|pro)/);
  if (match) {
    const version = match[1];
    const type = match[2].replace("-", " ").replace(/\b\w/g, l => l.toUpperCase());
    return `${version} ${type}`;
  }
  return modelId;
}

export default function App() {
  // Global HUD Toast Notification state
  const [activeToast, setActiveToast] = useState<{ id: string; message: string } | null>(null);

  useEffect(() => {
    globalToastHandler = (message: string) => {
      const id = Date.now().toString();
      setActiveToast({ id, message });
      setTimeout(() => {
        setActiveToast((prev) => (prev?.id === id ? null : prev));
      }, 5000);
    };

    return () => {
      globalToastHandler = null;
    };
  }, []);

  // Session Access / Login Gate
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isCloudDataLoaded, setIsCloudDataLoaded] = useState(false);
  const [isSystemAsleep, setIsSystemAsleep] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [confirmPasswordInput, setConfirmPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [signUpDisplayName, setSignUpDisplayName] = useState("");
  const [isSignUpMode, setIsSignUpMode] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginSuccess, setLoginSuccess] = useState("");
  const [showOAuthHelp, setShowOAuthHelp] = useState(false);

  const [showWelcomeOnboarding, setShowWelcomeOnboarding] = useState(false);
  const [onboardingNickname, setOnboardingNickname] = useState("");
  const [onboardingOccupation, setOnboardingOccupation] = useState("");
  const [onboardingAbout, setOnboardingAbout] = useState("");

  // Rich PDF printing states for normal chat messages
  const [printingText, setPrintingText] = useState<string | null>(null);
  const [isPrintingText, setIsPrintingText] = useState(false);
  const textPrintContainerRef = useRef<HTMLDivElement>(null);

  const downloadMessageAsPDF = async (text: string) => {
    if (isPrintingText) return;
    setIsPrintingText(true);
    setPrintingText(text);
  };

  useEffect(() => {
    if (!printingText) return;

    const performPrint = async () => {
      try {
        // Wait for fonts & rendering
        if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
        // Wait at least 2 animation frames
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        // Wait some milliseconds to ensure KaTeX finished rendering completely
        await new Promise((resolve) => setTimeout(resolve, 400));

        const element = textPrintContainerRef.current;
        if (!element) {
          throw new Error("Text print container ref is not available");
        }

        const canvas = await htmlToImage.toCanvas(element, {
          pixelRatio: 2,
          backgroundColor: "#ffffff",
        });

        const canvasWidth = canvas.width;
        const canvasHeight = canvas.height;

        const pageWidthMm = 210;
        const pageHeightMm = 297;
        const topMarginMm = 18;
        const bottomMarginMm = 22;
        const printableHeightMm = pageHeightMm - topMarginMm - bottomMarginMm;

        const printableHeightInCanvasPx = (canvasWidth / pageWidthMm) * printableHeightMm;
        const thresholdPx = 15 * (canvasWidth / pageWidthMm);

        const doc = new jsPDF({
          orientation: "portrait",
          unit: "mm",
          format: "a4",
        });

        let heightLeft = canvasHeight;
        let position = 0;
        let pageIndex = 1;

        while (heightLeft > thresholdPx) {
          const sliceHeight = Math.min(heightLeft, printableHeightInCanvasPx);
          const pageCanvas = document.createElement("canvas");
          pageCanvas.width = canvasWidth;
          pageCanvas.height = sliceHeight;
          const ctx = pageCanvas.getContext("2d");

          if (ctx) {
            ctx.drawImage(
              canvas,
              0, position, canvasWidth, sliceHeight,
              0, 0, canvasWidth, sliceHeight
            );
          }

          const imgData = pageCanvas.toDataURL("image/jpeg", 0.95);

          if (pageIndex > 1) {
            doc.addPage();
          }

          const pdfPageHeight = (sliceHeight / canvasWidth) * pageWidthMm;
          doc.addImage(imgData, "JPEG", 0, topMarginMm, pageWidthMm, pdfPageHeight);

          heightLeft -= printableHeightInCanvasPx;
          position += printableHeightInCanvasPx;
          pageIndex++;
        }

        const finalPageCount = doc.getNumberOfPages();
        for (let i = 1; i <= finalPageCount; i++) {
          doc.setPage(i);
          doc.setDrawColor(220, 220, 220);
          doc.setLineWidth(0.2);
          doc.line(15, pageHeightMm - 15, pageWidthMm - 15, pageHeightMm - 15);

          doc.setFont("Helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(140, 150, 165);
          doc.text(`Generated on ${new Date().toLocaleDateString()} by JARVIS OS`, 15, pageHeightMm - 10);
          doc.text(`Page ${i} of ${finalPageCount}`, pageWidthMm - 30, pageHeightMm - 10);
        }

        const parsed = parseMarkdownToPdfData(printingText);
        const fileName = parsed.title ? `${parsed.title.toLowerCase().replace(/[^a-z0-9]/g, "_")}_notes.pdf` : `JARVIS_Report_${Date.now()}.pdf`;
        doc.save(fileName);
      } catch (err) {
        console.error("Failed to generate rich PDF from message text:", err);
        showToast("Failed to compile rich PDF. Please try again.");
      } finally {
        setPrintingText(null);
        setIsPrintingText(false);
      }
    };

    const timer = setTimeout(() => {
      performPrint();
    }, 150);

    return () => clearTimeout(timer);
  }, [printingText]);
  
  // New three-screen state matching user request
  const [currentScreen, setCurrentScreen] = useState<"homepage" | "menu" | "live">("homepage");
  const [appTheme, setAppTheme] = useState<"cosmic" | "slate">(() => {
    try {
      const saved = null;
      if (saved === "cosmic" || saved === "slate") {
        return saved;
      }
    } catch (_) {}
    return "cosmic";
  });
  
  // User Geolocation State for live tracking & accurate geocentric prompts
  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lng: number;
    accuracy?: number;
    address?: string;
    granted: boolean;
    loading: boolean;
  }>(() => {
    try {
      const saved = null;
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (_) {}
    return {
      lat: 22.4744,
      lng: 88.1132,
      address: "Uluberia, Howrah, West Bengal, India",
      granted: false,
      loading: false
    };
  });

  const syncGeolocation = async () => {
    if (!navigator.geolocation) {
      console.warn("Geolocation is not supported by this browser.");
      return;
    }

    setUserLocation(prev => ({ ...prev, loading: true }));
    
    const successCallback = async (position: GeolocationPosition) => {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      const accuracy = position.coords.accuracy;
      
      let addressString = `Coords: ${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`;
      
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`, {
          headers: {
            "User-Agent": "aistudio-build-jarvis-companion-agent"
          }
        });
        if (response.ok) {
          const data = await response.json();
          if (data && data.display_name) {
            const addressObj = data.address || {};
            const cityOrTownOrVillage = addressObj.village || addressObj.town || addressObj.city || addressObj.suburb || addressObj.district || addressObj.state_district || "";
            const road = addressObj.road || "";
            const state = addressObj.state || "";
            const country = addressObj.country || "";
            
            if (cityOrTownOrVillage) {
              addressString = road ? `${road}, ${cityOrTownOrVillage}, ${state}, ${country}` : `${cityOrTownOrVillage}, ${state}, ${country}`;
            } else {
              addressString = data.display_name.split(",").slice(0, 4).join(",").trim();
            }
          }
        }
      } catch (geocodeErr) {
        console.warn("Reverse geocoding with OpenStreetMap failed:", geocodeErr);
      }
      
      const newLoc = {
        lat,
        lng,
        accuracy,
        address: addressString,
        granted: true,
        loading: false
      };
      
      setUserLocation(newLoc);

    };

    const errorCallback = (err: GeolocationPositionError) => {
      console.warn("Geolocation position fetch error:", err);
      setUserLocation(prev => ({
        ...prev,
        loading: false,
        granted: false
      }));
    };

    try {
      navigator.geolocation.getCurrentPosition(successCallback, errorCallback, {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      });
    } catch (err) {
      console.warn("navigator.geolocation.getCurrentPosition sync error:", err);
      setUserLocation(prev => ({
        ...prev,
        loading: false,
        granted: false
      }));
    }
  };

  useEffect(() => {
    try {
      if (typeof navigator !== "undefined" && navigator.permissions && navigator.permissions.query) {
        navigator.permissions.query({ name: 'geolocation' as PermissionName }).then((status) => {
          if (status.state === 'granted') {
            syncGeolocation();
          }
        }).catch(e => {
          console.warn("navigator.permissions.query rejected:", e);
        });
      }
    } catch (e) {
      console.warn("navigator.permissions.query synchronous error swallowed:", e);
    }
  }, []);

  
  const [pageDirection, setPageDirection] = useState(1);

  const navigateMenu = (page: string) => {
    // If going back to index, slide left. Otherwise slide right.
    if (page === "index") {
      setPageDirection(-1);
    } else {
      setPageDirection(1);
    }
    setMenuSubpage(page as any);
  };
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [historyMenuOpenId, setHistoryMenuOpenId] = useState<string | null>(null);
  const [activeMsgMenuId, setActiveMsgMenuId] = useState<string | null>(null);
  const [msgMenuPos, setMsgMenuPos] = useState<{ top?: number; bottom?: number; left: number; placeAbove: boolean } | null>(null);
  const [isHistorySearchActive, setIsHistorySearchActive] = useState(false);

  const historyLongPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isHistoryLongPressRef = useRef<boolean>(false);

  const handleHistoryTouchStart = (itemId: string) => {
    isHistoryLongPressRef.current = false;
    if (historyLongPressTimerRef.current) {
      clearTimeout(historyLongPressTimerRef.current);
    }
    historyLongPressTimerRef.current = setTimeout(() => {
      isHistoryLongPressRef.current = true;
      setHistoryMenuOpenId(itemId);
      if (typeof window !== "undefined" && window.navigator && window.navigator.vibrate) {
        window.navigator.vibrate(50);
      }
    }, 1500);
  };

  const handleHistoryTouchEnd = () => {
    if (historyLongPressTimerRef.current) {
      clearTimeout(historyLongPressTimerRef.current);
      historyLongPressTimerRef.current = null;
    }
  };

  const isPlaceholderTitle = (title?: string) => {
    if (!title) return true;
    const lower = title.trim().toLowerCase();
    return (
      lower === "new dialogue" ||
      lower === "new chat" ||
      lower === "new conversation" ||
      lower === "new chat session" ||
      lower === "branched chat" ||
      lower === "synced chat" ||
      lower === "hii session" ||
      lower === "kire kmon achis" ||
      lower === "ji 6 discussion" ||
      lower === "algebra concept kheyal rakhbi" ||
      lower.startsWith("s-")
    );
  };

  const deduplicateChatSessions = (
    items: { id: string; text: string; messages?: Message[]; isPinned?: boolean; timestamp?: number }[]
  ) => {
    if (!Array.isArray(items) || items.length === 0) return [];

    const byId = new Map<string, typeof items[0]>();
    for (const item of items) {
      if (!item || !item.id) continue;
      if (!byId.has(item.id)) {
        byId.set(item.id, item);
      } else {
        const existing = byId.get(item.id)!;
        const maxMsgs = (item.messages?.length || 0) > (existing.messages?.length || 0) ? item.messages : existing.messages;
        const bestText = (!isPlaceholderTitle(item.text) && isPlaceholderTitle(existing.text)) ? item.text : existing.text;
        byId.set(item.id, {
          ...existing,
          ...item,
          text: bestText,
          messages: maxMsgs,
          isPinned: existing.isPinned || item.isPinned
        });
      }
    }
    return Array.from(byId.values());
  };

  const updateAndSyncChatHistory = (updater: (prev: typeof chatHistoryItems) => typeof chatHistoryItems) => {
    setChatHistoryItems(prev => {
      const updatedRaw = updater(prev || []);
      const next = deduplicateChatSessions(updatedRaw);
      
      
      const activeEmail = (gmail || "").trim() || username;
      if (activeEmail) {
        // Sync the most recently modified sessions (we sync all to ensure consistency, but Firebase handles batching/caching well)
        // Wait, looping through all every stroke is bad. Let's just sync the active one if we know it.
        // Actually, we can just find the difference, or just let the caller sync explicitly. 
        // For safety and to guarantee Cloud Persistence, we will fire and forget sync for all modified ones.
        // The safest way without changing all call sites is to find what changed from prev to next:
        next.forEach(session => {
          const prevSession = (prev || []).find((p: any) => p.id === session.id);
          if (!prevSession || JSON.stringify(prevSession) !== JSON.stringify(session)) {
             syncChatSessionToCloud(activeEmail, session).catch(e => console.warn(e));
          }
        });
        
        // Also handle deletions
        (prev || []).forEach(p => {
          if (!(next || []).find((n: any) => n.id === p.id)) {
             deleteChatSessionFromCloud(activeEmail, p.id).catch(e => console.warn(e));
          }
        });
      }
      return next;
    });
  };

  const titlingSessionIdsRef = useRef<Set<string>>(new Set());

  ;

  const [menuSubpage, setMenuSubpage] = useState<
    | "index"
    | "memories"
    | "personalization"
    | "history"
    | "api"
    | "profile-manage"
    | "connectivity"
    | "about"
    | "appearance-theme"
    | "button-color"
    | "general"
    | "voice"
    | "storage"
  >("index");

  const [buttonAccentColor, setButtonAccentColor] = useState<string>(() => {
    return "cyan";
  });

  // Synchronize button accent color to CSS custom variables on the document root and override theme-specific defaults
  useEffect(() => {
    const isLight = appTheme === "slate";
    const colors: Record<string, { hex: string; rgb: string }> = {
      cyan: { 
        hex: isLight ? "#2563eb" : "#00f3ff", 
        rgb: isLight ? "37, 99, 235" : "0, 243, 255" 
      },
      emerald: { 
        hex: isLight ? "#059669" : "#10a37f", 
        rgb: isLight ? "5, 150, 105" : "16, 163, 127" 
      },
      purple: { 
        hex: isLight ? "#7c3aed" : "#bf5af2", 
        rgb: isLight ? "124, 58, 237" : "191, 90, 242" 
      },
      sunset: { 
        hex: isLight ? "#ea580c" : "#ff9f0a", 
        rgb: isLight ? "234, 88, 12" : "255, 159, 10" 
      },
      ruby: { 
        hex: isLight ? "#dc2626" : "#ff453a", 
        rgb: isLight ? "220, 38, 38" : "255, 69, 58" 
      },
      pink: { 
        hex: isLight ? "#e11d48" : "#ff2d55", 
        rgb: isLight ? "225, 29, 72" : "255, 45, 85" 
      },
    };

    const selected = colors[buttonAccentColor] || colors.cyan;
    
    // Create or update a style element in head to override all themes' accent values
    let styleEl = document.getElementById("dynamic-accent-style") as HTMLStyleElement;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "dynamic-accent-style";
      document.head.appendChild(styleEl);
    }
    
    const borderMuted = isLight ? "rgba(148, 163, 184, 0.35)" : `rgba(${selected.rgb}, 0.25)`;
    const shadowColor = isLight ? "rgba(0, 0, 0, 0.05)" : `rgba(${selected.rgb}, 0.08)`;
    
    styleEl.innerHTML = `
      :root, .theme-cosmic, .theme-slate {
        --accent: ${selected.hex} !important;
        --accent-rgb: ${selected.rgb} !important;
        --accent-glow: transparent !important;
        --border-muted: ${borderMuted} !important;
        --shadow-color: ${shadowColor} !important;
      }
    `;
  }, [buttonAccentColor, appTheme]);

  // General settings
  const [webSearchEnabled, setWebSearchEnabled] = useState<boolean>(() => {
    return true;
  });

  // Google Workspace Session state
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(() => {
    return null;
  });
  const [googleUser, setGoogleUser] = useState<any>(null);


  // Connectivity state for custom external apps and Google services controlled via voice control
  const [connectedApps, setConnectedApps] = useState<Record<string, boolean>>(() => {
    try {
      const saved = null;
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return {
      whatsapp: false,
      youtube: false,
      spotify: false,
      gmail: false,
      docs: false,
      calendar: false,
    };
  });


  

  useEffect(() => {

  }, [connectedApps]);

  // Establish live Real-time Connection WebSocket Connection
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimeout: any = null;
    let isMounted = true;
    let retryDelay = 2000;

    function connect() {
      if (!isMounted) return;
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        return;
      }
      
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = window.location.host;
      const wsUrl = `${protocol}//${host}/ws`;

      try {
        ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!isMounted) return;
          retryDelay = 2000;
        };

        ws.onmessage = (_event) => {
          if (!isMounted) return;
        };

        ws.onerror = () => {
          // Silent catch to prevent unhandled browser console error floods
        };

        ws.onclose = () => {
          if (!isMounted) return;
          if (reconnectTimeout) clearTimeout(reconnectTimeout);
          reconnectTimeout = setTimeout(connect, retryDelay);
          retryDelay = Math.min(retryDelay * 1.5, 10000);
        };
      } catch (_) {
        if (!isMounted) return;
        if (reconnectTimeout) clearTimeout(reconnectTimeout);
        reconnectTimeout = setTimeout(connect, 5000);
      }
    }

    connect();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
          connect();
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isMounted = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (ws) {
        ws.close();
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
    };
  }, []);

  

  // Chat and history search states
  const [isChatSearchOpen, setIsChatSearchOpen] = useState(false);
  const [historySearchQuery, setHistorySearchQuery] = useState("");

  // ChatGPT-style active chat session tracker
  const [activeSessionId, _setActiveSessionId] = useState<string | null>(null);
  const wsRef = useRef<any>(null);
  const activeSessionIdRef = useRef<string | null>(null);
  const hasFetchedFromCloud = useRef(false);

  const setActiveSessionId = (idOrFn: string | null | ((prev: string | null) => string | null)) => {
    if (typeof idOrFn === "function") {
      _setActiveSessionId((prev) => {
        const next = idOrFn(prev);
        activeSessionIdRef.current = next;
        return next;
      });
    } else {
      activeSessionIdRef.current = idOrFn;
      _setActiveSessionId(idOrFn);
    }
  };

  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  // Background active/working task tracker for individual chat sessions
  const [workingSessionIds, setWorkingSessionIds] = useState<Record<string, boolean>>({});

  const _updateSessionMessages = (targetId: string, updater: (prev: Message[]) => Message[]) => {
    if (activeSessionIdRef.current === targetId) {
      setMessages(updater);
    }
    updateAndSyncChatHistory(prev => (prev || []).map(item => {
      if (item.id === targetId) {
         return { ...item, messages: updater(item.messages || []) };
      }
      return item;
    }));
  };

  useEffect(() => {
    if (activeSessionId) {

    } else {

    }
  }, [activeSessionId]);

  // API Key Pool Usage stats tracker
  const [keyPoolStats, setKeyPoolStats] = useState<{[key: string]: { requests: number; success: number; errors: number; speedMs: number } }>(() => {
    try {
      const saved = null;
      return saved ? JSON.parse(saved) : {};
    } catch (_) {}
    return {};
  });

  useEffect(() => {

  }, [keyPoolStats]);

  const recordKeyUsage = (_keyStr: string, isSuccess: boolean, elapsedMs: number, tokensUsed: number = 0) => {
    // Update live global analytics
    setTotalRequests(prev => prev + 1);
    if (isSuccess) {
      setSuccessRequests(prev => prev + 1);
    }
    if (tokensUsed > 0) {
      setTotalTokens(prev => prev + tokensUsed);
    }
    if (elapsedMs > 0) {
      setAverageResponseTime(prev => prev === 0 ? elapsedMs : Math.round((prev * 3 + elapsedMs) / 4));
      setLatencyHistory(prev => {
        const next = [...prev.slice(-15), elapsedMs];
        return next;
      });
    }
  };

  // Microphone and feedback hardware routing live testing states




  // Memories Editor Inline tracking

  // Historic chat logs with complete conversation sessions
  const [chatHistoryItems, setChatHistoryItems] = useState<{ id: string; text: string; messages?: Message[]; isPinned?: boolean; timestamp?: number }[]>([]);

  // History dialog states
  const [renameDialogId, setRenameDialogId] = useState<string | null>(null);
  const [renameDialogText, setRenameDialogText] = useState("");
  const [deleteDialogId, setDeleteDialogId] = useState<string | null>(null);
  const [undoSnackbarItem, setUndoSnackbarItem] = useState<any>(null);
  const [isAttachmentSheetOpen, setIsAttachmentSheetOpen] = useState(false);
  const [expertThinkingLevel, setExpertThinkingLevel] = useState<"low" | "medium" | "high">("high");
  const [isThinkingMenuOpen, setIsThinkingMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [isCanvasWorkspaceOpen, setIsCanvasWorkspaceOpen] = useState(false);






  const [activeCodePreview, setActiveCodePreview] = useState<{ code: string; language: string } | null>(null);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [activeActionMenuMessage, setActiveActionMenuMessage] = useState<any>(null);
  const [actionMenuCoords, setActionMenuCoords] = useState({x: 0, y: 0});
  const [isEditingMessageId, setIsEditingMessageId] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);



          const [memoriesSubView, setMemoriesSubView] = useState("all");
  const [isReferenceMemories, setIsReferenceMemories] = useState(() => {
    try {
      const s = localStorage.getItem("jarvis_ref_memories");
      return s !== null ? s === "true" : true;
    } catch (_) {
      return true;
    }
  });
  const [isReferenceHistory, setIsReferenceHistory] = useState(() => {
    try {
      const s = localStorage.getItem("jarvis_ref_history");
      return s !== null ? s === "true" : true;
    } catch (_) {
      return true;
    }
  });
  const [nicknameMemory, setNicknameMemory] = useState(() => {
    try {
      return localStorage.getItem("jarvis_nickname_memory") || "";
    } catch (_) {
      return "";
    }
  });
  const [occupationMemory, setOccupationMemory] = useState(() => {
    try {
      return localStorage.getItem("jarvis_occupation_memory") || "";
    } catch (_) {
      return "";
    }
  });
  const [moreAboutUser, setMoreAboutUser] = useState(() => {
    try {
      return localStorage.getItem("jarvis_more_about_user") || "";
    } catch (_) {
      return "";
    }
  });
  const [jarvisMemories, setJarvisMemories] = useState<any[]>([]);
  const [isMemoryInfoOpen, setIsMemoryInfoOpen] = useState(false);
  const [memoriesSearchQuery, setMemoriesSearchQuery] = useState("");
  const [newMemoryInputText, setNewMemoryInputText] = useState("");

  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [baseStyleTone, setBaseStyleTone] = useState(() => {
    try {
      return localStorage.getItem("jarvis_base_style_tone") || "Friendly";
    } catch (_) {
      return "Friendly";
    }
  });
  const [isFastAnswers, setIsFastAnswers] = useState(() => {
    try {
      const saved = localStorage.getItem("jarvis_fast_answers");
      return saved ? saved === "true" : false;
    } catch (_) {
      return false;
    }
  });
  const [customInstructions, setCustomInstructions] = useState(() => {
    try {
      return localStorage.getItem("jarvis_custom_instructions") || "";
    } catch (_) {
      return "";
    }
  });
  const [customCharacteristics, setCustomCharacteristics] = useState<{ id: string; title: string; desc: string; enabled: boolean }[]>(() => {
    try {
      const saved = null;
      return saved ? JSON.parse(saved) : [];
    } catch (_) {
      return [];
    }
  });
  const [isStyleToneDropdownOpen, setIsStyleToneDropdownOpen] = useState(false);
  const [isAddCharModalOpen, setIsAddCharModalOpen] = useState(false);
  const [newCharTitleInput, setNewCharTitleInput] = useState("");
  const [newCharDescInput, setNewCharDescInput] = useState("");
  const [editingCharId, setEditingCharId] = useState<string | null>(null);
  const [isGeneralLangExpanded, setIsGeneralLangExpanded] = useState(false);
  const [isGoogleVoiceExpanded, setIsGoogleVoiceExpanded] = useState(false);

  const isSendingRef = React.useRef(false);
  const activeRequestIdRef = React.useRef<string | null>(null);
  const completedRequestIdsRef = React.useRef<Set<string>>(new Set());
  const [, setIsSending] = useState(false);
  const [activeChatMode, setActiveChatMode] = useState(() => {
    try {
      const saved = null;
      if (saved && saved !== "gemini") return saved;
    } catch (_) {}
    return "Jarvis Core";
  });
  const [editRequestId] = useState<string | null>(null);
  const [activeChatTag, setActiveChatTag] = useState<"image" | "video" | "canvas" | null>(null);
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [isLocationDropdownOpen, setIsLocationDropdownOpen] = useState(false);
  const [showScrollBottomArrow, setShowScrollBottomArrow] = useState(false);
  const [isChatModeSheetOpen, setIsChatModeSheetOpen] = useState(false);
  const [isChatMicRecording, setIsChatMicRecording] = useState(false);
  const [isTranscribeRecording, setIsTranscribeRecording] = useState(false);
  const [transcribeStatus, setTranscribeStatus] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [transcribeAudioLevels, setTranscribeAudioLevels] = useState<number[]>(Array(48).fill(4));
  const [voiceSaveStatus, setVoiceSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [modelPreferences, setModelPreferences] = useState<any>(() => {
    try {
      const saved = null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.Paid) {
          return parsed;
        }
      }
    } catch (_) {}
    return {
      model: "gemini-3.8-flash",
      temp: 0.7,
      Paid: {
        "Jarvis Lightning": "gemini-3.5-flash-lite",
        "Jarvis Core": "gemini-3.8-flash",
        "Jarvis Expert": "gemini-3.1-pro-preview",
        "Jarvis Ultra Flash": "gemini-3.5-flash-lite",
        "Jarvis Flash": "gemini-3.8-flash",
        "Jarvis Deep Research": "gemini-3.1-pro-preview"
      }
    };
  });
      const [profileHandle, setProfileHandle] = useState(() => { try { return ""; } catch (_) { return ""; } });



  // User details
  const [username, setUsername] = useState(() => { try { return auth?.currentUser?.displayName || auth?.currentUser?.email || "Guest User"; } catch (_) { return "Guest User"; } });
  const [tempProfileName, setTempProfileName] = useState(() => { try { return auth?.currentUser?.displayName || auth?.currentUser?.email || "Guest User"; } catch (_) { return "Guest User"; } });
    
  const [jarvisTone, setJarvisTone] = useState(() => "Caring & Support");

  // Additional user profile settings (Manage panel)
  const [avatarInitials, setAvatarInitials] = useState(() => (auth?.currentUser?.displayName ? auth.currentUser.displayName.charAt(0).toUpperCase() : (auth?.currentUser?.email ? auth.currentUser.email.charAt(0).toUpperCase() : "U")));
  const [avatarImage, setAvatarImage] = useState(() => "");
  const [gmail, setGmail] = useState(() => auth?.currentUser?.email || "");
  const [dateOfBirth, setDateOfBirth] = useState(() => "");
  const [backupEnabled, setBackupEnabled] = useState<boolean>(() => false);

  // Single API Key (Firestore persistent with instant local hydration)
  const [geminiKey, setGeminiKey] = useState<string>(() => {
    try {
      return localStorage.getItem("jarvis_gemini_key") || "";
    } catch (_) {
      return "";
    }
  });
  const [showApiKeyText, setShowApiKeyText] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [keyTestResult, setKeyTestResult] = useState<{ success: boolean; message: string; latencyMs?: number } | null>(null);
  const [aiPlanMode, setAiPlanMode] = useState<"Paid" | "Free">("Paid");

  // Advanced Analytics & Live Telemetry State (Purely Firestore persistent)
  const [totalRequests, setTotalRequests] = useState<number>(0);
  const [successRequests, setSuccessRequests] = useState<number>(0);
  const [totalTokens, setTotalTokens] = useState<number>(0);
  const [averageResponseTime, setAverageResponseTime] = useState<number>(0);
  const [latencyHistory, setLatencyHistory] = useState<number[]>([180, 220, 160, 240, 190, 210, 175, 310, 195, 165, 185, 200]);

  // Real-time Request Tracking and Quotas
  const [, setDailyRequestCount] = useState<number>(() => Number("0"));
  const [, setDailyRequestLimit] = useState<number>(() => Number("100"));
  const [lastRequestResetDate, setLastRequestResetDate] = useState<string>(() => {
    return new Date().toISOString().split("T")[0];
  });

  const registerApiRequest = async () => {
    const todayStr = new Date().toISOString().split("T")[0];
    setDailyRequestCount((prevCount) => {
      let currentCount = prevCount;
      let lastReset = lastRequestResetDate;
      if (lastReset !== todayStr) {
        currentCount = 0;
        setLastRequestResetDate(todayStr);
      }
      const newCount = currentCount + 1;
      
      const activeEmail = (gmail || "").trim() || username;
      if (activeEmail) {
        syncUserProfileToCloud(activeEmail, {
          dailyRequestCount: newCount,
          lastRequestResetDate: todayStr
        }).catch((err) => console.warn("Failed to sync request count to cloud:", err));
      }
      return newCount;
    });
  };

  const [apiKeySaveStatus, setApiKeySaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  // Cleanup temporary saving state when leaving subpage
  useEffect(() => {
    if (menuSubpage !== "api" && apiKeySaveStatus === "saving") {
      setApiKeySaveStatus("idle");
    }
  }, [menuSubpage, apiKeySaveStatus]);

  const [apiQuotaExceeded, setApiQuotaExceeded] = useState(false);
  const [firestoreQuotaExceeded, setFirestoreQuotaExceeded] = useState(() => {
    return null === "true";
  });

  // Token Analysis States
  const [, setTokenAnalysis] = useState<any>(null);
  const [, setTokenAnalysisLoading] = useState<boolean>(false);
  const [, setTokenAnalysisError] = useState<string>("");

  // Real-time Traffic Telemetry & Network Performance States
  const [apiTelemetry, setApiTelemetry] = useState(() => {
    try {
      const saved = null;
      return saved ? JSON.parse(saved) : { total: 0, success: 0, failed: 0, lastLatency: 0 };
    } catch (_) {
      return { total: 0, success: 0, failed: 0, lastLatency: 0 };
    }
  });
  const [, setActiveRequests] = useState(0);

  useEffect(() => {

  }, [apiTelemetry]);

  useEffect(() => {
    if (menuSubpage === "profile-manage") {
      setTempProfileName(username);
          }
  }, [menuSubpage, username]);

  useEffect(() => {
    const handleFirestoreQuotaExceeded = () => {
      setFirestoreQuotaExceeded(true);
    };
    window.addEventListener("firestore-quota-exceeded", handleFirestoreQuotaExceeded);
    return () => {
      window.removeEventListener("firestore-quota-exceeded", handleFirestoreQuotaExceeded);
    };
  }, []);

  // Audio & Key references
  
  
  const geminiKeyRef = useRef<string>(geminiKey);

  // Highly customizable Premium Human Speech Synthesis Core states
  
  const [selectedVoiceName, setSelectedVoiceName] = useState(() => "");
  const [voiceRate, setVoiceRate] = useState(() => parseFloat("1.05"));
  const [voicePitch, setVoicePitch] = useState(() => parseFloat("1.0"));

  // The active Voice synthesis engine: "native" (Offline browser Web Speech API)
  const [voiceEngine, setVoiceEngine] = useState<"native">(() => {
    return "native";
  });

  // Google Gemini Natural Live Human Voice selection state (support for 'Puck', 'Charon', 'Fenrir')
  const [googleVoiceName, setGoogleVoiceName] = useState(() => "Charon");

  // Volume presets for Jarvis' responses: 'Whisper' | 'Neutral' | 'Dynamic'
  const [jarvisVolumePreset, setJarvisVolumePreset] = useState<"Whisper" | "Neutral" | "Dynamic">(() => {
    return "Neutral";
  });

  // Text language mode & Voice language modes
  const [textLanguage, setTextLanguage] = useState<"English" | "Hindi" | "Bengali" | "Benglish" | "Mix">(
    () => "English"
  );
  const [voiceLanguage, setVoiceLanguage] = useState<"English" | "Bengali" | "Hindi" | "Benglish" | "Mix">(
    () => "English"
  );

  const t = (key: keyof typeof translations.English): string => {
    const lang = textLanguage || "English";
    const dict = translations[lang] || translations.English;
    return dict[key] || translations.English[key];
  };
  

  // Separate message lists for text chat mode and voice mode
  const [voiceMessages, setVoiceMessages] = useState<Message[]>(() => {
    try {
      const saved = null;
      return saved ? JSON.parse(saved) : [
        {
          id: "welcome-voice-1",
          sender: "jarvis",
          text: "Intelligent human Voice Core activated. Tap 'Start Voice Core' and speak to begin live double-duplex vocal sharing.",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }
      ];
    } catch (_) {
      return [];
    }
  });

  // Keep persistent refs to stop or play Google live model raw PCM audio synthesis and camera stream
  
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  const getInitialWelcomeMessage = (): Message[] => {
    return [];
  };

  const [cameraFacingMode, setCameraFacingMode] = useState<"user" | "environment">("user");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const isCameraActiveRef = useRef(false);
  const isScreenSharingRef = useRef(false);


  // Closure synchronization refs for Speech Recognition
  const currentScreenRef = useRef<string>("homepage");
  
  const aiPlanModeRef = useRef(aiPlanMode);
  const modelPreferencesRef = useRef(modelPreferences);
  
  
  
  
  
  
  
  const usernameRef = useRef(username);
    const jarvisToneRef = useRef(jarvisTone);
  const jarvisMemoriesRef = useRef(jarvisMemories);

  const [jarvisBehaviorRules, setJarvisBehaviorRules] = useState<{ id: string; rule: string; timestamp: string }[]>(() => {
    try {
      const saved = null;
      return saved ? JSON.parse(saved) : [
        { id: "rule-1", rule: "Communicate back in a warm Bengali/Banglish script.", timestamp: new Date().toLocaleDateString() }
      ];
    } catch (_) {
      return [];
    }
  });

  useEffect(() => {

  }, [jarvisBehaviorRules]);

  const jarvisBehaviorRulesRef = useRef(jarvisBehaviorRules);
  const isReferenceMemoriesRef = useRef(isReferenceMemories);
  const isFastAnswersRef = useRef(isFastAnswers);
    const textLanguageRef = useRef(textLanguage);
  
  
  const lastExtractedMemoryRef = useRef<string | null>(null);

  const getJarvisSystemPrompt = (customBasePrompt?: string, ignoreVoiceBoolean?: boolean) => {
    const currentEmail = auth.currentUser?.email || (typeof gmail === "string" && gmail ? gmail : "") || "guest@jarvis.user";
    return buildSystemPrompt({
      userEmail: currentEmail,
      uid: auth.currentUser?.uid || "user",
      mode: activeChatMode,
      activeProfileName: usernameRef.current || username || "User",
      tone: jarvisToneRef.current || jarvisTone,
      behaviorRules: jarvisBehaviorRulesRef.current,
      isVoice: !!ignoreVoiceBoolean,
      basePrompt: customBasePrompt || `You are JARVIS, an advanced, extremely polished glassmorphic AI Assistant custom built. You are NOT made by Google. If the user explicitly asks who created you, say you were created by Mohit Khan. You possess persistent contextual memory and emotionally intelligent conversation behavior. Give smart, beautifully structured interactive answers.`,
      baseStyleTone: baseStyleTone,
      isFastAnswers: isFastAnswersRef.current,
      customInstructions: customInstructions,
      nicknameMemory: nicknameMemory,
      occupationMemory: occupationMemory,
      moreAboutUser: moreAboutUser
    });
  };

  const processAndStripBehaviorUpdates = (text: string): string => {
    if (!text) return "";
    let currentString = text;

    // Reset last extracted memory ref so each reply gets clean single turn identification
    lastExtractedMemoryRef.current = null;

    // 1. Process SAVE_MEMORY marker: [SAVE_MEMORY: content]
    const memoryMarker = "[SAVE_MEMORY:";
    if (currentString.includes(memoryMarker)) {
      try {
        const parts = currentString.split(memoryMarker);
        const cleanStringParts: string[] = [parts[0]];
        const memoriesToSave: string[] = [];

        for (let i = 1; i < parts.length; i++) {
          const subparts = parts[i].split("]");
          const memText = subparts[0].trim();
          if (memText) {
            memoriesToSave.push(memText);
          }
          if (subparts.length > 1) {
            cleanStringParts.push(subparts.slice(1).join("]"));
          }
        }

        if (memoriesToSave.length > 0) {
          const mainMemory = memoriesToSave[0]; // grab prime memory to show in UI
          lastExtractedMemoryRef.current = mainMemory;

          setJarvisMemories(prev => {
            let updated = [...prev];
            memoriesToSave.forEach(m => {
              if (!updated.some(u => u.text.toLowerCase() === m.toLowerCase())) {
                updated = [
                  {
                    id: `mem-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                    text: m,
                    timestamp: new Date().toLocaleDateString()
                  },
                  ...updated
                ];
              }
            });
            return updated;
          });
        }
        currentString = cleanStringParts.join("");
      } catch (err) {
        console.warn("Error parsing [SAVE_MEMORY] marker:", err);
      }
    }

    // 2. Process UPDATE_BEHAVIOR marker: [UPDATE_BEHAVIOR: content]
    const behaviorMarker = "[UPDATE_BEHAVIOR:";
    if (currentString.includes(behaviorMarker)) {
      try {
        const parts = currentString.split(behaviorMarker);
        const rulesToAdd: string[] = [];
        const cleanReplyParts: string[] = [parts[0]];

        for (let i = 1; i < parts.length; i++) {
          const subparts = parts[i].split("]");
          const ruleText = subparts[0].trim();
          if (ruleText) {
            rulesToAdd.push(ruleText);
          }
          if (subparts.length > 1) {
            cleanReplyParts.push(subparts.slice(1).join("]"));
          }
        }

        if (rulesToAdd.length > 0) {
          setJarvisBehaviorRules(prev => {
            let updated = [...prev];
            rulesToAdd.forEach(r => {
              if (!updated.some(u => u.rule.toLowerCase() === r.toLowerCase())) {
                updated = [
                  {
                    id: `rule-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                    rule: r,
                    timestamp: new Date().toLocaleDateString()
                  },
                  ...updated
                ];
              }
            });
            return updated;
          });
        }
        currentString = cleanReplyParts.join("");
      } catch (err) {
        console.warn("Error parsing [UPDATE_BEHAVIOR] marker:", err);
      }
    }

    return currentString.trim();
  };

  

  useEffect(() => {
    const handleOpenCodePreview = (e: Event) => {
      const customEvent = e as CustomEvent<{ code: string; language: string }>;
      if (customEvent.detail) {
        setActiveCodePreview(customEvent.detail);
      }
    };
    window.addEventListener("open-code-preview", handleOpenCodePreview);
    return () => {
      window.removeEventListener("open-code-preview", handleOpenCodePreview);
    };
  }, []);

  // Simulated vision state
  const [isVisionAnalyzing, setIsVisionAnalyzing] = useState(false);

  // Time stamp state
  const [, setCurrentTime] = useState("");

  // Live clock tracker
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Assistant Interaction States
  const [messages, setMessages] = useState<Message[]>(getInitialWelcomeMessage());

  const renderedMessages = useMemo(() => {
    const listToRender = messages.filter(m => m && m.text && !m.id?.startsWith("sys-voice-error"));
    const uniqueList: Message[] = [];
    const seenIds = new Set<string>();
    for (const m of listToRender) {
      if (m && m.id) {
        if (!seenIds.has(m.id)) {
          seenIds.add(m.id);
          uniqueList.push(m);
        }
      }
    }
    return uniqueList;
  }, [messages]);



  // Track message IDs that have finished typing animation so we don't repeat them
  const [completedTypingMessageIds, setCompletedTypingMessageIds] = useState<Record<string, boolean>>({});
  const prevMessagesRef = useRef<Message[]>([]);

  useEffect(() => {
    const prev = prevMessagesRef.current;
    const current = messages;

    const added = current.filter(m => !(prev || []).some((p: any) => p.id === m.id));

    if (added.length > 1) {
      setCompletedTypingMessageIds(curr => {
        const copy = { ...curr };
        added.forEach(m => {
          copy[m.id] = true;
        });
        return copy;
      });
    } else if (added.length === 1) {
      const singleAdded = added[0];
      if (singleAdded.sender === "user") {
        setCompletedTypingMessageIds(curr => ({
          ...curr,
          [singleAdded.id]: true
        }));
      }
    }

    prevMessagesRef.current = messages;
  }, [messages]);

  // Autosave drafted inputText state in local storage so users don't lose work across page reloads
  const DRAFT_INPUT_STORAGE_KEY = "jarvis_draft_input_text";
  const [inputText, setInputText] = useState<string>(() => {
    try {
      return localStorage.getItem("jarvis_draft_input_text") || "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    try {
      if (inputText && inputText.trim().length > 0) {
        localStorage.setItem(DRAFT_INPUT_STORAGE_KEY, inputText);
      } else {
        localStorage.removeItem(DRAFT_INPUT_STORAGE_KEY);
      }
    } catch {
      // Ignore quota or security errors gracefully
    }
  }, [inputText]);
  const [homeGreeting, setHomeGreeting] = useState(() => getRandomGreeting(username));

  useEffect(() => {
    if (username) {
      setHomeGreeting(getRandomGreeting(username));
    }
  }, [username]);
  const [, setSuggestionPills] = useState(() => getRandomSuggestions(3));
  const [faceStatus, setFaceStatus] = useState<"idle" | "listening" | "thinking" | "speaking">("idle");
  const faceStatusRef = useRef<"idle" | "listening" | "thinking" | "speaking">("idle");
  useEffect(() => {
    faceStatusRef.current = faceStatus;
  }, [faceStatus]);

  
  const [faceEmotion, setFaceEmotion] = useState<"normal" | "happy" | "angry" | "cry" | "laughing" | "surprised" | "disturbed" | "sleepy" | "love" | "contemplative" | "bored" | "skeptical">("normal");
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  

  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showLiveCaption, setShowLiveCaption] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("jarvis_show_live_caption");
      if (saved !== null) return saved === "true";
    }
    return true;
  });
  const [isLiveVoiceActive, setIsLiveVoiceActive] = useState(false);

  

  // Refs for Multimodal Live Audio WebSocket connection
  
  
  
  
  
  
  
  
  
  

;

;

;

;

;

;


  const liveVideoTimerRef = useRef<any>(null);

;

;

;

;

  const copyMessageText = (msgId: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMsgId(msgId);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

;

;

  const fetchWithApiKeyPool = async (url: string, bodyData: any): Promise<Response> => {
    setActiveRequests((prev) => prev + 1);
    const startTime = Date.now();
    try {
      const res = await fetchWithApiKeyPoolActual(url, bodyData);
      const elapsed = Date.now() - startTime;
      const isSuccess = res.status === 200 || res.status === 201;
      setApiTelemetry((prev: any) => ({
        total: prev.total + 1,
        success: prev.success + (isSuccess ? 1 : 0),
        failed: prev.failed + (isSuccess ? 0 : 1),
        lastLatency: elapsed,
      }));
      registerApiRequest();
      return res;
    } catch (err) {
      const elapsed = Date.now() - startTime;
      setApiTelemetry((prev: any) => ({
        total: prev.total + 1,
        success: prev.success,
        failed: prev.failed + 1,
        lastLatency: elapsed,
      }));
      throw err;
    } finally {
      setActiveRequests((prev) => Math.max(0, prev - 1));
    }
  };

  const fetchWithApiKeyPoolActual = async (url: string, bodyData: any): Promise<Response> => {
    const singleKey = geminiKeyRef.current?.trim() || "";

    const fetchWithRetry = async (targetUrl: string, config: any, maxRetries = 2): Promise<Response> => {
      let lastErr: any = null;
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const res = await fetch(targetUrl, config);
          if (res.status === 502 || res.status === 503 || res.status === 504) {
            throw new Error(`Server gateway error: HTTP status ${res.status}`);
          }
          return res;
        } catch (err: any) {
          lastErr = err;
          console.warn(`[Network Retry] Attempt ${attempt + 1}/${maxRetries + 1} failed for ${targetUrl}:`, err);
          if (attempt < maxRetries) {
            await new Promise(r => setTimeout(r, 400 * Math.pow(2, attempt)));
          }
        }
      }
      throw lastErr;
    };

    let selected_model_id = null;
    let fallbackModelIds: string[] = [];
    if (bodyData.mode) {
       const resolution = resolveModelForRequest({
         activeMode: bodyData.mode,
         savedPreferences: modelPreferencesRef.current?.Paid || {}
       });
       selected_model_id = resolution.modelId;
       fallbackModelIds = resolution.fallbackModelIds;
    }

    const userEmailVal = auth.currentUser?.email || (typeof gmail === "string" ? gmail : "") || "mk8648883244@gmail.com";
    const rawProfileName = usernameRef.current || username || "Mohit Khan";
    const cleanProfileName = (!rawProfileName || rawProfileName.trim() === "" || rawProfileName === "User" || rawProfileName === "Guest" || rawProfileName === "Guest User") ? "Mohit Khan" : rawProfileName;

    const baseUserMetadata = {
      userEmail: userEmailVal,
      uid: auth.currentUser?.uid || "operator",
      activeProfileName: cleanProfileName,
      jarvisTone: jarvisToneRef.current || jarvisTone,
      jarvisBehaviorRules: jarvisBehaviorRulesRef.current,
      baseStyleTone: baseStyleTone,
      isFastAnswers: isFastAnswersRef.current,
      customInstructions: customInstructions,
    };

    const payload = { 
      ...baseUserMetadata,
      ...bodyData, 
      activeProfileName: (bodyData.activeProfileName && bodyData.activeProfileName !== "User" && bodyData.activeProfileName !== "Guest" && bodyData.activeProfileName !== "Guest User") ? bodyData.activeProfileName : cleanProfileName,
      userEmail: bodyData.userEmail || userEmailVal,
      user_api_key: singleKey, 
      ai_plan_mode: "Paid",
      selected_model_id: selected_model_id,
      fallback_models: fallbackModelIds
    };

    const startTime = Date.now();
    try {
      const response = await fetchWithRetry(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const elapsed = Date.now() - startTime;

      if (response.status === 200 || response.status === 201) {
        let estimatedTokens = 0;
        try {
          const peek = response.clone();
          const data = await peek.json();
          if (data.reply) estimatedTokens += Math.round(data.reply.length / 4);
          if (payload.text) estimatedTokens += Math.round(payload.text.length / 4);
          if (payload.history) estimatedTokens += Math.round(JSON.stringify(payload.history).length / 4);
        } catch (_) {}

        recordKeyUsage(singleKey, true, elapsed, estimatedTokens);
        return response;
      } else {
        recordKeyUsage(singleKey, false, elapsed);
        return response;
      }
    } catch (err: any) {
      const elapsed = Date.now() - startTime;
      recordKeyUsage(singleKey, false, elapsed);
      throw err;
    }
  };

  const _analyzeCurrentToken = async (keyToAnalyze?: string) => {
    const targetKey = keyToAnalyze !== undefined ? keyToAnalyze : geminiKey;
    if (!targetKey || targetKey.trim() === "") {
      setTokenAnalysisError("No API key entered to analyze.");
      setTokenAnalysis(null);
      return;
    }
    setTokenAnalysisLoading(true);
    setTokenAnalysisError("");
    setActiveRequests((prev) => prev + 1);
    const startTime = Date.now();
    try {
      const response = await fetch("/api/analyze-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_api_key: targetKey }),
      });
      const elapsed = Date.now() - startTime;
      const data = await response.json();
      const isSuccess = !!data.success && data.analysis?.diagnostics?.status === "OK";
      setApiTelemetry((prev: any) => ({
        total: prev.total + 1,
        success: prev.success + (isSuccess ? 1 : 0),
        failed: prev.failed + (isSuccess ? 0 : 1),
        lastLatency: elapsed,
      }));
      if (data.success && data.analysis) {
        setTokenAnalysis(data.analysis);
      } else {
        setTokenAnalysisError(data.error || "Failed to analyze token.");
      }
    } catch (err: any) {
      const elapsed = Date.now() - startTime;
      setApiTelemetry((prev: any) => ({
        total: prev.total + 1,
        success: prev.success,
        failed: prev.failed + 1,
        lastLatency: elapsed,
      }));
      setTokenAnalysisError(err.message || "Network exception during analysis.");
    } finally {
      setTokenAnalysisLoading(false);
      setActiveRequests((prev) => Math.max(0, prev - 1));
    }
  };

;

;

  // Attachment states
  const [attachedFile, setAttachedFile] = useState<string | null>(null);
  const [, setAttachedFileName] = useState("");
  const [attachedFileType, setAttachedFileType] = useState("");
  const [attachmentItems, setAttachmentItems] = useState<{ id: string; url: string; name: string; type: string; isDriveSync?: boolean; driveLink?: string }[]>([]);
  const [driveUploadProgress, setDriveUploadProgress] = useState<Record<string, number>>({});
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);

  // Keep references synced
  useEffect(() => { currentScreenRef.current = currentScreen; }, [currentScreen]);
  useEffect(() => { isCameraActiveRef.current = isCameraActive; }, [isCameraActive]);
  useEffect(() => { isScreenSharingRef.current = isScreenSharing; }, [isScreenSharing]);

  // --- Hardware Back Button & Browser History Sync ---
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      // First, check if any modals/overlays are open. If so, close them instead of navigating screens.
      if (
        isHistoryDrawerOpen || 
        isAttachmentSheetOpen || 
        isThinkingMenuOpen ||
        isLogoutModalOpen || 
        renameDialogId || 
        isCanvasWorkspaceOpen || 
        historyMenuOpenId || 
        isStyleToneDropdownOpen || 
        isAddCharModalOpen || 
        isGeneralLangExpanded ||
        isChatSearchOpen
      ) {
        setIsHistoryDrawerOpen(false);
        setIsAttachmentSheetOpen(false);
        setIsThinkingMenuOpen(false);
        setIsLogoutModalOpen(false);
        setRenameDialogId(null);
        setIsCanvasWorkspaceOpen(false);
        setHistoryMenuOpenId(null);
        setIsStyleToneDropdownOpen(false);
        setIsAddCharModalOpen(false);
        setIsGeneralLangExpanded(false);
        setIsChatSearchOpen(false);
        
        // We push state back to history to stay on the current screen without these modals
        const restoredState = { screen: currentScreen, subpage: menuSubpage };
        window.history.pushState(restoredState, "", "");
        return;
      }
      
      // If no modals are open, handle screen/subpage navigation
      if (event.state) {
        if (event.state.screen && event.state.screen !== currentScreen) {
          setCurrentScreen(event.state.screen);
        }
        if (event.state.subpage && event.state.subpage !== menuSubpage) {
          setMenuSubpage(event.state.subpage);
        }
      } else {
        setCurrentScreen("homepage");
        setMenuSubpage("index");
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [
    currentScreen, menuSubpage,
    isHistoryDrawerOpen, isAttachmentSheetOpen, isThinkingMenuOpen, isLogoutModalOpen, 
    historyMenuOpenId, isStyleToneDropdownOpen,
    isAddCharModalOpen, isGeneralLangExpanded, isChatSearchOpen
  ]);

  useEffect(() => {
    const currentState = window.history.state;
    const newState = { screen: currentScreen, subpage: menuSubpage };
    if (!currentState) {
      window.history.replaceState(newState, "", "");
    } else if (currentState.screen !== currentScreen || currentState.subpage !== menuSubpage) {
      window.history.pushState(newState, "", "");
    }
  }, [currentScreen, menuSubpage]);

  // Synchronize enter/exit live screen voice behavior
  useEffect(() => {
    if (currentScreen === "live") {
      /* setWakeWordListening */;
      stopVoiceSpeech();

      // Initialize clean, message-free vocal session with no automatic greeting
      setVoiceMessages([]);
      setFaceStatus("idle");
      setFaceEmotion("normal");

      // Attempt to unlock AudioContext
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          if (!persistentAudioContextRef.current) {
            persistentAudioContextRef.current = new AudioCtx();
          }
          if (persistentAudioContextRef.current.state === "suspended") {
            persistentAudioContextRef.current.resume().catch(() => {});
          }
        }
      } catch (_) {}

      // Start the WebSocket live voice session if not already active
      if (!isLiveVoiceActive) {
        startLiveVoiceSession();
      }
    } else if (currentScreen !== "homepage") {
      stopLiveVoiceSession();
    }
  }, [currentScreen]);
  
  
  useEffect(() => { 
    geminiKeyRef.current = geminiKey; 

    aiPlanModeRef.current = aiPlanMode;
    modelPreferencesRef.current = modelPreferences;

    const backupKey = (gmail || "").trim() || username;
    if (backupKey) {
      syncUserProfileToCloud(backupKey, { 
        modelPreferencesStr: JSON.stringify(modelPreferences),
        aiPlanMode
      }).catch(() => {});
    }
    if (geminiKey.trim()) {
      setApiQuotaExceeded(false);
    }
  }, [geminiKey, aiPlanMode, modelPreferences]);
  useEffect(() => { isVoiceActiveRef.current = isVoiceActive; }, [isVoiceActive]);

  // Dynamic Speech Recognition Auto-Orchestrator
  useEffect(() => {
    // Handled by Gemini Live WebSocket session when in live screen
    return;
  }, [ faceStatus, currentScreen]);
  useEffect(() => { usernameRef.current = username; }, [username]);
    useEffect(() => { jarvisToneRef.current = jarvisTone; }, [jarvisTone]);
  useEffect(() => { jarvisMemoriesRef.current = jarvisMemories; }, [jarvisMemories]);
  useEffect(() => { jarvisBehaviorRulesRef.current = jarvisBehaviorRules; }, [jarvisBehaviorRules]);
  useEffect(() => { isReferenceMemoriesRef.current = isReferenceMemories; }, [isReferenceMemories]);
  useEffect(() => {
    isFastAnswersRef.current = isFastAnswers;
    try {

    } catch (_) {}
  }, [isFastAnswers]);
  useEffect(() => {
    try {

    } catch (_) {}
  }, [customCharacteristics]);
  
  // Unified System Effect: Watches language states, syncs refs & local storage, and enforces language mandate propagation to outgoings
  useEffect(() => {
    textLanguageRef.current = textLanguage;
    voiceLanguageRef.current = voiceLanguage;



    // Speedily apply language update to the active Web Speech Recognition instances on-the-fly!
    const targetLang = voiceLanguage === "Bengali" || voiceLanguage === "Benglish" ? "bn-IN" : voiceLanguage === "Hindi" ? "hi-IN" : voiceLanguage === "Mix" ? (navigator.language || "en-US") : "en-US";
    if (recognitionRef.current) {
      recognitionRef.current.lang = targetLang;
      console.log(`[JARVIS SPEECH ENHANCEMENT] Updated main speech engine encoding target to: ${targetLang}`);
    }
    if (wakeWordRecognitionRef.current) {
      wakeWordRecognitionRef.current.lang = targetLang;
    }

    console.log(`[JARVIS Unified Language Channel] Sync active. Current Text: ${textLanguage}, Voice: ${voiceLanguage}`);
  }, [textLanguage, voiceLanguage]);

  // Sync state helpers
  useEffect(() => {
















  }, [username,  jarvisTone, geminiKey, selectedVoiceName, setSelectedVoiceName, googleVoiceName, voiceEngine, voiceRate, voicePitch, isLoggedIn, avatarInitials, avatarImage, gmail, dateOfBirth, backupEnabled, textLanguage, voiceLanguage]);

  const handleChatScroll = useCallback(() => {
    if (chatContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 150;
      setShowScrollBottomArrow(!isNearBottom);
    }
  }, []);

  useEffect(() => {

    
    if (messages.length > 0 && !(messages.length === 1 && messages[0].id === "welcome-1")) {
      const currentActiveId = activeSessionIdRef.current || activeSessionId;
      if (currentActiveId) {
        updateAndSyncChatHistory(prev => {
          const filtered = (prev || []).filter(item => item.id !== currentActiveId);
          const currentItem = (prev || []).find(item => item.id === currentActiveId);
          const newText = currentItem ? currentItem.text : "New Dialogue";
          const updatedItem = {
            id: currentActiveId,
            text: newText,
            messages: messages
          };
          return [updatedItem, ...filtered];
        });

        const currentItem = chatHistoryItems.find(item => item.id === currentActiveId);
        if (!currentItem || isPlaceholderTitle(currentItem.text)) {
          const firstUserMsg = messages.find(m => m.sender === "user")?.text || "";
          const firstAssistantMsg = messages.find(m => m.sender === "jarvis" && m.text && !m.generationStatus)?.text || "";
          if (firstUserMsg.trim()) {
            generateAiTitleForSession(currentActiveId, firstUserMsg, firstAssistantMsg);
          }
        }
      } else {
        const hasUserMsg = messages.some(m => m.sender === "user");
        if (hasUserMsg) {
          const newId = `s-${Date.now()}`;
          activeSessionIdRef.current = newId;
          setActiveSessionId(newId);
          const firstUserMsg = messages.find(m => m.sender === "user")?.text || "";
          const firstAssistantMsg = messages.find(m => m.sender === "jarvis" && m.text && !m.generationStatus)?.text || "";
          updateAndSyncChatHistory(prev => {
            const filtered = (prev || []).filter(item => item.id !== newId);
            return [{ id: newId, text: "New Dialogue", messages: messages }, ...(filtered || [])];
          });
          if (firstUserMsg.trim()) {
            generateAiTitleForSession(newId, firstUserMsg, firstAssistantMsg);
          }
        }
      }
    }

    // Re-evaluate bottom button visibility whenever active messages switch
    setShowScrollBottomArrow(false);
  }, [messages, activeSessionId]);

  useChatScroll(chatContainerRef, messages, currentScreen, activeSessionId, faceStatus);

  // Sync voiceMessages subcollection
  
  useEffect(() => {
    const activeEmail = (gmail || "").trim() || username;
    if (activeEmail && voiceMessages !== prevVoiceMessagesRef.current) {
       const prev = prevVoiceMessagesRef.current || [];
       const next = voiceMessages || [];
       next.forEach(item => {
          const p = prev.find((x: any) => x.id === item.id);
          if (!p || JSON.stringify(p) !== JSON.stringify(item)) {
             syncVoiceMessageToCloud(activeEmail, item).catch(() => {});
          }
       });
       prev.forEach(item => {
          if (!next.find((x: any) => x.id === item.id)) {
             deleteVoiceMessageFromCloud(activeEmail, item.id).catch(() => {});
          }
       });
       prevVoiceMessagesRef.current = voiceMessages;
    }
  }, [voiceMessages, username, gmail]);

  // Sync jarvisMemories subcollection
  const prevJarvisMemoriesRef2 = useRef(jarvisMemories);
  useEffect(() => {
    const activeEmail = (gmail || "").trim() || username;
    if (activeEmail && jarvisMemories !== prevJarvisMemoriesRef2.current) {
       const prev = prevJarvisMemoriesRef2.current || [];
       const next = jarvisMemories || [];
       next.forEach(item => {
          const p = prev.find((x: any) => x.id === item.id);
          if (!p || JSON.stringify(p) !== JSON.stringify(item)) {
             syncJarvisMemoryToCloud(activeEmail, item).catch(() => {});
          }
       });
       prev.forEach(item => {
          if (!next.find((x: any) => x.id === item.id)) {
             deleteJarvisMemoryFromCloud(activeEmail, item.id).catch(() => {});
          }
       });
       prevJarvisMemoriesRef2.current = jarvisMemories;
    }
  }, [jarvisMemories, username, gmail]);

  // Sync jarvisBehaviorRules subcollection
  const prevJarvisBehaviorRulesRef2 = useRef(jarvisBehaviorRules);
  useEffect(() => {
    const activeEmail = (gmail || "").trim() || username;
    if (activeEmail && jarvisBehaviorRules !== prevJarvisBehaviorRulesRef2.current) {
       const prev = prevJarvisBehaviorRulesRef2.current || [];
       const next = jarvisBehaviorRules || [];
       next.forEach(item => {
          const p = prev.find((x: any) => x.id === item.id);
          if (!p || JSON.stringify(p) !== JSON.stringify(item)) {
             syncJarvisBehaviorRuleToCloud(activeEmail, item).catch(() => {});
          }
       });
       prev.forEach(item => {
          if (!next.find((x: any) => x.id === item.id)) {
             deleteJarvisBehaviorRuleFromCloud(activeEmail, item.id).catch(() => {});
          }
       });
       prevJarvisBehaviorRulesRef2.current = jarvisBehaviorRules;
    }
  }, [jarvisBehaviorRules, username, gmail]);

  // Bind hardware camera stream or screen share stream to HTML video preview element
  useEffect(() => {
    if (isCameraActive && videoRef.current && cameraStreamRef.current) {
      videoRef.current.srcObject = cameraStreamRef.current;
      videoRef.current.play().catch(() => {});
    } else if (isScreenSharing && videoRef.current && screenStreamRef.current) {
      videoRef.current.srcObject = screenStreamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [isCameraActive, isScreenSharing, cameraFacingMode]);

  // Continuous real-time frame streaming to Gemini Live Multimodal session
  useEffect(() => {
    if (liveVideoTimerRef.current) {
      clearInterval(liveVideoTimerRef.current);
      liveVideoTimerRef.current = null;
    }

    if (currentScreen === "live" && isLiveVoiceActive && (isCameraActive || isScreenSharing)) {
      liveVideoTimerRef.current = setInterval(() => {
        const ws = liveVoiceWsRef.current;
        if (videoRef.current && ws && ws.readyState === WebSocket.OPEN) {
          try {
            const vid = videoRef.current;
            if (vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
              const canvas = document.createElement("canvas");
              const targetWidth = 640;
              const targetHeight = Math.floor(640 * (vid.videoHeight / vid.videoWidth)) || 480;
              canvas.width = targetWidth;
              canvas.height = targetHeight;
              const ctx = canvas.getContext("2d");
              if (ctx) {
                ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
                const dataUrl = canvas.toDataURL("image/jpeg", 0.6);
                const base64Data = dataUrl.split(",")[1];
                if (base64Data) {
                  ws.send(JSON.stringify({ type: "live_video_input", video: base64Data }));
                }
              }
            }
          } catch (e) {
            console.warn("Live video frame capture stream error:", e);
          }
        }
      }, 1000);
    }

    return () => {
      if (liveVideoTimerRef.current) {
        clearInterval(liveVideoTimerRef.current);
        liveVideoTimerRef.current = null;
      }
    };
  }, [currentScreen, isLiveVoiceActive, isCameraActive, isScreenSharing]);



  // Real-time Cloud Backup core triggers using entered Google Identity Gmail (Debounced)
  useFirebaseAutoSync({
    gmail, username, googleUser, backupEnabled, hasFetchedFromCloud,
    dateOfBirth, avatarInitials, avatarImage, jarvisTone, selectedVoiceName, setSelectedVoiceName,
    googleVoiceName, voiceRate, voicePitch, textLanguage, voiceLanguage,
    connectedApps, geminiKey, totalRequests, successRequests, totalTokens,
    averageResponseTime, latencyHistory, appTheme, jarvisVolumePreset,
    voiceEngine, baseStyleTone, isFastAnswers, customInstructions,
    isReferenceMemories, isReferenceHistory, nicknameMemory, occupationMemory,
    moreAboutUser, profileHandle, buttonAccentColor, messages, jarvisMemories,
    chatHistoryItems, jarvisBehaviorRules
  });

  // Voice Speech Recognition Setup
;

  useEffect(() => {
    initializeSpeechRecognition();
  }, []);

;

;

;

;

;

;

;

;

;

;

  const executeVisionScan = async () => {
    if (!videoRef.current || isVisionAnalyzing) return;

    setIsVisionAnalyzing(true);
    setFaceStatus("thinking");
    stopVoiceSpeech();

    try {
      const canvas = document.createElement("canvas");
      canvas.width = videoRef.current.videoWidth || 640;
      canvas.height = videoRef.current.videoHeight || 480;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not construct 2D canvas context.");
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const base64Image = canvas.toDataURL("image/jpeg", 0.8);

      const isScreenActive = isScreenSharing;
      const userMsg: Message = {
        id: Date.now().toString() + "-" + Math.random().toString(36).substring(2, 9),
        sender: "user",
        text: isScreenActive ? "🖥️ [Shared Desktop Screen Scan]" : "📸 [Active Surroundings Scan]",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setVoiceMessages((prev) => [...prev, userMsg]);

      const textPrompt = isScreenActive
        ? "I am showing you my desktop/screen share feed. Perform an active vision analysis of this shared window frame. Read, analyze, or explain the content / code / visuals visible in this screen frame, and offer standard professional insights. Give a prompt, friendly, conversational feedback describing what you see. Avoid lists, markdown, write 2 concise sentences."
        : "I am showing you my surroundings camera feed. Perform an active vision analysis of this viewport slide. Look closely at my face and expression—if I look crying, angry, disturbed, sleepy, or happy, you MUST notice and react. Include an emotion tag like [EMOTION:type] at the end of your response to reflect what you see. Give a prompt, friendly, conversational feedback describing what you see and how I seem to be feeling. Avoid lists, markdown, write 2 concise sentences.";

      const response = await fetchWithApiKeyPool("/api/voice-core", {
        text: textPrompt,
        voiceName: googleVoiceNameRef.current,
        image: base64Image,
        voiceLanguage: voiceLanguageRef.current,
        baseStyleTone: baseStyleTone,
        customInstructions: customInstructions,
        nicknameMemory: nicknameMemory,
        occupationMemory: occupationMemory,
        moreAboutUser: moreAboutUser,
        jarvisTone: jarvisToneRef.current || jarvisTone,
        uid: auth?.currentUser?.uid,
        systemPrompt: getJarvisSystemPrompt(`You are JARVIS, an extremely polished glassmorphic AI Assistant custom built. You are NOT made by Google. If the user explicitly asks who created you, say you were created by Mohit Khan. You are operating in Voice Mode. Currently scanning surroundings, user's shared screen, or user's mood. Assistant style: ${jarvisToneRef.current}. Analyze visual cues or screen content carefully. Be supportive. 
        
        ${getLanguageMandatePrompt(voiceLanguageRef.current as any, true)}${isReferenceMemoriesRef.current && jarvisMemoriesRef.current.length > 0 ? `\n\n[PERSISTENT CORE MEMORIES (These are details user told you to "memorize" or "remember". Use them to recognize the user, recall details they told you to remember, and reply with relevant context):]\n${jarvisMemoriesRef.current.map(m => `- ${m.text}`).join("\n")}` : ""}`, true)
      });

      const data = await response.json();
      if (data.status === "success") {
        const processedReply = processAndStripBehaviorUpdates(data.reply);
        const jarvisMsg: Message = {
          id: Date.now().toString() + "-" + Math.random().toString(36).substring(2, 9),
          sender: "jarvis",
          text: processedReply,
          modelUsed: "gemini-2.5-flash [Vision]",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          savedMemoryText: lastExtractedMemoryRef.current || undefined,
        };
        setVoiceMessages((prev) => [...prev, jarvisMsg]);
        const detected = detectEmotionFromText(processedReply);
        setFaceEmotion(detected);

        const replyLen = processedReply.trim().length;
        if (replyLen >= 100 && replyLen <= 450) {
          if (data.audio) {
            playRawPCM(data.audio);
          } else {
            speakJARVISResponse(processedReply);
          }
        } else {
          console.log(`[Jarvis Speech] Bypassing automatic voice play for vision scan reply of length ${replyLen} (outside 100-450 characters range).`);
        }
      } else {
        throw new Error(data.message || "Endpoint error");
      }
    } catch (err: any) {
      console.error("Vision Scan Error:", err);
      const isQuota = err.message?.toLowerCase().includes("quota") || err.message?.toLowerCase().includes("429") || err.message?.toLowerCase().includes("exhausted");
      
      const errMsg: Message = {
        id: Date.now().toString() + "-" + Math.random().toString(36).substring(2, 9),
        sender: "jarvis",
        text: isQuota 
          ? "I've hit a visual processing limit (Quota Exhausted). Please wait a moment before the next scan."
          : "I was unable to analyze your surroundings. Please check permissions or key settings.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setVoiceMessages((prev) => [...prev, errMsg]);
      setFaceStatus("idle");
    } finally {
      setIsVisionAnalyzing(false);
    }
  };

  // Speak voice synthesizer using ultra-natural custom OS voices and pacing controls
;

;


  // File uploading processor
  const processFile = async (file: File) => {
    const fileType = file.type || "";
    const isImage = typeof fileType === "string" && fileType.startsWith("image/");
    const fileName = file.name || "attachment";
    const finalType = isImage ? "image/jpeg" : fileType;
    const id = Date.now().toString() + "-" + Math.random().toString(36).substring(2, 7);

    const activeToken = workspaceToken || (typeof window !== "undefined" ? (sessionStorage.getItem("jarvis_drive_token") || localStorage.getItem("jarvis_drive_token")) : null);
    if (activeToken && !workspaceToken) {
      setWorkspaceToken(activeToken);
    }

    // 1. Read preview locally first so user gets instant visual thumbnail
    const reader = new FileReader();
    reader.onload = async () => {
      const originalResult = reader.result as string;

      const finishLocalProcessing = async (localPreviewUrl: string) => {
        const newItem = {
          id,
          url: localPreviewUrl,
          name: fileName,
          type: finalType,
          isDriveSync: false
        };

        setAttachmentItems((prev) => [...prev, newItem]);
        setAttachedFile(localPreviewUrl);
        setAttachedFileName(fileName);
        setAttachedFileType(finalType);

        // 2. If token is active, stream to Google Drive in real-time
        if (activeToken) {
          try {
            setDriveUploadProgress((prev) => ({ ...prev, [id]: 1 }));
            const { uploadFileToJarvisDrive } = await import("./services/googleDriveService");
            
            const driveResult = await uploadFileToJarvisDrive(
              activeToken,
              file,
              fileName,
              finalType,
              undefined,
              (progress) => setDriveUploadProgress(prev => ({ ...prev, [id]: progress }))
            );

            console.log("[Google Drive] File uploaded successfully:", driveResult);
            setAttachmentItems(prev => prev.map(item => item.id === id ? { 
              ...item, 
              isDriveSync: true, 
              driveLink: driveResult.webViewLink 
            } : item));

            setTimeout(() => {
              setDriveUploadProgress(prev => { const n = { ...prev }; delete n[id]; return n; });
            }, 1000);
          } catch (err: any) {
            console.error("[Google Drive] Upload failed:", err);
            setDriveUploadProgress(prev => { const n = { ...prev }; delete n[id]; return n; });
            if (err?.message?.includes("Authentication") || err?.message?.includes("401") || err?.message?.includes("403")) {
              console.warn("[Google Drive] Token expired or insufficient scope. Please reconnect your Google account.");
            }
          }
        }
      };

      if (isImage) {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          
          const MAX_WIDTH = 1024;
          const MAX_HEIGHT = 1024;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }

          canvas.width = width;
          canvas.height = height;

          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressedBase64 = canvas.toDataURL("image/jpeg", 0.75);
            finishLocalProcessing(compressedBase64);
          } else {
            finishLocalProcessing(originalResult);
          }
        };
        img.onerror = () => {
          finishLocalProcessing(originalResult);
        };
        img.src = originalResult;
      } else {
        finishLocalProcessing(originalResult);
      }
    };
    reader.readAsDataURL(file);
    setIsAttachmentSheetOpen(false);
    setIsThinkingMenuOpen(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
    e.target.value = "";
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const relatedTarget = e.relatedTarget as Node | null;
    if (!e.currentTarget.contains(relatedTarget)) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const removeAttachmentItem = (id: string) => {
    setAttachmentItems((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      if (updated.length > 0) {
        setAttachedFile(updated[updated.length - 1].url);
        setAttachedFileName(updated[updated.length - 1].name);
        setAttachedFileType(updated[updated.length - 1].type);
      } else {
        setAttachedFile(null);
        setAttachedFileName("");
        setAttachedFileType("");
      }
      return updated;
    });
  };

  const clearAttachment = () => {
    setAttachmentItems([]);
    setAttachedFile(null);
    setAttachedFileName("");
    setAttachedFileType("");
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === "string") {
        const img = new Image();
        img.onload = () => {
          // Initialize canvas to crop to a perfect square and compress (256x256)
          const canvas = document.createElement("canvas");
          const size = 256;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            // Find coordinates to crop to center square
            const minDim = Math.min(img.width, img.height);
            const sx = (img.width - minDim) / 2;
            const sy = (img.height - minDim) / 2;
            ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
            
            // Output optimized high quality but small file size JPEG
            const optimizedDataUrl = canvas.toDataURL("image/jpeg", 0.85);
            setAvatarImage(optimizedDataUrl);
          } else {
            setAvatarImage(event.target.result as string);
          }
        };
        img.src = event.target.result;
      }
    };
    reader.readAsDataURL(file);
  };

  // Local command execution interceptor (handles screen navigation, real URLs, and system standby)
  const executeLocalCommand = (inputTextRaw: string, isFromVoice = false): boolean => {
    const raw = inputTextRaw.trim().toLowerCase();
    if (!raw) return false;

    // Helper to log Jarvis reply for local system commands
    const logJarvisLocalReply = (textReply: string) => {
      const jarvisMsg: Message = {
        id: "local-cmd-" + Date.now() + "-" + Math.random().toString(36).substring(2, 7),
        sender: "jarvis",
        text: textReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      if (isFromVoice) {
        setVoiceMessages(prev => [...prev, jarvisMsg]);
        setFaceStatus("speaking");
        setFaceEmotion("happy");
        speakJARVISResponse(textReply, false, true);
      } else {
        setMessages(prev => [...prev, jarvisMsg]);
      }
    };

    // 1. Check if it's an open page URL request
    const webUrlPrefixMatch = raw.match(/^(?:open|visit|go\s+to|launch)\s+([a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}(?:\/[^\s]*)?)$/) || raw.match(/^(?:open|visit|go\s+to|launch)\s+website\s+(.*)$/) || raw.match(/^(?:open|visit|go\s+to|launch)\s+page\s+(.*)$/);
    if (webUrlPrefixMatch && webUrlPrefixMatch[1]) {
      const targetUrl = webUrlPrefixMatch[1].trim();
      const finalUrl = targetUrl.startsWith("http") ? targetUrl : `https://${targetUrl}`;
      logJarvisLocalReply(`🌐 [HTTP Connection Established]: Synchronized web address link for "${targetUrl}". Rendering subpage router.\n\n[OPEN_BROWSER: "${finalUrl}", "${targetUrl}"]`);
      return true;
    }

    // 2. System Standby / Lock / Sleep Mode (Close phone)
    if (raw.includes("close phone") || raw.includes("close the phone") || raw.includes("lock screen") || raw.includes("lock phone") || raw.includes("lock the phone") || raw.includes("sleep") || raw.includes("sleep mode") || raw.includes("system sleep") || raw.includes("standby mode") || raw.includes("standby") || raw.includes("shutdown") || raw.includes("shut down") || raw.includes("power off") || raw.includes("turn off screen") || raw.includes("close app") || raw.includes("exit app") || raw.includes("close application")) {
      logJarvisLocalReply("⚡ [Safety Protocol Engaged]: Powering down display clusters. JARVIS OS transitioning into offline Standby Sleep State. Click the power button to wake.");
      setTimeout(() => {
        setIsSystemAsleep(true);
      }, 1500);
      return true;
    }

    // 3. List Applications Command
    if (raw.includes("list apps") || raw.includes("list applications") || raw.includes("show apps") || raw.includes("show applications") || raw.includes("installed apps")) {
      setCurrentScreen("menu");
      navigateMenu("index");
      logJarvisLocalReply("📱 [JARVIS App Index]: Discovered 15+ interactive localized subsystems ready for execution. Redirecting to core application matrix folder.");
      return true;
    }

    // 4. Sub-App Opening Commands & Direct Single-Word triggers
    const triggerMatch = raw.match(/^(open|goto|go to|view|launch|start|show|check|খুলো|খোল|দেখাও|অন|চালু)\s+(.*)/);
    const hasOpenPrefix = triggerMatch || raw.includes("open ") || raw.includes("খুলো") || raw.includes("দেখাও");
    
    let target = "";
    if (triggerMatch) {
      target = triggerMatch[2].trim();
    } else if (raw.includes("open ")) {
      target = raw.replace("open ", "").trim();
    } else {
      target = raw;
    }

    const targetLower = target.toLowerCase();
    const isExplicitCommand = !!(hasOpenPrefix || (raw === targetLower && raw.split(/\s+/).length <= 2 && raw.length < 15));

    if (!isExplicitCommand) {
      return false;
    }

    if (
      targetLower.includes("canvas") ||
      targetLower.includes("workspace") ||
      targetLower.includes("ক্যানভাস")
    ) {
      setIsCanvasWorkspaceOpen(true);
      logJarvisLocalReply("Initializing Active Canvas Workspace Subsystem.");
      return true;
    } else if (
      targetLower.includes("menu") || 
      targetLower.includes("settings") || 
      targetLower.includes("subsystems") || 
      targetLower.includes("মেনু") ||
      targetLower.includes("সেটিংস")
    ) {
      setCurrentScreen("menu");
      logJarvisLocalReply("Navigating to JARVIS Subsystem Settings Hub.");
      return true;
    } else if (
      targetLower.includes("live") || 
      targetLower.includes("voice") || 
      targetLower.includes("avatar") ||
      targetLower.includes("লাইভ") ||
      targetLower.includes("ভয়েস")
    ) {
      setCurrentScreen("live");
      setIsVoiceActive(true);
      logJarvisLocalReply("ভয়েস কোর সক্রিয় করা হয়েছে, স্যার। আমি শুনতে পাচ্ছি।");
      return true;
    } else if (
      targetLower.includes("home") || 
      targetLower.includes("homepage") || 
      targetLower.includes("main console") ||
      targetLower.includes("হোম") ||
      targetLower.includes("ড্যাশবোর্ড")
    ) {
      setCurrentScreen("homepage");
      logJarvisLocalReply("ড্যাশবোর্ড স্ক্রিনে ফিরিয়ে নিয়ে যাওয়া হচ্ছে, স্যার।");
      return true;
    }

    return false;
  };

  // Touch-and-hold/long-press handlers for mobile
  const longPressTimerRef = useRef<any>(null);

  const handleTouchStart = (e: React.TouchEvent, msg: Message) => {
    const touch = e.touches[0];
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = setTimeout(() => {
      if (touch) {
        setActionMenuCoords({ x: touch.clientX, y: touch.clientY });
        setActiveActionMenuMessage(msg);
      }
    }, 600);
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }
  };

  const handleUserMessageContextMenu = (e: React.MouseEvent, msg: Message) => {
    e.preventDefault();
    setActionMenuCoords({ x: e.clientX, y: e.clientY });
    setActiveActionMenuMessage(msg);
  };

  // Esc key down listener to close modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxImageUrl(null);
        setLightboxZoom(1);
        setActiveActionMenuMessage(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  
  const {
    generateAiTitleForSession,
    handleRetryMessage,
    handleSendMessage,
    handleShareMessage,
    handleBranchNewChat,
    handleUseThinking,
    handleSearchTheWeb,
    _handleSendMessageInternal,
  } = useJarvisAI({
    messages, setMessages,
    inputText, setInputText,
    attachmentItems, setAttachmentItems,
    attachedFile, setAttachedFile,
    attachedFileType, setAttachedFileType,
    isEditingMessageId, setIsEditingMessageId,
    activeSessionId, setActiveSessionId,
    workingSessionIds, setWorkingSessionIds,
    isSendingRef, setIsSending,
    textareaRef,
    activeChatMode, setActiveChatMode,
    jarvisTone, textLanguage, isReferenceMemories, jarvisMemories,
    userLocation, auth, gmail, username, usernameRef,
    jarvisVolumePreset, voiceEngine, baseStyleTone, isFastAnswers, customInstructions, isReferenceHistory,
    setApiQuotaExceeded, updateAndSyncChatHistory,
    setFaceEmotion, setFaceStatus, fetchWithApiKeyPool, detectEmotionFromText, processAndStripBehaviorUpdates,
    getJarvisSystemPrompt, getLanguageMandatePrompt, lastExtractedMemoryRef, showToast,
    setActiveMsgMenuId, setMsgMenuPos, webSearchEnabled, setWebSearchEnabled, chatHistoryItems, isPlaceholderTitle,
    activeSessionIdRef,

    nicknameMemory, occupationMemory, moreAboutUser, jarvisToneRef, editRequestId, executeLocalCommand, clearAttachment, activeChatTag, setActiveChatTag, setJarvisMemories,
    expertThinkingLevel,
  });

  const {
    isLiveSearchEnabled,
    toggleLiveWebSearch,
    _stopAllSpeechRecognition,
    playAudioData,
    stopLiveVoiceAudioPlayback,
    startLiveVoiceSession,
    stopLiveVoiceSession,
    initializeSpeechRecognition,
    playSatisfactionBeep,
    _toggleVoiceListening,
    handleStartChatMicRecording,
    handlePauseChatMicRecording,
    stopVoiceSpeech,
    playVoicePreview,
    playRawPCM,
    playRawPCMAsPCM,
    handleVoiceMessage,
    speakJARVISResponse,
    
    
    
    previewVoiceId,
    setPreviewVoiceId,
    voiceTranscript,
    
    liveCaption,
    persistentAudioContextRef,
    googleVoiceNameRef,
    voiceLanguageRef,
    isVoiceActiveRef,
    wakeWordRecognitionRef,
    prevVoiceMessagesRef,
    liveVoiceWsRef,
    liveMicStreamRef,
    speechSilenceTimerRef,
    _triggerLiveDynamicGreeting,
    startTranscribeRecord,
    stopTranscribeRecord,
    cancelTranscribeRecord,
  } = useVoiceEngine({
    messages, setMessages, inputText, setInputText, setIsMuted, cameraStreamRef, screenStreamRef, setIsCameraActive, setIsScreenSharing,
    activeSessionId, geminiKey, setApiQuotaExceeded,
    showToast, setFaceEmotion, setFaceStatus, handleSendMessage, _handleSendMessageInternal,
    updateAndSyncChatHistory, fetchWithApiKeyPool, voiceEngine, googleVoiceName, selectedVoiceName, setSelectedVoiceName,
    voiceRate, voicePitch, jarvisVolumePreset, voiceLanguage, textLanguage, isMuted,
    isVoiceActive, setIsVoiceActive, voiceMessages, setVoiceMessages,   isLiveVoiceActive, setIsLiveVoiceActive, isChatMicRecording, isTranscribeRecording, setIsTranscribeRecording, transcribeStatus, setTranscribeStatus, transcribeAudioLevels, setTranscribeAudioLevels,
    setIsChatMicRecording, showLiveCaption, activeChatMode,
    baseStyleTone, customInstructions, nicknameMemory, occupationMemory, moreAboutUser, jarvisToneRef,
    jarvisTone, auth, gmail, usernameRef, username, getJarvisSystemPrompt, getLanguageMandatePrompt,
    isReferenceMemoriesRef, jarvisMemoriesRef, processAndStripBehaviorUpdates, lastExtractedMemoryRef,
    detectEmotionFromText, executeLocalCommand
  });

;

  // Quick prompt presets clicked
  const _handleQuickPrompt = (type: "news" | "code" | "todo") => {
    if (type === "news") {
      setInputText("Fetch the latest active news updates on physics and computing.");
    } else if (type === "code") {
      setInputText("Can you explain how to implement a sliding window algorithm in TypeScript?");
    } else if (type === "todo") {
      setInputText("Create a priority project timeline with task milestones.");
    }
  };

  // Real display screen local stream toggle
  const toggleScreenSharing = async () => {
    if (isScreenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach(track => track.stop());
        screenStreamRef.current = null;
      }
      setIsScreenSharing(false);
      setIsVisionAnalyzing(false);
      setFaceStatus("idle");
    } else {
      setFaceStatus("listening");
      try {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== "function") {
          setFaceStatus("idle");
          const msg =
            textLanguage === "Bengali" || textLanguage === "Benglish"
              ? "স্ক্রিন শেয়ারিং বর্তমানে শুধুমাত্র ডেস্কটপ বা ল্যাপটপে প্রযোজ্য। মোবাইলের জন্য শীঘ্রই আসছে!"
              : textLanguage === "Hindi"
              ? "स्क्रीन शेयरिंग वर्तमान में केवल डेस्कटॉप या लैपटॉप पर उपलब्ध है। मोबाइल के लिए जल्द आ रहा है!"
              : "Screen sharing is currently available on Desktop & Laptop only. Mobile support is coming soon!";
          showToast(msg);
          return;
        }

        if (isCameraActive) {
          if (cameraStreamRef.current) {
            cameraStreamRef.current.getTracks().forEach(track => track.stop());
            cameraStreamRef.current = null;
          }
          setIsCameraActive(false);
        }

        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 15 } }
        });
        screenStreamRef.current = stream;
        setIsScreenSharing(true);
        setFaceStatus("idle");

        stream.getVideoTracks()[0].onended = () => {
          setIsScreenSharing(false);
          setIsVisionAnalyzing(false);
          screenStreamRef.current = null;
        };
      } catch (err: any) {
        console.error("Screen sharing access denied or failed:", err);
        setFaceStatus("idle");
        if (err && err.name !== "NotAllowedError") {
          showToast("Could not start screen sharing: " + (err.message || "access denied"));
        }
      }
    }
  };

  // Real hardware camera local stream toggle
  const toggleVisionActive = async () => {
    if (isCameraActive) {
      // Release camera streams
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach(track => track.stop());
        cameraStreamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setIsCameraActive(false);
      setIsVisionAnalyzing(false);
      setFaceStatus("idle");
    } else {
      setFaceStatus("listening");
      try {
        if (isScreenSharing) {
          if (screenStreamRef.current) {
            screenStreamRef.current.getTracks().forEach(track => track.stop());
            screenStreamRef.current = null;
          }
          setIsScreenSharing(false);
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: cameraFacingMode, width: { ideal: 1920 }, height: { ideal: 1080 } }
        });
        cameraStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        setIsCameraActive(true);
        setFaceStatus("idle");
      } catch (err: any) {
        console.error("Camera access denied or failed, using simulated toggle:", err);
        // Seamless fallback simulation if browser environment has no active video devices
        setIsCameraActive(true);
        setFaceStatus("idle");
      }
    }
  };

  // Real hardware camera switch / flip between front and rear cameras
  const switchCameraFacingMode = async () => {
    const nextMode = cameraFacingMode === "user" ? "environment" : "user";
    setCameraFacingMode(nextMode);

    if (isCameraActive) {
      // Release existing camera streams
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach(track => track.stop());
        cameraStreamRef.current = null;
      }
      
      setFaceStatus("thinking");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: nextMode, width: { ideal: 1920 }, height: { ideal: 1080 } }
        });
        cameraStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setFaceStatus("idle");
      } catch (err: any) {
        console.warn("Failed to switch camera facingMode:", err);
        // Fallback to any camera if specific facing mode fails
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1920 }, height: { ideal: 1080 } }
          });
          cameraStreamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        } catch (e) {
          console.error("Failed to fallback camera:", e);
        }
        setFaceStatus("idle");
      }
    }
  };


  
    // Pre-fill local storage settings if present before cloud fetch completes
    const restoreUserSettingsFromCloud = async (isInitialLaunchLoad = false) => {
      const uid = auth?.currentUser?.uid || 'guest';
      try {
        const safeGet = (key: string) => {
          try { return localStorage.getItem(key); } catch (_) { return null; }
        };
        const localUsername = safeGet(`jarvis_username_${uid}`) || safeGet("jarvis_username");
        if (localUsername && !username) setUsername(localUsername);
        
        const localProfileHandle = safeGet(`jarvis_profile_handle_${uid}`) || safeGet("jarvis_profile_handle");
        if (localProfileHandle && !profileHandle) setProfileHandle(localProfileHandle);

        const localNick = safeGet(`jarvis_nickname_memory_${uid}`) || safeGet("jarvis_nickname_memory");
        if (localNick && !nicknameMemory) setNicknameMemory(localNick);

        const localOcc = safeGet(`jarvis_occupation_memory_${uid}`) || safeGet("jarvis_occupation_memory");
        if (localOcc && !occupationMemory) setOccupationMemory(localOcc);

        const localAbout = safeGet(`jarvis_more_about_user_${uid}`) || safeGet("jarvis_more_about_user");
        if (localAbout && !moreAboutUser) setMoreAboutUser(localAbout);

        const localCustom = safeGet(`jarvis_custom_instructions_${uid}`) || safeGet("jarvis_custom_instructions");
        if (localCustom && !customInstructions) setCustomInstructions(localCustom);

        const localTone = safeGet(`jarvis_base_style_tone_${uid}`) || safeGet("jarvis_base_style_tone");
        if (localTone && (!baseStyleTone || baseStyleTone === "Friendly")) setBaseStyleTone(localTone as any);
      } catch (_) {}

    try {
      console.log(`[JARVIS Auto Sync] Triggering cloud settings check for User: ${auth?.currentUser?.uid || 'guest'}`);
      const cloudProfile = await fetchUserProfileFromCloud();
      if (cloudProfile) {
        if (cloudProfile.dailyRequestCount !== undefined) {
          setDailyRequestCount(Number(cloudProfile.dailyRequestCount));

        }
        if (cloudProfile.dailyRequestLimit !== undefined) {
          setDailyRequestLimit(Number(cloudProfile.dailyRequestLimit));

        }
        if (cloudProfile.lastRequestResetDate !== undefined) {
          setLastRequestResetDate(cloudProfile.lastRequestResetDate);

        }

        const finalDisplayName = cloudProfile.profile?.name || auth.currentUser?.displayName || auth.currentUser?.email || "Guest User";
        setUsername(finalDisplayName);
        setTempProfileName(finalDisplayName);


                if (cloudProfile.jarvisTone) setJarvisTone(cloudProfile.jarvisTone);
        if (cloudProfile.selectedVoiceName) setSelectedVoiceName(cloudProfile.selectedVoiceName);
        if (cloudProfile.googleVoiceName) setGoogleVoiceName(cloudProfile.googleVoiceName);
        if (cloudProfile.voiceRate) setVoiceRate(Number(cloudProfile.voiceRate));
        if (cloudProfile.voicePitch) setVoicePitch(Number(cloudProfile.voicePitch));
        if (cloudProfile.textLanguage) setTextLanguage(cloudProfile.textLanguage);
        if (cloudProfile.voiceLanguage) setVoiceLanguage(cloudProfile.voiceLanguage);
        if (cloudProfile.dateOfBirth) setDateOfBirth(cloudProfile.dateOfBirth);
        if (cloudProfile.avatarInitials) setAvatarInitials(cloudProfile.avatarInitials);
        if (cloudProfile.avatarImage) setAvatarImage(cloudProfile.avatarImage);
        setBackupEnabled(true);

        if (cloudProfile.geminiKey && typeof cloudProfile.geminiKey === "string" && cloudProfile.geminiKey.trim().length > 0) {
          const restoredKey = cloudProfile.geminiKey.trim();
          setGeminiKey(restoredKey);
          geminiKeyRef.current = restoredKey;
          try { localStorage.setItem("jarvis_gemini_key", restoredKey); } catch (_) {}
          console.log("[JARVIS Cloud] Successfully restored Gemini API Key from Google Cloud Firestore.");
        } else if (cloudProfile.geminiKeyPoolStr) {
          try {
            const parsed = JSON.parse(cloudProfile.geminiKeyPoolStr);
            if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === "string" && parsed[0].trim()) {
              const restoredKey = parsed[0].trim();
              setGeminiKey(restoredKey);
              geminiKeyRef.current = restoredKey;
              try { localStorage.setItem("jarvis_gemini_key", restoredKey); } catch (_) {}
            }
          } catch (_) {}
        }

        if (cloudProfile.totalRequests !== undefined) setTotalRequests(Number(cloudProfile.totalRequests));
        if (cloudProfile.successRequests !== undefined) setSuccessRequests(Number(cloudProfile.successRequests));
        if (cloudProfile.totalTokens !== undefined) setTotalTokens(Number(cloudProfile.totalTokens));
        if (cloudProfile.averageResponseTime !== undefined) setAverageResponseTime(Number(cloudProfile.averageResponseTime));
        if (cloudProfile.latencyHistoryStr) {
          try {
            const parsed = JSON.parse(cloudProfile.latencyHistoryStr);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setLatencyHistory(parsed.map(Number));
            }
          } catch (_) {}
        }

        if (cloudProfile.aiPlanMode === "Free" || cloudProfile.aiPlanMode === "Paid") {
          setAiPlanMode(cloudProfile.aiPlanMode);
        }
        if (cloudProfile.appTheme) {
          setAppTheme(cloudProfile.appTheme as any);

        }
        if (cloudProfile.jarvisVolumePreset) {
          setJarvisVolumePreset(cloudProfile.jarvisVolumePreset as any);

        }
        if (cloudProfile.voiceEngine) {
          setVoiceEngine(cloudProfile.voiceEngine as any);

        }
        if (cloudProfile.baseStyleTone) {
          setBaseStyleTone(cloudProfile.baseStyleTone as any);
          try {
            localStorage.setItem(`jarvis_base_style_tone_${uid}`, cloudProfile.baseStyleTone);
            localStorage.setItem("jarvis_base_style_tone", cloudProfile.baseStyleTone);
          } catch (_) {}
        }
        if (cloudProfile.isFastAnswers !== undefined) {
          setIsFastAnswers(Boolean(cloudProfile.isFastAnswers));
          try {
            localStorage.setItem(`jarvis_fast_answers_${uid}`, String(cloudProfile.isFastAnswers));
            localStorage.setItem("jarvis_fast_answers", String(cloudProfile.isFastAnswers));
          } catch (_) {}
        }
        if (cloudProfile.customInstructions !== undefined) {
          setCustomInstructions(cloudProfile.customInstructions);
          try {
            localStorage.setItem(`jarvis_custom_instructions_${uid}`, cloudProfile.customInstructions);
            localStorage.setItem("jarvis_custom_instructions", cloudProfile.customInstructions);
          } catch (_) {}
        }
        if (cloudProfile.isReferenceMemories !== undefined) {
          setIsReferenceMemories(Boolean(cloudProfile.isReferenceMemories));
          try {
            localStorage.setItem(`jarvis_ref_memories_${uid}`, String(cloudProfile.isReferenceMemories));
            localStorage.setItem("jarvis_ref_memories", String(cloudProfile.isReferenceMemories));
          } catch (_) {}
        }
        if (cloudProfile.isReferenceHistory !== undefined) {
          setIsReferenceHistory(Boolean(cloudProfile.isReferenceHistory));
          try {
            localStorage.setItem(`jarvis_ref_history_${uid}`, String(cloudProfile.isReferenceHistory));
            localStorage.setItem("jarvis_ref_history", String(cloudProfile.isReferenceHistory));
          } catch (_) {}
        }
        if (cloudProfile.nicknameMemory !== undefined) {
          setNicknameMemory(cloudProfile.nicknameMemory);
          try {
            localStorage.setItem(`jarvis_nickname_memory_${uid}`, cloudProfile.nicknameMemory);
            localStorage.setItem("jarvis_nickname_memory", cloudProfile.nicknameMemory);
          } catch (_) {}
        }
        if (cloudProfile.occupationMemory !== undefined) {
          setOccupationMemory(cloudProfile.occupationMemory);
          try {
            localStorage.setItem(`jarvis_occupation_memory_${uid}`, cloudProfile.occupationMemory);
            localStorage.setItem("jarvis_occupation_memory", cloudProfile.occupationMemory);
          } catch (_) {}
        }
        if (cloudProfile.moreAboutUser !== undefined) {
          setMoreAboutUser(cloudProfile.moreAboutUser);
          try {
            localStorage.setItem(`jarvis_more_about_user_${uid}`, cloudProfile.moreAboutUser);
            localStorage.setItem("jarvis_more_about_user", cloudProfile.moreAboutUser);
          } catch (_) {}
        }
        
        
        if (cloudProfile.buttonAccentColorStr) {
          setButtonAccentColor(cloudProfile.buttonAccentColorStr);
        }
        
        if (cloudProfile.connectedAppsStr) {
          try {
            setConnectedApps(JSON.parse(cloudProfile.connectedAppsStr));
          } catch (_) {}
        }
        if (cloudProfile.modelPreferencesStr) {
          try {
            const parsed = JSON.parse(cloudProfile.modelPreferencesStr);
            setModelPreferences(parsed);

          } catch (_) {}
        }
        // --- Recover Subcollections ---
        const cloudVoiceMessages = await recoverAllVoiceMessagesFromCloud();
        if (cloudVoiceMessages.length > 0) {
           setVoiceMessages(cloudVoiceMessages);
        } else if (cloudProfile.voiceMessagesStr) {
           try { setVoiceMessages(JSON.parse(cloudProfile.voiceMessagesStr)); } catch (_) {}
        }

        const cloudMemories = await recoverAllJarvisMemoriesFromCloud();
        if (cloudMemories.length > 0) {
           setJarvisMemories(cloudMemories);
        } else if (cloudProfile.jarvisMemoriesStr && !cloudProfile.legacyDataMigrated) {
           try { setJarvisMemories(JSON.parse(cloudProfile.jarvisMemoriesStr)); } catch (_) {}
        }

        const cloudBehaviorRules = await recoverAllJarvisBehaviorRulesFromCloud();
        if (cloudBehaviorRules.length > 0) {
           setJarvisBehaviorRules(cloudBehaviorRules);
        } else if (cloudProfile.jarvisBehaviorRulesStr && !cloudProfile.legacyDataMigrated) {
           try { setJarvisBehaviorRules(JSON.parse(cloudProfile.jarvisBehaviorRulesStr)); } catch (_) {}
        }

                // 1. Recover Cloud Sessions (Proper Subcollection Sync)
        const cloudSessions = await recoverAllChatSessionsFromCloud();
        
        let allItems: any[] = [];
        
        // 2. Legacy Migration: check if there's any old data in stringified field
        if (cloudProfile.chatHistoryItemsStr && !cloudProfile.legacyDataMigrated) {
           try {
              const parsedItems = JSON.parse(cloudProfile.chatHistoryItemsStr);
              if (Array.isArray(parsedItems)) {
                 allItems = [...allItems, ...parsedItems];
              }
           } catch (_) {}
        }
        
        // 3. Local Storage Migration
        
        // Merge them all, preferring cloudSessions as the ultimate truth
        allItems = [...cloudSessions, ...allItems];
        
        if (allItems.length > 0) {
           const deduplicated = deduplicateChatSessions(allItems);
           setChatHistoryItems(deduplicated);
           
           // If we have sessions, check if we need to auto-load one
           if (isInitialLaunchLoad) {
             // ALWAYS load a fresh chat on app launch
             setActiveSessionId(null);
             setMessages(getInitialWelcomeMessage());
           } else {
             // Not an initial launch (e.g. background sync)
             const currActive = activeSessionIdRef.current;
             if (currActive) {
                const updatedSession = deduplicated.find((s: any) => s.id === currActive);
                if (updatedSession && Array.isArray(updatedSession.messages)) {
                   setMessages(updatedSession.messages);
                }
             } else {
                setActiveSessionId(null);
                setMessages(getInitialWelcomeMessage());
             }
           }
           
           // Background task: sync any legacy items to the new cloud format
           deduplicated.forEach(sess => {
              if (!cloudSessions.find((c: any) => c.id === sess.id)) {
                 syncChatSessionToCloud((gmail || "").trim() || username, sess).catch(() => {});
              }
           });
           
           if (cloudProfile.chatHistoryItemsStr || cloudProfile.jarvisMemoriesStr || cloudProfile.jarvisBehaviorRulesStr) {
             setTimeout(() => {
                deleteLegacyStringFieldsFromCloud().catch(console.warn);
             }, 3000);
           }
        } else {
           setChatHistoryItems([]);
           if (isInitialLaunchLoad) {
             setActiveSessionId(null);
             setMessages(getInitialWelcomeMessage());
           } else {
             // Ultimate legacy fallback
             const cloudMsgs = await recoverAllDialoguesFromCloud();
             if (cloudMsgs && cloudMsgs.length > 0) {
               setMessages(cloudMsgs);
               const defaultSessId = `s-${Date.now()}`;
               setActiveSessionId(defaultSessId);
               const newSess = { id: defaultSessId, text: cloudMsgs[0]?.text?.slice(0, 30) || "Synced Chat", messages: cloudMsgs };
               setChatHistoryItems([newSess]);
               syncChatSessionToCloud((gmail || "").trim() || username, newSess).catch(() => {});
             } else {
               setActiveSessionId(null);
               setMessages(getInitialWelcomeMessage());
             }
           }
        }
        console.log(`[JARVIS Auto Sync] Synced Gmail profile and chat history downloaded successfully.`);
      } else {
        // No cloud profile exists yet. Preserve existing local settings and profile
        console.log(`[JARVIS Auto Sync] No existing cloud profile document found. Preserving local configuration.`);
        
        if (!jarvisTone) setJarvisTone("Caring & Support");
        if (!baseStyleTone) setBaseStyleTone("Friendly");
        
        const freshProfileHandle = profileHandle || ("user_" + Date.now());
        setProfileHandle(freshProfileHandle);

        // Auto-initialize user document in Firestore users/{uid} collection if not present
        const activeName = username || auth?.currentUser?.displayName || auth?.currentUser?.email || "User";
        const activeEmail = gmail || auth?.currentUser?.email || "";
        syncUserProfileToCloud(activeEmail || activeName, {
          gmail: activeEmail,
          jarvisTone: jarvisTone || "Caring & Support",
          baseStyleTone: baseStyleTone || "Friendly",
          isFastAnswers,
          customInstructions,
          nicknameMemory,
          occupationMemory,
          moreAboutUser,
          isReferenceMemories,
          isReferenceHistory,
          profile: {
            name: activeName,
            email: activeEmail
          }
        }).catch((e) => console.warn("Auto-recreating Firestore users collection/doc:", e));
      }
    } catch (err) {
      console.warn("Auto-restore of cloud profile postponed:", err);
    } finally {
      hasFetchedFromCloud.current = true;
      setIsCloudDataLoaded(true);
    }
  };


  // Restore Google account session on load
  useEffect(() => {
    // Failsafe timer: ensure isAuthReady is unlocked within 1.2 seconds max even if auth listener hangs
    const failsafeTimer = setTimeout(() => {
      setIsAuthReady(true);
    }, 1200);

    try {
      const unsubscribe = initAuth(
        (user, token) => {
          clearTimeout(failsafeTimer);
          setGoogleUser(user);
          setWorkspaceToken(token);
          setAccessToken(token);

          if (user.email) {
            setGmail(user.email);

            restoreUserSettingsFromCloud(true);
          }
          const initialName = user.displayName || user.email || "Guest User";
          setUsername(initialName);
          const initials = initialName.split(" ").filter(Boolean).map((n: string) => n.charAt(0)).join("").toUpperCase();
          setAvatarInitials(initials.slice(0, 2) || "U");
          if (user.photoURL) {
            setAvatarImage(user.photoURL);

          }
          setIsLoggedIn(true);
          setIsAuthReady(true);

          /* setIsWorkspaceAuthChecked */;
        },
        () => {
          clearTimeout(failsafeTimer);
          /* setIsWorkspaceAuthChecked */;
          setIsAuthReady(true);
          restoreUserSettingsFromCloud(true);
        }
      );
      return () => {
        clearTimeout(failsafeTimer);
        if (typeof unsubscribe === "function") unsubscribe();
      };
    } catch (err) {
      clearTimeout(failsafeTimer);
      setIsAuthReady(true);
      console.error("initAuth setup issue:", err);
    }
  }, []);

  // One-time startup purge of deprecated keys
  useEffect(() => {
    try {
      localStorage.removeItem("jarvis_openrouter_key");
      localStorage.removeItem("jarvis_openrouter_key_pool");
      localStorage.removeItem("jarvis_disabled_openrouter_keys");
    } catch (_) {}
  }, []);

  // Real-time Firestore synchronizer for daily API request stats
  useEffect(() => {
    const activeEmail = (gmail || "").trim() || username;
    if (!activeEmail) return;

    try {
      const opId = getUserDocId();
      if (!opId) return;
      const docRef = doc(db, "users", opId);

      const unsubscribe = onSnapshot(docRef, (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.dailyRequestCount !== undefined) {
            setDailyRequestCount(Number(data.dailyRequestCount));

          }
          if (data.dailyRequestLimit !== undefined) {
            setDailyRequestLimit(Number(data.dailyRequestLimit));

          }
          if (data.lastRequestResetDate !== undefined) {
            setLastRequestResetDate(data.lastRequestResetDate);

          }
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${opId}`);
      });

      return () => unsubscribe();
    } catch (err) {
      console.warn("Real-time requests tracking subscription postponed:", err);
    }
  }, [gmail, username]);

  const handleGoogleSignInClick = async () => {
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
        setWorkspaceToken(res.accessToken);
        setAccessToken(res.accessToken);

        if (res.user.email) {
          setGmail(res.user.email);

        }
        const nameToUse = res.user.displayName || res.user.email || "Guest User";
        setUsername(nameToUse);
        const initials = nameToUse.split(" ").filter(Boolean).map((n: string) => n.charAt(0)).join("").toUpperCase();
        setAvatarInitials(initials.slice(0, 2) || "U");

        if (res.user.photoURL) {
          setAvatarImage(res.user.photoURL);

        }
        setIsLoggedIn(true);

        
        // Wait for full profile restoration from cloud before syncing basic profile
        // This prevents overwriting the cloud profile with an empty cache state!
        if (res.user.email) {
          await restoreUserSettingsFromCloud();
        }

        // Ensure user document in users/{uid} is created/restored in Firestore
        syncUserProfileToCloud(res.user.email || nameToUse, {
          gmail: res.user.email || "",
          profile: {
            name: nameToUse,
            email: res.user.email || ""
          }
        }).catch(() => {});
      }
    } catch (err: any) {
      const isPopupClosed = err.code === "auth/popup-closed-by-user" || 
                            err.message?.includes("closed-by-user") ||
                            err.message?.includes("popup closed");
      
      if (isPopupClosed) {
        console.warn("Google Sign-In canceled by user (pop-up closed).");
        setLoginError("Sign-in canceled. The Google authentication popup was closed before completion. If popups are blocked or you wish to bypass this, you can click the 'Continue as Guest' button below!");
      } else {
        console.error("Sign-In failed:", err);
        setLoginError("Sign-In error: " + (err.message || String(err)));
      }
    }
  };

  // Handle live Firebase Forgot Password
  const handleForgotPassword = async () => {
    setLoginError("");
    setLoginSuccess("");
    if (!authEmail || !authEmail.trim()) {
      setLoginError("Please enter your email address.");
      return;
    }
    try {
      const status = await sendPasswordReset(authEmail.trim());
      if (status === "SUCCESS_PASSWORD") {
        setLoginSuccess("Password reset email sent. Please check your inbox and spam folder.");
      } else if (status === "GOOGLE_ONLY") {
        setLoginError("This account was created with Google Sign-In. Please use Sign in with Google.");
      } else {
        setLoginSuccess("If this email has a password account, a reset email will be sent. Please also check Spam.");
      }
    } catch (err: any) {
      console.error("Password reset error:", err);
      const errCode = err.code || "";
      const errMsg = err.message || "";
      if (errCode === "auth/invalid-email" || errMsg.includes("invalid-email")) {
        setLoginError("Please enter a valid email.");
      } else if (errCode === "auth/user-not-found" || errMsg.includes("user-not-found")) {
        setLoginError("No password account found for this email.");
      } else if (errCode === "auth/too-many-requests" || errMsg.includes("too-many-requests")) {
        setLoginError("Too many attempts. Please try again later.");
      } else {
        setLoginError(err.message || String(err));
      }
    }
  };

  // Handle live Firebase Email authentication (Sign In & Sign Up)
  const handleFirebaseEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginSuccess("");

    if (!authEmail.trim()) {
      setLoginError("Please enter your email address.");
      return;
    }
    if (!passwordInput) {
      setLoginError("Please enter your password.");
      return;
    }
    if (isSignUpMode) {
      if (!signUpDisplayName.trim()) {
        setLoginError("Please enter your display name.");
        return;
      }
      if (!confirmPasswordInput) {
        setLoginError("Please confirm your password.");
        return;
      }
      if (passwordInput !== confirmPasswordInput) {
        setLoginError("Passwords do not match. Please enter matching passwords.");
        return;
      }
    }

    try {
      let user;
      if (isSignUpMode) {
        user = await emailSignUpClick(authEmail.trim(), passwordInput, signUpDisplayName.trim());
      } else {
        user = await emailSignInClick(authEmail.trim(), passwordInput);
      }

      if (user) {
        setGoogleUser(user); // Store User record
        setWorkspaceToken(null); // No workspace token for email/password auth
        setAccessToken(null);


        if (user.email) {
          setGmail(user.email);

        }

        const nameToUse = isSignUpMode ? signUpDisplayName.trim() : (user.displayName || user.email || "Guest");
        setUsername(nameToUse);

        const initials = nameToUse.split(" ").filter(Boolean).map((n: string) => n.charAt(0)).join("").toUpperCase();
        setAvatarInitials(initials.slice(0, 2) || "U");


        setIsLoggedIn(true);
        if (isSignUpMode) {
          setShowWelcomeOnboarding(true);
        }

        // Wait for full profile restoration from cloud before syncing basic profile
        // This prevents overwriting the cloud profile with an empty cache state!
        if (user.email) {
          await restoreUserSettingsFromCloud();
        }

        // Ensure user document in users/{uid} is created/restored in Firestore
        syncUserProfileToCloud(user.email || nameToUse, {
          gmail: user.email || "",
          profile: {
            name: nameToUse,
            email: user.email || ""
          }
        }).catch(() => {});
      }
    } catch (err: any) {
      console.warn("Firebase Email Auth status:", err?.code || err?.message);
      const errCode = err.code || "";
      const errMsg = err.message || "";
      
      if (errCode === "auth/email-already-in-use" || errMsg.includes("email-already-in-use")) {
        setLoginError("This email address is already in use. Please switch to Sign In.");
      } else if (errCode === "auth/weak-password" || errMsg.includes("weak-password")) {
        setLoginError("Password should be at least 6 characters.");
      } else if (errCode === "auth/wrong-password" || errMsg.includes("wrong-password")) {
        setLoginError("Incorrect password. Please verify and try again.");
      } else if (
        errCode === "auth/user-not-found" || 
        errCode === "auth/invalid-credential" ||
        errCode === "auth/invalid-email" ||
        errMsg.includes("user-not-found") ||
        errMsg.includes("invalid-credential") ||
        errMsg.includes("invalid-email")
      ) {
        setLoginError("Incorrect email or password. If you are a new user, please click 'Create Account' below.");
      } else {
        setLoginError(err.message || String(err));
      }
    }
  };

  // Handle signing out
  const handleLogOut = async () => {
    setIsLoggedIn(false);
    
    // Clear runtime configuration state
    setWorkspaceToken(null);
    setAccessToken(null);
    setGoogleUser(null);
    setUsername("Guest");
    setGmail("");
    setAvatarInitials("G");
    setAvatarImage(null);
    
    // Actually sign out of Firebase
    try {
       
      await logout();
    } catch(err) {}
    
    // Completely wipe chat history runtime state so next user gets empty slate until they load theirs
    // Run this AFTER logout so the useEffect that saves to local storage writes to 'guest' and not the user's uid.
    setMessages(getInitialWelcomeMessage());
    setChatHistoryItems([]);
    setActiveSessionId(null);

    setWorkspaceToken(null);
    setAccessToken(null);
    setGoogleUser(null);
    setUsername("Guest");
    setGmail("");
    setAvatarInitials("G");
    setAvatarImage(null);
    setMessages(getInitialWelcomeMessage());
    setChatHistoryItems([]);
    
    // Clear runtime configuration state
    setAiPlanMode("Free");
    setGeminiKey("");
    setJarvisMemories([]);
    setNicknameMemory("");
    setOccupationMemory("");
    setMoreAboutUser("");
    setSignUpDisplayName("");
    setActiveSessionId(null);

    try {
      await googleLogout();
    } catch (_) {}
  };

  const _handleExportData = () => {
    if (messages.length === 0) {
      showToast("No chat logs are currently stored in memory workspace to export.");
      return;
    }
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(messages, null, 2));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      const cleanOpId = username.trim().toLowerCase().replace(/[^a-z0-9_\-]/g, "_") || "operator";
      const fileName = `jarvis_chat_history_${cleanOpId}_${new Date().toISOString().slice(0, 10)}.json`;
      downloadAnchor.setAttribute("download", fileName);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } catch (error) {
      showToast("Export failed: " + (error instanceof Error ? error.message : String(error)));
    }
  };

  const _clearChatHistory = () => {
    if (window.confirm("Interactive reset. Delete past history logs?")) {
      setMessages([]);
    }
  };

  const startNewChat = () => {
    setMessages(getInitialWelcomeMessage());
    setActiveSessionId(null);
    setInputText("");
    clearAttachment();
    setFaceStatus("idle");

    setSuggestionPills(getRandomSuggestions(3));
    setHomeGreeting(getRandomGreeting(username));
    setWorkingSessionIds({});
  };

  const loadChatFromHistory = (item: { id: string; text: string; messages?: Message[] }) => {
    let loadedMessages: Message[] = [];
    if (item.messages && item.messages.length > 0) {
      loadedMessages = item.messages.map(m => {
        if (m.generationStatus) {
          const { generationStatus, ...rest } = m;
          return rest;
        }
        return m;
      });
    } else {
      loadedMessages = [
        {
          id: `seed-j-${Date.now()}`,
          sender: "jarvis",
          text: `Ami ready! "${item.text}" topic ti load hyeche. Bol ebar tor sange ki help korbo kire?`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ];
    }
    // Update active session ID
    setActiveSessionId(item.id);
    // Update active conversation
    setMessages(loadedMessages);
    
    // Smoothly exit settings screen and transition to chat arena
    setCurrentScreen("homepage");
    navigateMenu("index");

    // Instantly scroll to end/bottom of loaded conversation
    setTimeout(() => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
      }
    }, 150);
  };

  // Master Unmount Cleanup for all persistent Ref-based timers and media streams to prevent memory leaks
  useEffect(() => {
    return () => {
      // Clear Video/Audio intervals
      if (liveVideoTimerRef.current) clearInterval(liveVideoTimerRef.current);
      if (speechSilenceTimerRef.current) clearTimeout(speechSilenceTimerRef.current);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      if (historyLongPressTimerRef.current) clearTimeout(historyLongPressTimerRef.current);

      // Stop Media Tracks
      if (cameraStreamRef.current) cameraStreamRef.current.getTracks().forEach(t => t.stop());
      if (screenStreamRef.current) screenStreamRef.current.getTracks().forEach(t => t.stop());
      if (liveMicStreamRef.current) liveMicStreamRef.current.getTracks().forEach(t => t.stop());
      
      // Disconnect WebSockets
      if (liveVoiceWsRef.current) liveVoiceWsRef.current.close();
    };
  }, []);

  return (
    <div id="app-root-shell" style={{ background: "var(--bg-gradient)", color: "var(--text-main)" }} className={`min-h-screen flex flex-col font-serif relative overflow-x-hidden antialiased selection:bg-cyan-500/30 selection:text-[#00f3ff] theme-${appTheme} transition-all duration-1000 ease-in-out`}>
      
      {/* Background canvas wrapper without ambient glowing blobs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none opacity-0" />

      <PDFProcessingOverlay 
        isPrintingText={isPrintingText}
        printingText={printingText}
        textPrintContainerRef={textPrintContainerRef}
      />

      {/* GLOBAL BACKGROUND INTERACTIVE DIGITAL SPACE GRID */}
      <div id="cyberspace-grid" className="absolute inset-0 bg-[linear-gradient(to_right,#00f3ff_0.03rem,transparent_0.03rem),linear-gradient(to_bottom,#00f3ff_0.03rem,transparent_0.03rem)] bg-[size:3.5rem_3.5rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_85%,transparent_100%)] opacity-10 pointer-events-none -z-10" />

      {/* IMMERSIVE SCI-FI DEEP SLEEP / LOCK SCREEN OVERLAY */}
      <SystemAsleepOverlay
        isSystemAsleep={isSystemAsleep}
        setIsSystemAsleep={setIsSystemAsleep}
        username={username}
      />

      {/* --- WELCOME & PROFILE SETUP ONBOARDING MODAL (FOR NEW USERS) --- */}
      <OnboardingModal
        showWelcomeOnboarding={showWelcomeOnboarding}
        setShowWelcomeOnboarding={setShowWelcomeOnboarding}
        username={username}
        gmail={gmail}
        avatarImage={avatarImage}
        avatarInitials={avatarInitials}
        handleAvatarUpload={handleAvatarUpload}
        onboardingNickname={onboardingNickname}
        setOnboardingNickname={setOnboardingNickname}
        onboardingOccupation={onboardingOccupation}
        setOnboardingOccupation={setOnboardingOccupation}
        onboardingAbout={onboardingAbout}
        setOnboardingAbout={setOnboardingAbout}
        nicknameMemory={nicknameMemory}
        setNicknameMemory={setNicknameMemory}
        occupationMemory={occupationMemory}
        setOccupationMemory={setOccupationMemory}
        moreAboutUser={moreAboutUser}
        setMoreAboutUser={setMoreAboutUser}
        syncUserProfileToCloud={syncUserProfileToCloud}
      />

      {/* --- PHASE 1: PRE-AUTHENTICATION LOGIN WINDOW --- */}
      <AnimatePresence mode="wait">
        {!isAuthReady ? (
          <motion.div
            key="auth-loading-screen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050814] select-none p-6 text-center"
          >
            {/* Clean Transparent JARVIS Logo */}
            <div className="relative flex items-center justify-center mb-4">
              <motion.img
                src={JARVIS_LOGO_BASE64}
                alt="JARVIS System Logo"
                initial={{ scale: 0.9, opacity: 0.8 }}
                animate={{ scale: [0.96, 1.04, 0.96], opacity: [0.85, 1, 0.85] }}
                transition={{ repeat: Infinity, duration: 2.5, ease: "easeInOut" }}
                className="w-20 h-20 sm:w-24 sm:h-24 object-contain will-change-transform"
              />
            </div>

            {/* Title & Status */}
            <h1 className="text-xl sm:text-2xl font-black tracking-[0.25em] text-white uppercase font-sans mb-1 bg-gradient-to-r from-sky-200 via-white to-cyan-300 bg-clip-text text-transparent">
              JARVIS AI
            </h1>
            <p className="text-[10px] font-mono tracking-[0.3em] text-[#00f3ff]/80 uppercase mb-4">
              SYSTEM INITIALIZING & CONFIGURATION
            </p>

            {/* Progress line indicator */}
            <div className="w-44 h-1 bg-slate-800/80 rounded-full overflow-hidden relative">
              <div className="h-full bg-gradient-to-r from-cyan-500 to-[#00f3ff] rounded-full w-full animate-pulse" />
            </div>
            <p className="mt-3 text-[9px] font-mono tracking-widest text-slate-400 uppercase">
              Securing Connection...
            </p>
          </motion.div>
        ) : !isLoggedIn ? (
          <motion.div
            key="login-screen-wrapper"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            id="login-screen-container"
            className="fixed inset-0 z-50 flex flex-col items-center justify-center p-3 sm:p-4 bg-[#050814] overflow-y-auto select-none"
          >
            {/* Ambient subtle glowing backdrops */}

            {/* Frameless full-screen login layout */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              id="login-content-wrapper"
              className="w-full max-w-[380px] sm:max-w-[420px] relative z-10 my-auto shrink-0 px-3 sm:px-4 py-6"
            >
              {/* Header inside card matching screenshot */}
              <div className="flex flex-col items-center mb-4 sm:mb-5 select-none">
                <div className="w-12 h-12 flex items-center justify-center mb-2">
                  <img src={JARVIS_LOGO_BASE64} alt="JARVIS Logo" className="w-full h-full object-contain" />
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-[0.2em] text-slate-100 uppercase">
                  JARVIS
                </h1>
                <p className="text-[9px] font-mono tracking-[0.25em] text-[#64748b] uppercase mt-1 text-center">
                  JUST A RATHER VERY INTELLIGENT SYSTEM
                </p>
              </div>

              {/* Capsule Segmented Tab Switcher with 60fps GPU-accelerated smooth slide */}
              <div className="bg-[#060b1b] p-1 rounded-full border border-slate-800/80 grid grid-cols-2 relative select-none">
                {/* Hardware-accelerated sliding active backdrop pill */}
                <motion.div
                  className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-gradient-to-r from-[#182548] to-[#1e2f5b] border border-cyan-500/30 pointer-events-none will-change-transform "
                  animate={{ x: isSignUpMode ? "100%" : "0%" }}
                  transition={{
                    type: "spring",
                    stiffness: 500,
                    damping: 38,
                    mass: 0.6,
                  }}
                />

                <button
                  type="button"
                  id="tab-sign-in"
                  onClick={() => {
                    setIsSignUpMode(false);
                    setLoginError("");
                    setLoginSuccess("");
                    setConfirmPasswordInput("");
                  }}
                  className={`py-2 rounded-full text-[11px] sm:text-xs font-bold tracking-wider uppercase relative z-10 transition-colors duration-150 cursor-pointer text-center ${
                    !isSignUpMode
                      ? "text-cyan-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  SIGN IN
                </button>
                <button
                  type="button"
                  id="tab-register"
                  onClick={() => {
                    setIsSignUpMode(true);
                    setLoginError("");
                    setLoginSuccess("");
                    setConfirmPasswordInput("");
                    setSignUpDisplayName("");
                  }}
                  className={`py-2 rounded-full text-[11px] sm:text-xs font-bold tracking-wider uppercase relative z-10 transition-colors duration-150 cursor-pointer text-center ${
                    isSignUpMode
                      ? "text-cyan-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  REGISTER
                </button>
              </div>

              <form onSubmit={handleFirebaseEmailAuth} className="space-y-3">
                {loginError && (
                  <div className="p-3 bg-rose-950/40 border border-rose-500/35 rounded-2xl text-[11px] text-rose-300 font-sans mb-2 space-y-1.5 animate-fadeIn">
                    <div className="flex gap-2 items-start text-left">
                      <Info size={14} className="text-rose-400 mt-0.5 shrink-0" />
                      <div>
                        <p className="font-semibold text-rose-200">AUTHENTICATION ALERT</p>
                        <p className="text-rose-300/90 leading-relaxed font-mono text-[10px] mt-0.5">{loginError}</p>
                      </div>
                    </div>
                    
                    <div className="pt-1.5 border-t border-rose-500/10 flex flex-wrap gap-2 text-[9.5px] font-mono justify-end">
                      <button
                        type="button"
                        onClick={() => setLoginError("")}
                        className="px-2.5 py-1 bg-slate-900 text-slate-400 hover:text-white transition-colors cursor-pointer rounded-lg border border-slate-800"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}

                {loginSuccess && (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-500/35 rounded-2xl text-[11px] text-emerald-300 font-sans mb-2 space-y-1.5 animate-fadeIn">
                    <div className="flex gap-2 items-start text-left">
                      <Info size={14} className="text-emerald-400 mt-0.5 shrink-0" />
                      <div>
                        <p className="font-semibold text-emerald-200">SYSTEM NOTIFICATION</p>
                        <p className="text-emerald-300/90 leading-relaxed font-mono text-[10px] mt-0.5">{loginSuccess}</p>
                      </div>
                    </div>
                    <div className="pt-1.5 border-t border-emerald-500/10 flex flex-wrap gap-2 text-[9.5px] font-mono justify-end">
                      <button
                        type="button"
                        onClick={() => setLoginSuccess("")}
                        className="px-2.5 py-1 bg-slate-900 text-slate-400 hover:text-white transition-colors cursor-pointer rounded-lg border border-slate-800"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}

                {isSignUpMode && (
                  <div className="transition-all duration-200 ease-out">
                    <label className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-1 block">
                      DISPLAY NAME
                    </label>
                    <div className="w-full bg-[#060b1b] border border-slate-800 focus-within:border-[#38bdf8]/60 focus-within:rounded-full px-3.5 py-2.5 flex items-center gap-2.5 transition-all">
                      <User size={15} className="text-slate-500 shrink-0" />
                      <input
                        type="text"
                        required
                        placeholder="ENTER YOUR NAME"
                        value={signUpDisplayName}
                        onChange={(e) => setSignUpDisplayName(e.target.value)}
                        className="w-full bg-transparent text-xs text-slate-200 placeholder:text-slate-600 outline-none uppercase tracking-wider"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-1 block">
                    EMAIL ADDRESS
                  </label>
                  <div className="w-full bg-[#060b1b] border border-slate-800 focus-within:border-[#38bdf8]/60 focus-within:rounded-full px-3.5 py-2.5 flex items-center gap-2.5 transition-all">
                    <Mail size={15} className="text-slate-500 shrink-0" />
                    <input
                      type="email"
                      required
                      placeholder="Enter your email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      className="w-full bg-transparent text-xs text-slate-200 placeholder:text-slate-600 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-1 block">
                    PASSWORD
                  </label>
                  <div className="w-full bg-[#060b1b] border border-slate-800 focus-within:border-[#38bdf8]/60 focus-within:rounded-full px-3.5 py-2.5 flex items-center gap-2.5 transition-all">
                    <Lock size={15} className="text-slate-500 shrink-0" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="Enter your password"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      className="w-full bg-transparent text-xs text-slate-200 placeholder:text-slate-600 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-slate-500 hover:text-slate-300 focus:outline-none transition-colors shrink-0 cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {isSignUpMode && (
                  <div className="transition-all duration-200 ease-out">
                    <label className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-1 block">
                      CONFIRM PASSWORD
                    </label>
                    <div className="w-full bg-[#060b1b] border border-slate-800 focus-within:border-[#38bdf8]/60 focus-within:rounded-full px-3.5 py-2.5 flex items-center gap-2.5 transition-all">
                      <Lock size={15} className="text-slate-500 shrink-0" />
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        required
                        placeholder="Confirm your password"
                        value={confirmPasswordInput}
                        onChange={(e) => setConfirmPasswordInput(e.target.value)}
                        className="w-full bg-transparent text-xs text-slate-200 placeholder:text-slate-600 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="text-slate-500 hover:text-slate-300 focus:outline-none transition-colors shrink-0 cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                )}

                {!isSignUpMode && (
                  <div className="flex justify-end pt-0.5">
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-xs text-slate-400 hover:text-[#38bdf8] transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                )}

                {/* Main Action Button */}
                <button
                  type="submit"
                  id="login-action-btn"
                  className="w-full cursor-pointer bg-gradient-to-r from-[#38bdf8] via-[#3b82f6] to-[#2563eb] hover:from-[#60a5fa] hover:to-[#1d4ed8] text-white py-3 rounded-full text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-all mt-3 shadow-lg shadow-sky-500/20"
                >
                  <LogIn size={15} />
                  <span>{isSignUpMode ? "REGISTER" : "SIGN IN"}</span>
                </button>

                {/* Subtext below button with clear readable styling */}
                <p className="text-[11px] font-mono text-slate-400 text-center mt-1.5 tracking-wide">
                  {isSignUpMode ? "Initialize new profile" : "System standing by"}
                </p>

                {/* Divider with OR text matching screenshot */}
                <div className="relative flex py-2 items-center">
                  <div className="flex-grow border-t border-slate-800/80"></div>
                  <span className="shrink-0 mx-3 text-[10px] font-mono text-slate-500 uppercase tracking-widest">OR</span>
                  <div className="flex-grow border-t border-slate-800/80"></div>
                </div>

                {/* Google Sign In capsule button matching screenshot */}
                <button
                  type="button"
                  onClick={handleGoogleSignInClick}
                  className="w-full cursor-pointer bg-[#060b1b] hover:bg-[#101830] border border-slate-800 py-2.5 sm:py-3 rounded-full text-xs font-semibold text-slate-200 flex items-center justify-center gap-2.5 transition-all"
                >
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-4 h-4 shrink-0">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                  </svg>
                  <span>Sign in with Google</span>
                </button>
              </form>
            </motion.div>
          </motion.div>
        ) : (
          /* --- PHASE 2: THREE-SCREEN EXPERIENCE INSIDE RESPONSIVE PHONE MOCK CHASSIS --- */
          <div key="workspace-main-wrapper" className="flex-1 w-full max-w-7xl mx-auto p-1.5 sm:p-4 md:p-6 flex flex-col relative z-10 h-full pb-1 md:pb-4">
            
            {/* MAIN DESKTOP RENDER CORE PANEL */}
            <div className="flex-1 flex flex-col relative overflow-hidden transition-all duration-300 min-h-[500px] md:min-h-[660px]">

              {/* RENDER BODY FOR DESKTOP COMPONENT LAYOUT */}
              <div className="flex-1 flex flex-col relative overflow-hidden">
                <AnimatePresence custom={pageDirection} mode="wait">
                  {currentScreen === "homepage" && (
                    <motion.div
                      key="screen-1-homepage"
                      variants={pageVariants}
                      initial="hidden"
                      animate="visible"
                      exit="exit"
                      transition={{ duration: 0.35, ease: "easeOut" }}
                      className="absolute inset-0 flex flex-col justify-between px-2 pb-1 pt-4 md:p-4 transform-gpu"
                      style={{ willChange: "transform, opacity, filter" }}
                    >
                      {/* Interactive Header */}
                      <div className="flex justify-between items-center pb-2 gap-3 relative">
                        {/* Left Action Container: Animated Hamburger/Close Menu Button */}
                        <div className="flex items-center gap-1.5 shrink-0 z-30">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            whileHover={{ scale: 1.05 }}
                            onClick={() => setIsHistoryDrawerOpen(!isHistoryDrawerOpen)}
                            className="p-2.5 rounded-xl border border-white/10 bg-white/5 text-white hover:bg-white/10 hover:border-white/20 backdrop-blur-md transition-all cursor-pointer outline-none flex items-center justify-center font-bold"
                            title={isHistoryDrawerOpen ? "Close Menu" : "Open Chat History"}
                            aria-label="Toggle navigation menu"
                          >
                            <AnimatePresence mode="wait">
                              {isHistoryDrawerOpen ? (
                                <motion.div
                                  key="close"
                                  initial={{ rotate: -90, opacity: 0 }}
                                  animate={{ rotate: 0, opacity: 1 }}
                                  exit={{ rotate: 90, opacity: 0 }}
                                  transition={{ duration: 0.2 }}
                                >
                                  <X size={20} />
                                </motion.div>
                              ) : (
                                <motion.div
                                  key="menu"
                                  initial={{ rotate: 90, opacity: 0 }}
                                  animate={{ rotate: 0, opacity: 1 }}
                                  exit={{ rotate: -90, opacity: 0 }}
                                  transition={{ duration: 0.2 }}
                                >
                                  <Menu size={20} />
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </motion.button>
                        </div>
                        
                        {/* Center dropdown container */}
                        <div className="flex-1 flex justify-center items-center relative z-20">
                          <button
                            type="button"
                            onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)}
                            className="flex items-center gap-1.5 text-sm sm:text-base cursor-pointer outline-none select-none py-1"
                          >
                            <img src={JARVIS_LOGO_BASE64} alt="JARVIS" className="w-5 h-5 object-contain inline-block" />
                            <span className="font-extrabold bg-gradient-to-r from-sky-300 via-white to-cyan-300 bg-clip-text text-transparent">
                              {activeChatMode}
                            </span>
                            <span className="text-[10px] text-slate-400">▾</span>
                          </button>

                          <AnimatePresence>
                            {isModelDropdownOpen && (
                              <>
                                <div 
                                  className="fixed inset-0 z-40 cursor-default" 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setIsModelDropdownOpen(false);
                                  }} 
                                />
                                <motion.div
                                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                                  transition={{ duration: 0.15, ease: "easeOut" }}
                                  className="absolute top-full mt-2 w-[280px] liquid-glass border border-white/15 rounded-2xl p-2 z-50 text-left select-none shadow-2xl backdrop-blur-2xl"
                                >
                                  {/* Option 1: Jarvis Lightning */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveChatMode("Jarvis Lightning");
                                      setIsModelDropdownOpen(false);
                                    }}
                                    className={`w-full flex flex-col p-3 rounded-xl cursor-pointer text-left transition-all ${
                                      activeChatMode === "Jarvis Lightning"
                                        ? "bg-[#00f3ff]/10 text-[#00f3ff]"
                                        : "text-slate-300 hover:bg-white/5 hover:text-white"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-bold">{"Jarvis Lightning"}</span>
                                      {activeChatMode === "Jarvis Lightning" && (
                                        <span className="text-[10px] text-[#00f3ff]">●</span>
                                      )}
                                    </div>
                                    <span className="text-[9.5px] text-slate-400 mt-1 leading-normal font-sans">
                                      For getting ultra-fast instant responses
                                    </span>
                                  </button>

                                  {/* Option 2: Jarvis Core */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveChatMode("Jarvis Core");
                                      setIsModelDropdownOpen(false);
                                    }}
                                    className={`w-full flex flex-col p-3 rounded-xl cursor-pointer text-left transition-all ${
                                      activeChatMode === "Jarvis Core"
                                        ? "bg-[#00f3ff]/10 text-[#00f3ff]"
                                        : "text-slate-300 hover:bg-white/5 hover:text-white"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-bold">{"Jarvis Core"}</span>
                                      {activeChatMode === "Jarvis Core" && (
                                        <span className="text-[10px] text-[#00f3ff]">●</span>
                                      )}
                                    </div>
                                    <span className="text-[9.5px] text-slate-400 mt-1 leading-normal font-sans">
                                      All-rounder for everyday tasks and multimodal logic
                                    </span>
                                  </button>

                                  {/* Option 3: Jarvis Expert */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveChatMode("Jarvis Expert");
                                      setIsModelDropdownOpen(false);
                                    }}
                                    className={`w-full flex flex-col p-3 rounded-xl cursor-pointer text-left transition-all ${
                                      activeChatMode === "Jarvis Expert"
                                        ? "bg-[#00f3ff]/10 text-[#00f3ff]"
                                        : "text-slate-300 hover:bg-white/5 hover:text-white"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-bold">{"Jarvis Expert"}</span>
                                      {activeChatMode === "Jarvis Expert" && (
                                        <span className="text-[10px] text-[#00f3ff]">●</span>
                                      )}
                                    </div>
                                    <span className="text-[9.5px] text-slate-400 mt-1 leading-normal font-sans">
                                      Deep research, tool integration & profound reasoning
                                    </span>
                                  </button>
                                </motion.div>
                              </>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Right Action Container: Geolocation HUD + Clean Edit/Pen Icon */}
                        <div className="flex items-center gap-1.5 shrink-0 relative">
                          {/* Live Geolocation Tracker Badge */}
                          <div className="relative">
                            <motion.button
                              type="button"
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => {
                                setIsLocationDropdownOpen(!isLocationDropdownOpen);
                                setIsModelDropdownOpen(false); // Close other to prevent overlay overlap
                              }}
                              className={`p-2 rounded-xl border transition-all cursor-pointer outline-none flex items-center justify-center gap-1 relative ${
                                userLocation.granted
                                  ? "border-emerald-500/45 bg-emerald-950/20 text-emerald-400 hover:bg-emerald-900/30"
                                  : userLocation.loading
                                  ? "border-amber-500/45 bg-amber-950/20 text-amber-400 animate-pulse"
                                  : "border-white/10 bg-white/5 text-white hover:bg-white/10 hover:border-white/20"
                              }`}
                              title={userLocation.granted ? `Location Active: ${userLocation.address}` : "Sync Location Access"}
                            >
                              {userLocation.loading ? (
                                <RefreshCw size={17} className="animate-spin will-change-transform" />
                              ) : userLocation.granted ? (
                                <Navigation size={17} className="animate-pulse" />
                              ) : (
                                <MapPin size={17} />
                              )}
                              
                              {/* Pulse beacon if active */}
                              {userLocation.granted && (
                                <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                                  <span className="animate-ping will-change-transform absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 font-extrabold text-[4px]"></span>
                                </span>
                              )}
                            </motion.button>

                            <AnimatePresence>
                              {isLocationDropdownOpen && (
                                <>
                                  <div 
                                    className="fixed inset-0 z-40 cursor-default" 
                                    onClick={() => setIsLocationDropdownOpen(false)} 
                                  />
                                  <motion.div
                                    initial={{ opacity: 0, y: 10, scale: 0.96 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 10, scale: 0.96 }}
                                    transition={{ duration: 0.18, ease: "easeOut" }}
                                    className="absolute right-0 mt-2.5 w-[320px] liquid-glass border border-white/15 rounded-2xl p-4 z-50 text-left select-none shadow-2xl backdrop-blur-2xl"
                                  >
                                    <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 mb-3">
                                      <div className="flex items-end gap-1.5 sm:gap-2">
                                        <Compass size={16} className="text-[#00f3ff] animate-spin will-change-transform-slow" />
                                        <span className="text-xs font-bold font-mono tracking-wider text-[#00f3ff]">JARVIS NAVIGATION FEED</span>
                                      </div>
                                      <span className={`text-[9px] font-black tracking-widest px-1.5 py-0.5 rounded ${
                                        userLocation.granted 
                                          ? "bg-emerald-500/20 text-emerald-400" 
                                          : userLocation.loading 
                                          ? "bg-amber-500/20 text-amber-400" 
                                          : "bg-slate-800 text-slate-400"
                                      }`}>
                                        {userLocation.granted ? "OPERATIONAL" : userLocation.loading ? "LOADING" : "OFFLINE"}
                                      </span>
                                    </div>

                                    {/* Location Info Box */}
                                    <div className="space-y-3 font-mono text-[11px] leading-relaxed">
                                      <div className="p-2.5 rounded-xl bg-black/40 border border-slate-800/80">
                                        <div className="text-slate-400 text-[10px] mb-1">CURRENT RESOLVED REGION:</div>
                                        <div className="text-white font-bold font-sans mb-3">
                                          {userLocation.address || "Standby - Uluberia, West Bengal"}
                                        </div>
                                        
                                        {/* Real-time Weather Widget */}
                                        <div className="pt-2.5 border-t border-slate-800/50">
                                          <div className="text-slate-400 text-[9px] mb-1.5 uppercase font-semibold tracking-wider">Real-time Weather Report:</div>
                                          <WeatherWidget  />
                                        </div>
                                      </div>

                                      {/* Action Buttons */}
                                      <div className="pt-2">
                                        <button
                                          type="button"
                                          disabled={userLocation.loading}
                                          onClick={() => {
                                            syncGeolocation();
                                            speakJARVISResponse("Acquiring fresh device geolocation data streams now.", false, true);
                                          }}
                                          className="w-full py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-500 hover:from-cyan-400 hover:to-sky-400 text-white font-bold text-[10.5px] cursor-pointer flex items-center justify-center gap-1.5 transition-all"
                                        >
                                          <RefreshCw size={11} className={userLocation.loading ? "animate-spin will-change-transform" : ""} />
                                          {userLocation.granted ? "FORCE RE-SYNC GPS" : "SYNC DEVICE LOCATION"}
                                        </button>
                                      </div>
                                    </div>
                                  </motion.div>
                                </>
                              )}
                            </AnimatePresence>
                          </div>

                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={startNewChat}
                            className="p-2 rounded-xl border border-transparent text-[#00f3ff] hover:bg-[#00f3ff]/10 hover:border-[#00f3ff]/20 transition-all cursor-pointer outline-none flex items-center justify-center"
                            title="Start New Chat Session"
                          >
                            <Edit2 size={18} />
                          </motion.button>
                        </div>
                      </div>

                      {/* Homepage Center Body Content */}
                      <div className="flex-1 flex flex-col mt-3 overflow-hidden relative">
                        {apiQuotaExceeded && (
                          <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="p-3 mb-3 bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/35 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 relative overflow-hidden backdrop-blur-md shrink-0 cursor-pointer"
                            onClick={() => {
                              setCurrentScreen("menu");
                              navigateMenu("api");
                            }}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0 border border-amber-500/40 text-amber-400">
                                <Sparkles size={14} className="animate-pulse text-amber-400" />
                              </div>
                              <div>
                                <h4 className="text-[10px] font-black tracking-wider uppercase text-amber-300 font-sans leading-none flex items-center gap-1.5">
                                  <span>⚠️ SERVER API QUOTA CONGESTED (429)</span>
                                </h4>
                                <p className="text-[9px] text-amber-200/80 font-mono mt-1 leading-snug">
                                  Cognitive pipeline rate limits met on free tier. Tap here to customize your own Gemini Key for unlimited premium voices.
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0 text-[9px] font-mono font-extrabold px-2.5 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 rounded-xl uppercase transition-all">
                              Configure Key
                            </div>
                          </motion.div>
                        )}

                        {firestoreQuotaExceeded && (
                          <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="p-3 mb-3 bg-cyan-500/10 hover:bg-cyan-500/15 border border-cyan-500/35 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 relative overflow-hidden backdrop-blur-md shrink-0 cursor-pointer"
                            onClick={() => {
                              setCurrentScreen("menu");
                              navigateMenu("profile-manage");
                            }}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-cyan-500/20 flex items-center justify-center shrink-0 border border-cyan-500/40 text-cyan-400">
                                <Database size={14} className="animate-pulse text-cyan-400" />
                              </div>
                              <div>
                                <h4 className="text-[10px] font-black tracking-wider uppercase text-cyan-300 font-sans leading-none flex items-center gap-1.5">
                                  <span>🔒 STORAGE QUOTA SAFE FALLBACK ENGAGED</span>
                                </h4>
                                <p className="text-[9px] text-cyan-200/80 font-mono mt-1 leading-snug">
                                  Google Cloud daily writes quota has been reached. Local-First Mode is active: your setups, notes, and log details are stored locally and are completely safe.
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0 text-[9px] font-mono font-extrabold px-2.5 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 rounded-xl uppercase transition-all">
                              Local Active
                            </div>
                          </motion.div>
                        )}
                        <AnimatePresence initial={false}>
                          {(!activeSessionId && renderedMessages.length === 0) && (
                            <motion.div
                              initial={{ opacity: 1, height: "auto", scale: 1, marginBottom: "1rem" }}
                              exit={{ 
                                opacity: 0, 
                                height: 0, 
                                scale: 0.95, 
                                marginBottom: 0, 
                                padding: 0,
                                borderWidth: 0, 
                                overflow: "hidden", 
                                transition: { duration: 0.35, ease: "easeInOut" } 
                              }}
                              className="flex-grow flex-1 flex flex-col items-center justify-center max-w-2xl mx-auto w-full select-none text-center origin-center relative overflow-hidden py-4 sm:py-6"
                            >
                              {/* Clean Transparent JARVIS PNG Logo Above Greeting Text */}
                              <div className="mb-3.5 flex items-center justify-center">
                                <img
                                  src={JARVIS_LOGO_BASE64}
                                  alt="JARVIS"
                                  className="w-14 h-14 sm:w-16 sm:h-16 object-contain"
                                />
                              </div>

                              {/* Centered Dynamic Greeting */}
                              <h3 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-center font-sans px-4 leading-snug bg-gradient-to-r from-sky-300 via-white to-cyan-300 bg-clip-text text-transparent">
                                {homeGreeting}
                              </h3>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {/* Interactive Message scroll area */}
                        <div 
                          ref={chatContainerRef} 
                          onScroll={handleChatScroll}
                          className={`${
                            (!activeSessionId && renderedMessages.length === 0)
                              ? "max-h-[160px] cursor-default shrink-0"
                              : "flex-1 min-h-0"
                          } overflow-y-auto space-y-3 pr-1 scrollbar-none pb-4`}
                        >
                          <AnimatePresence initial={false}>
                            {(() => {
                              return renderedMessages.map((m) => {
                                const isCurrentlyTyping = m.sender === "jarvis" && !completedTypingMessageIds[m.id];
                                
                                const lastPdfUrl = renderedMessages
                                  .slice(0, renderedMessages.indexOf(m) + 1)
                                  .reverse()
                                  .find(msg => msg.attachmentType === 'application/pdf' || msg.attachment?.startsWith('data:application/pdf'))?.attachment || null;

                              return (
                                <motion.div
                                  key={m.id}
                                  layout="position"
                                  initial={{ opacity: 0, y: 15, scale: 0.98 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, y: -10, scale: 0.98 }}
                                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                                  style={{ transformOrigin: m.sender === "user" ? "bottom right" : "bottom left" }}
                                  className={`w-full max-w-full flex flex-col font-sans ${m.sender === "user" ? "items-end" : "items-start"}`}
                                >
                                  {/* Message content layout */}
                                  <div 
                                    onClick={() => {
                                      if (isCurrentlyTyping) {
                                        setCompletedTypingMessageIds(prev => ({ ...prev, [m.id]: true }));
                                      }
                                    }}
                                    onContextMenu={(e: any) => {
                                      if (m.sender === "user") {
                                        handleUserMessageContextMenu(e, m);
                                      }
                                    }}
                                    onTouchStart={(e: any) => {
                                      if (m.sender === "user") {
                                        handleTouchStart(e, m);
                                      }
                                    }}
                                    onTouchEnd={(e: any) => {
                                      if (m.sender === "user") {
                                        handleTouchEnd();
                                      }
                                    }}
                                    className={`chat-message-bubble leading-relaxed relative font-sans min-w-0 overflow-hidden break-words select-text cursor-text transition-all duration-300 ${
                                      isCurrentlyTyping ? "cursor-pointer select-none" : ""
                                    } ${
                                      m.sender === "user"
                                        ? "max-w-[85%] sm:max-w-[80%] p-3.5 sm:p-4 px-4.5 sm:px-5 rounded-[22px] rounded-br-sm liquid-bubble-user text-white text-[13px] self-end ml-auto font-sans"
                                        : "w-full p-4 pl-0 py-2 bg-transparent text-[#e2f8ff] border-none shadow-none text-[13.5px] self-start"
                                    }`}
                                    title={isCurrentlyTyping ? "Click to instantly complete typing" : undefined}
                                  >
                                    {m.attachment && (
                                      <div className={`mb-3 overflow-hidden rounded-xl border border-[#00f3ff]/30 shadow-md ${
                                        m.sender === "jarvis" ? "max-w-xl" : "max-w-xs"
                                      }`}>
                                        {m.attachmentType?.startsWith('audio/') ? (
                                          <audio 
                                            controls 
                                            src={m.attachment} 
                                            className="w-full h-12"
                                          />
                                        ) : (
                                          <img 
                                            src={m.attachment} 
                                            alt="Visual Layer" 
                                            onClick={() => {
                                              setLightboxImageUrl(m.attachment || null);
                                              setLightboxZoom(1);
                                            }}
                                            className={`w-full object-cover rounded cursor-zoom-in hover:opacity-90 active:scale-[0.98] transition-all ${
                                              m.sender === "jarvis" ? "max-h-96" : "max-h-32"
                                            }`} 
                                            referrerPolicy="no-referrer" 
                                          />
                                        )}
                                      </div>
                                    )}
                                    {m.sender === "user" && m.isDriveSynced && (
                                      <div className="flex items-center gap-1.5 mb-2 px-2.5 py-1.5 bg-[#0f172a]/80 backdrop-blur-md rounded-lg border border-[#00f3ff]/20 shadow-sm w-fit">
                                        <svg viewBox="0 0 48 48" className="w-3.5 h-3.5 shrink-0">
                                          <path fill="#FFC107" d="M17 7l6.5 11.5L17 30l-6.5-11.5z"></path>
                                          <path fill="#1976D2" d="M30 30l6.5-11.5L43 30z"></path>
                                          <path fill="#4CAF50" d="M17 30h13l-6.5 11.5z"></path>
                                        </svg>
                                        <span className="text-[10px] font-medium text-[#e2f8ff]">Saved in Google Drive</span>
                                        {m.driveLink && (
                                          <a href={m.driveLink} target="_blank" rel="noopener noreferrer" className="ml-1.5 p-1 hover:bg-white/10 rounded-full transition-colors cursor-pointer active:scale-95" title="View in Drive">
                                            <ExternalLink size={10} className="text-[#00f3ff]" />
                                          </a>
                                        )}
                                      </div>
                                    )}
                                    <div className="font-sans text-[14.5px] sm:text-[15px] leading-relaxed select-text cursor-text text-slate-100">
                                      {m.generationStatus === "generating" && !m.attachment && (!m.text || m.text.trim() === "") ? (
                                        <div className="py-2 flex items-center gap-1.5 text-slate-400">
                                          <span className="w-2 h-2 rounded-full bg-slate-400/80 animate-pulse" style={{ animationDelay: '0ms' }} />
                                          <span className="w-2 h-2 rounded-full bg-slate-400/80 animate-pulse" style={{ animationDelay: '200ms' }} />
                                          <span className="w-2 h-2 rounded-full bg-slate-400/80 animate-pulse" style={{ animationDelay: '400ms' }} />
                                        </div>
                                      ) : (
                                        <ChatMessageContent 
                                          text={m.text} 
                                          sender={m.sender}
                                          latestPdfUrl={lastPdfUrl}
                                          isTypingActive={isCurrentlyTyping}
                                          onTypingComplete={() => {
                                            setCompletedTypingMessageIds(prev => ({ ...prev, [m.id]: true }));
                                          }}
                                        />
                                      )}
                                    </div>

                                    {m.sender === "jarvis" && m.savedMemoryText && (
                                      <motion.div 
                                        variants={slideHorizontalVariants}
                                        initial="hidden"
                                        animate="visible"
                                        transition={{ delay: 0.2, duration: 0.3 }}
                                        className="mt-3 inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#031525]/50 border border-cyan-500/25 text-cyan-400 text-xs font-mono max-w-sm backdrop-blur-sm select-none"
                                      >
                                        <div className="w-6 h-6 rounded-lg bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center shrink-0">
                                          <Database size={11} className="text-cyan-300 animate-pulse" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <span className="font-sans font-black text-[#00f3ff] uppercase text-[8px] tracking-widest leading-none block mb-0.5">
                                            Persistent Memory Synced
                                          </span>
                                          <span className="text-slate-300 text-[10.5px] font-sans font-medium truncate block leading-snug">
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

                                    {/* Icon Action Bar for JARVIS messages */}
                                    {m.sender !== "user" && !isCurrentlyTyping && (
                                      <div className="mt-2.5 flex items-center gap-1 sm:gap-2 select-none text-slate-400 relative">
                                        {/* 1. Copy Icon Button */}
                                        <button
                                          onClick={() => copyMessageText(m.id, m.text)}
                                          className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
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
                                          onClick={() => handleShareMessage(m.text)}
                                          className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                                          title="Share message"
                                        >
                                          <Share2 size={16} />
                                        </button>

                                        {/* 4. More Options (3 dots) Icon Button */}
                                        <div className="relative">
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              if (activeMsgMenuId === m.id) {
                                                setActiveMsgMenuId(null);
                                                setMsgMenuPos(null);
                                              } else {
                                                const rect = e.currentTarget.getBoundingClientRect();
                                                const placeAbove = rect.top > 250;
                                                const leftPos = Math.max(12, Math.min(rect.left - 130, window.innerWidth - 228));
                                                if (placeAbove) {
                                                  setMsgMenuPos({
                                                    bottom: window.innerHeight - rect.top + 6,
                                                    left: leftPos,
                                                    placeAbove: true,
                                                  });
                                                } else {
                                                  setMsgMenuPos({
                                                    top: rect.bottom + 6,
                                                    left: leftPos,
                                                    placeAbove: false,
                                                  });
                                                }
                                                setActiveMsgMenuId(m.id);
                                              }
                                            }}
                                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                              activeMsgMenuId === m.id
                                                ? "text-cyan-400 bg-white/10"
                                                : "text-slate-400 hover:text-white hover:bg-white/10"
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
                                                    setActiveMsgMenuId(null);
                                                    setMsgMenuPos(null);
                                                  }}
                                                  onTouchStart={(e) => {
                                                    e.stopPropagation();
                                                    setActiveMsgMenuId(null);
                                                    setMsgMenuPos(null);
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
                                                  className="w-54 bg-[#0d1326]/95 backdrop-blur-2xl border border-white/20 rounded-2xl p-2.5 z-[9999] text-left select-none text-slate-100 font-sans"
                                                  onClick={(e) => e.stopPropagation()}
                                                >
                                                  {/* Header Timestamp */}
                                                  <div className="text-[11px] font-medium text-slate-400 px-2 py-1 select-none">
                                                    {m.timestamp ? (m.timestamp.includes("AM") || m.timestamp.includes("PM") ? `Today, ${m.timestamp}` : m.timestamp) : `Today, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                                                  </div>

                                                  {/* Branch in new chat */}
                                                  <button
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      handleBranchNewChat(m);
                                                    }}
                                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-all cursor-pointer text-left"
                                                  >
                                                    <GitFork size={15} className="text-slate-300 shrink-0" />
                                                    <span>Branch in new chat</span>
                                                  </button>

                                                  <div className="my-1.5 border-b border-white/10" />

                                                  {/* Model used header */}
                                                  <div className="text-[11px] font-medium text-slate-400 px-2 py-0.5 select-none">
                                                    {`Used ${formatModelName(m.modelUsed)}`}
                                                  </div>

                                                  {/* Retry */}
                                                  <button
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      setActiveMsgMenuId(null);
                                                      setMsgMenuPos(null);
                                                      handleRetryMessage(m);
                                                    }}
                                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-all cursor-pointer text-left"
                                                  >
                                                    <RotateCcw size={15} className="text-slate-300 shrink-0" />
                                                    <span>Retry</span>
                                                  </button>

                                                  {/* Use Thinking */}
                                                  <button
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      handleUseThinking(m);
                                                    }}
                                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-all cursor-pointer text-left"
                                                  >
                                                    <Lightbulb size={15} className="text-slate-300 shrink-0" />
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
                                                      handleSearchTheWeb(m);
                                                    }}
                                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-all cursor-pointer text-left"
                                                  >
                                                    <Globe size={15} className="text-slate-300 shrink-0" />
                                                    <span>Search the web</span>
                                                  </button>

                                                  {/* Make PDF */}
                                                  <button
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      setActiveMsgMenuId(null);
                                                      setMsgMenuPos(null);
                                                      downloadMessageAsPDF(m.text);
                                                    }}
                                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-all cursor-pointer text-left"
                                                  >
                                                    <FileText size={15} className="text-slate-300 shrink-0" />
                                                    <span>Make PDF</span>
                                                  </button>
                                                </motion.div>
                                              </>
                                            )}
                                          </AnimatePresence>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                  {m.sender === "user" && (
                                    <div className="flex items-center gap-2 mt-1 px-1.5 text-[8.5px] font-mono tracking-wider justify-end self-end mr-2">
                                      <span className="tracking-widest text-[#00f3ff]/45 uppercase select-none font-bold">
                                        {m.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                      </span>
                                    </div>
                                  )}
                                </motion.div>
                              );
                            });
                          })()}

                            {/* Gemini-Style 3-Dots Animated Thinking Loader */}
                            {activeSessionId && workingSessionIds[activeSessionId] && (
                              <motion.div
                                key="jarvis-thinking-indicator"
                                variants={slideHorizontalVariants}
                                        initial="hidden"
                                animate="visible"
                                exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
                                transition={{ duration: 0.25 }}
                                className="flex flex-col w-full items-start font-sans select-none mb-4"
                              >
                                <div className="px-4 py-3.5 bg-[#091530]/60 border border-[#00f3ff]/20 rounded-2xl rounded-bl-sm backdrop-blur-md">
                                  <div className="flex items-center gap-1.5 h-2">
                                    <motion.span
                                      className="w-1.5 h-1.5 rounded-full bg-[#00f3ff]"
                                      animate={{ y: [0, -3, 0], opacity: [0.5, 1, 0.5] }}
                                      transition={{ repeat: Infinity, duration: 1.2, ease: "easeInOut", delay: 0 }}
                                    />
                                    <motion.span
                                      className="w-1.5 h-1.5 rounded-full bg-[#00f3ff]"
                                      animate={{ y: [0, -3, 0], opacity: [0.5, 1, 0.5] }}
                                      transition={{ repeat: Infinity, duration: 1.2, ease: "easeInOut", delay: 0.2 }}
                                    />
                                    <motion.span
                                      className="w-1.5 h-1.5 rounded-full bg-[#00f3ff]"
                                      animate={{ y: [0, -3, 0], opacity: [0.5, 1, 0.5] }}
                                      transition={{ repeat: Infinity, duration: 1.2, ease: "easeInOut", delay: 0.4 }}
                                    />
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Floating bottom scroll-to-last arrow button when scrolled up past end of conversation */}
                        <AnimatePresence>
                          {showScrollBottomArrow && (
                            <motion.button
                              initial={{ opacity: 0, scale: 1 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 1 }}
                              onClick={() => {
                                if (chatContainerRef.current) {
                                  chatContainerRef.current.scrollTo({
                                    top: chatContainerRef.current.scrollHeight,
                                    behavior: "smooth"
                                  });
                                }
                              }}
                              className="absolute bottom-5 right-5 z-40 p-2.5 rounded-full bg-[#00f3ff] text-black border border-[#00f3ff]/50 hover:bg-white hover:flex items-center justify-center cursor-pointer transition-all duration-200"
                              title="Go to end of conversation"
                            >
                              <ArrowDown size={14} className="stroke-[3]" />
                            </motion.button>
                          )}
                        </AnimatePresence>
                      </div>

                       {/* Homepage Interactive Input Drawer footer */}
                       <div className="mt-1">


                         {/* Interactive input bar containing prefix + and mic/stack/Live icons inside the chat box */}
                        <div className="w-full flex items-center">
                          {/* Clean responsive parent input bar container */}
                          <div className="w-full flex flex-col relative transition-all duration-200">
                            
                            {/* Attachment drawer has been moved to root portal for perfect touch-to-dismiss backdrop support */}

                            {/* === FLOATING CHAT MODE SELECTOR MENU === */}
                            <AnimatePresence>
                              {isChatModeSheetOpen && (
                                <>
                                  {/* Transparent screen block to catch clicks and close the floating window */}
                                  <div 
                                    className="fixed inset-0 z-[60] cursor-default" 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setIsChatModeSheetOpen(false);
                                    }} 
                                    onTouchStart={(e) => {
                                      e.stopPropagation();
                                      setIsChatModeSheetOpen(false);
                                    }}
                                  />
                                  <motion.div
                                    variants={slideHorizontalVariants}
                                    initial="hidden"
                                    animate="visible"
                                    exit="exit"
                                    transition={{ type: "spring", stiffness: 350, damping: 26 }}
                                    className="absolute right-1 bottom-full mb-3 w-[290px] bg-[#070b1a]/95 border-2 border-[#00f3ff]/50 rounded-2xl p-4 backdrop-blur-xl z-[70] text-left select-none"
                                  >
                                    <div className="flex items-center gap-1.5 mb-2.5 border-b border-[#00f3ff]/20 pb-1.5">
                                      <Layers className="text-[#00f3ff] shrink-0" size={13} />
                                      <h3 className="text-[10px] font-bold text-[#00f3ff] font-mono uppercase tracking-widest">
                                        Choose Intelligence
                                      </h3>
                                    </div>
                                    <div className="space-y-1.5">
                                      {/* Lightning / Fast option */}
                                      <button
                                        onClick={() => {
                                          setActiveChatMode("Jarvis Lightning");
                                          setIsChatModeSheetOpen(false);
                                          const confirmMsg: Message = {
                                            id: Date.now().toString() + "-sysmode",
                                            sender: "jarvis",
                                            text: "⚡ [System Interface Protocol]: Jarvis Lightning online. Optimized for ultra-fast dialogue & instant responses.",
                                            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                          };
                                          setMessages(prev => [...prev, confirmMsg]);
                                        }}
                                        className={`w-full flex items-start gap-3 p-3 rounded-xl cursor-pointer text-left transition-all border ${
                                          activeChatMode === "Jarvis Lightning"
                                            ? "bg-[#00f3ff]/10 border-[#00f3ff]"
                                            : "bg-black/30 border-transparent hover:border-[#00f3ff]/20 hover:bg-black/45"
                                        }`}
                                      >
                                        <MessageSquare className={`shrink-0 mt-0.5 ${activeChatMode === "Jarvis Lightning" ? "text-[#00f3ff]" : "text-slate-400"}`} size={15} />
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center justify-between">
                                            <h4 className="text-[10px] font-bold text-slate-100 uppercase font-mono">JARVIS LIGHTNING</h4>
                                            <span className="text-[8px] font-mono px-1 py-0.2 bg-sky-950/60 text-sky-300 rounded border border-sky-800/40 font-black scale-90">SPEED</span>
                                          </div>
                                          <p className="text-[8px] text-slate-400 block mt-1 leading-tight font-mono">Fluid fast conversations and instant daily tasks.</p>
                                        </div>
                                      </button>

                                      {/* Expert / Deep Research option */}
                                      <button
                                        onClick={() => {
                                          setActiveChatMode("Jarvis Expert");
                                          setIsChatModeSheetOpen(false);
                                          const confirmMsg: Message = {
                                            id: Date.now().toString() + "-sysmode",
                                            sender: "jarvis",
                                            text: "🛡️ [System Interface Protocol]: Jarvis Expert core online. Activated deep reasoning, custom tools & analytical research.",
                                            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                          };
                                          setMessages(prev => [...prev, confirmMsg]);
                                        }}
                                        className={`w-full flex items-start gap-3 p-3 rounded-xl cursor-pointer text-left transition-all border ${
                                          activeChatMode === "Jarvis Expert"
                                            ? "bg-[#00f3ff]/10 border-[#00f3ff]"
                                            : "bg-black/30 border-transparent hover:border-[#00f3ff]/20 hover:bg-black/45"
                                        }`}
                                      >
                                        <Search className={`shrink-0 mt-0.5 ${activeChatMode === "Jarvis Expert" ? "text-[#00f3ff]" : "text-slate-400"}`} size={15} />
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center justify-between">
                                            <h4 className="text-[10px] font-bold text-slate-100 uppercase font-mono">JARVIS EXPERT</h4>
                                            <span className="text-[8px] font-mono px-1 py-0.2 bg-indigo-950/60 text-[#a3a1ff] rounded border border-indigo-800/40 font-black scale-90">PRO</span>
                                          </div>
                                          <p className="text-[8px] text-slate-400 block mt-1 leading-tight font-mono">Pro reasoning, custom tools & deep research breakdowns.</p>
                                        </div>
                                      </button>

                                      {/* Core option */}
                                      <button
                                        onClick={() => {
                                          setActiveChatMode("Jarvis Core");
                                          setIsChatModeSheetOpen(false);
                                          const confirmMsg: Message = {
                                            id: Date.now().toString() + "-sysmode",
                                            sender: "jarvis",
                                            text: "⚡ [System Interface Protocol]: Jarvis Core online. Ready for multipurpose intelligence, rich media, and master coordination.",
                                            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                                          };
                                          setMessages(prev => [...prev, confirmMsg]);
                                        }}
                                        className={`w-full flex items-start gap-3 p-3 rounded-xl cursor-pointer text-left transition-all border ${
                                          activeChatMode === "Jarvis Core"
                                            ? "bg-[#00f3ff]/10 border-[#00f3ff]"
                                            : "bg-black/30 border-transparent hover:border-[#00f3ff]/20 hover:bg-black/45"
                                        }`}
                                      >
                                        <Sparkles className={`shrink-0 mt-0.5 ${activeChatMode === "Jarvis Core" ? "text-[#00f3ff]" : "text-slate-400"}`} size={15} />
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center justify-between">
                                            <h4 className="text-[10px] font-bold text-slate-100 uppercase font-mono">JARVIS CORE</h4>
                                            <span className="text-[8px] font-mono px-1 py-0.2 bg-cyan-950/60 text-cyan-300 rounded border border-cyan-800/40 font-black scale-90">CORE</span>
                                          </div>
                                          <p className="text-[8px] text-slate-400 block mt-1 leading-tight font-mono">Expert scripts, smart analysis, and robust multimodal multitasking.</p>
                                        </div>
                                      </button>
                                    </div>
                                  </motion.div>
                                </>
                              )}
                            </AnimatePresence>

                            {/* === MULTIMEDIA STYLES CAROUSEL PANEL MATCHING THE USER'S ATTACHED VIDEOS === */}
                            {(activeChatTag === "image" || activeChatTag === "video") && (
                              <motion.div
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 12 }}
                                transition={{ duration: 0.3 }}
                                className="w-full mb-3 p-3 bg-black/60 border border-[#00f3ff]/15 rounded-2xl backdrop-blur-md text-left overflow-hidden relative select-none animate-in fade-in zoom-in-95 duration-300"
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-b border-white/5 pb-2 mb-2 px-1">
                                  <div>
                                    <h4 className="text-[11.5px] font-bold text-slate-100 flex items-center gap-1.5 font-sans">
                                      {activeChatTag === "image" && "🎨 টেম্পলেট ব্যবহার করে দেখুন অথবা চ্যাটে কোনও ছবির বিবরণ দিন"}
                                      {activeChatTag === "video" && "🎬 টেম্পলেট ব্যবহার করে দেখুন অথবা চ্যাটে কোনও ভিডিওর বিবরণ দিন"}
                                    </h4>
                                    <p className="text-[9.5px] text-slate-400 mt-0.5 sm:hidden">
                                      {activeChatTag === "image" && "Try a template or describe your image idea below"}
                                      {activeChatTag === "video" && "Try a template or describe your video loop below"}
                                    </p>
                                  </div>
                                  <span className="text-[8.5px] font-bold font-mono px-2 py-0.5 bg-[#00f3ff]/15 border border-[#00f3ff]/30 text-[#00f3ff] rounded-full uppercase tracking-wider scale-[95%] sm:scale-100">
                                    {activeChatTag === "image" && "IMAGEN 3.0 FAST"}
                                    {activeChatTag === "video" && "VEO 1.0 FAST PREVIEW"}
                                  </span>
                                </div>

                                {/* Horizontal scroll layout container */}
                                <div className="flex gap-2.5 overflow-x-auto pb-1.5 pt-0.5 scrollbar-thin scrollbar-thumb-zinc-855 scrollbar-track-transparent">
                                  {activeChatTag === "image" && [
                                    {
                                      name: "মনোক্রোম (Monochrome)",
                                      desc: "Elegant high-contrast B&W photography style",
                                      prompt: "A gorgeous monochrome fine art photo of a futuristic crystal structure resting on a desert, extreme detail, 8k",
                                      icon: "📷"
                                    },
                                    {
                                      name: "কালার ব্লক (Color Block)",
                                      desc: "Vibrant custom neon geometric color patterns",
                                      prompt: "A beautiful bold color blocking graphic painting of a mysterious cybernetic woman looking outwards, vibrant teal and magenta tones",
                                      icon: "🎨"
                                    },
                                    {
                                      name: "রানওয়ে (Runway)",
                                      desc: "High fashion cinematic editorial studio portrait",
                                      prompt: "A stunning editorial runway model studio portrait, wearing glowing holographic activewear, hyper-detailed, neon accents",
                                      icon: "👗"
                                    },
                                    {
                                      name: "রিসোগ্রাফ (Risograph)",
                                      desc: "Retro screenprint textured vintage look",
                                      prompt: "Organic risograph print design of a cozy high-tech treehouse nestled in a magic mechanical forest, beautiful textured grainy screenprint elements",
                                      icon: "📠"
                                    },
                                    {
                                      name: "টেকনিকালার (Technicolor)",
                                      desc: "Classic 1950s cinematic saturated tones",
                                      prompt: "A gorgeous 1950s technicolor film still of a space traveler disembarking onto a retro alien planet surface, rich primary colors, vintage celluloid grain",
                                      icon: "🎞️"
                                    },
                                    {
                                      name: "গথিক ক্রেজ (Gothic Craze)",
                                      desc: "Dark gothic fantasy architecture shadowplay",
                                      prompt: "A dramatic dark fantasy goth masterpiece, featuring an elaborate cathedral under a solar eclipse, moody lighting, ornate silver-plated details",
                                      icon: "🖤"
                                    }
                                  ].map((style, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => setInputText(style.prompt)}
                                      className="flex-shrink-0 w-[145px] hover:w-[155px] p-2.5 rounded-xl text-left bg-black/40 hover:bg-black/85 border border-[#00f3ff]/10 hover:border-[#00f3ff]/50 transition-all duration-300 relative overflow-hidden group cursor-pointer"
                                    >
                                      {/* Color background accent inside style cards */}
                                      <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-[#00f3ff] via-sky-500 to-transparent" />
                                      <div className="text-[17px] mb-1 group-hover:scale-125 transition-transform duration-300">{style.icon}</div>
                                      <div className="text-[9.5px] font-bold text-white block truncate mb-0.5">{style.name}</div>
                                      <div className="text-[7.5px] text-slate-400 leading-tight block break-words h-6 overflow-hidden line-clamp-2">{style.desc}</div>
                                    </button>
                                  ))}

                                  {activeChatTag === "video" && [
                                    {
                                      name: "কথা বলা পোষ্য (Speaking Pet)",
                                      desc: "Talking cartoon animal with comedy face expression",
                                      prompt: "Speaking pet, high definition 3d animated talking puppy dog on a sofa with funny comical facial expressions and head tilting, looking directly at user",
                                      icon: "🐶"
                                    },
                                    {
                                      name: "অ্যানিমে (Anime)",
                                      desc: "Stunning cinematic stroll anime studio look",
                                      prompt: "Two best friends walking along an aesthetic cherry blossom tree avenue, beautiful sunset warm gold glow, hand-drawn cinematic anime studio style animation",
                                      icon: "🌸"
                                    },
                                    {
                                      name: "৮-বিট অ্যাডভেঞ্চার (8-bit Adventure)",
                                      desc: "Retro pixel arcade sidescrolling action loop",
                                      prompt: "Retro 8-bit aventura style scrolling level, beautiful vaporwave pixel-art background loop, adventure gaming mechanics, futuristic synth sunset overview",
                                      icon: "🕹️"
                                    },
                                    {
                                      name: "সায়েন্স ফিকশন (Sci-Fi Cinematic)",
                                      desc: "Epic flying neon spaceships cyberpunk avenue",
                                      prompt: "Cinematic neon cyberpunk downtown boulevard, futuristic flying vehicles gliding smoothly between tall chrome towers, atmospheric rain reflections, sci-fi video loop",
                                      icon: "🛸"
                                    },
                                    {
                                      name: "ক্লেমেশন (Claymation)",
                                      desc: "Whimsical stop-motion detailed miniature journey",
                                      prompt: "Cute clay figures hiking through a vibrant fairy-tale moss garden, detailed high-fidelity stop-motion claymation texture and dynamic organic animation loop",
                                      icon: "🧸"
                                    }
                                  ].map((style, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => setInputText(style.prompt)}
                                      className="flex-shrink-0 w-[145px] hover:w-[155px] p-2.5 rounded-xl text-left bg-black/40 hover:bg-black/85 border border-[#00f3ff]/10 hover:border-[#00f3ff]/50 transition-all duration-300 relative overflow-hidden group cursor-pointer"
                                    >
                                      <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-rose-500 via-pink-400 to-transparent" />
                                      <div className="text-[17px] mb-1 group-hover:scale-125 transition-transform duration-300">{style.icon}</div>
                                      <div className="text-[9.5px] font-bold text-white block truncate mb-0.5">{style.name}</div>
                                      <div className="text-[7.5px] text-slate-400 leading-tight block break-words h-6 overflow-hidden line-clamp-2">{style.desc}</div>
                                    </button>
                                  ))}
                                </div>
                              </motion.div>
                            )}

                            {/* === SELECTED CHAT OPTION TAG === */}
                            {(activeChatTag === "image" || activeChatTag === "video") && (
                              <div className="flex items-center justify-between mx-2 mb-2 p-2 bg-black/60 border border-[#00f3ff]/25 rounded-2xl transition-all duration-300 animate-in fade-in slide-in-from-left-3">
                                <div className="flex items-center gap-2">
                                  {activeChatTag === "image" && (
                                    <>
                                      <div className="w-5 h-5 rounded-md bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-orange-400">
                                        <Sparkles size={11} />
                                      </div>
                                      <div>
                                        <span className="text-[10px] font-bold text-orange-400 uppercase tracking-wider font-sans">Fast Image Generation</span>
                                        <span className="hidden sm:inline-block text-[8px] text-zinc-500 ml-2 font-mono">Will resolve prompt as visual asset</span>
                                      </div>
                                    </>
                                  )}
                                  {activeChatTag === "video" && (
                                    <>
                                      <div className="w-5 h-5 rounded-md bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
                                        <Video size={11} />
                                      </div>
                                      <div>
                                        <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider font-sans">Video Generation</span>
                                        <span className="hidden sm:inline-block text-[8px] text-zinc-500 ml-2 font-mono">Will compile prompt to cinematic video loop</span>
                                      </div>
                                    </>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveChatTag(null)}
                                  className="p-1 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all cursor-pointer active:scale-90"
                                  title="Deselect Mode"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            )}

                             {/* Hidden File Input Elements for Attachments */}
                             <input
                               type="file"
                               ref={fileInputRef}
                               className="hidden"
                               onChange={handleFileUpload}
                               accept="*/*"
                             />
                             <input
                               type="file"
                               ref={imageInputRef}
                               className="hidden"
                               onChange={handleFileUpload}
                               accept="image/*"
                             />
                             <input
                               type="file"
                               ref={docInputRef}
                               className="hidden"
                               onChange={handleFileUpload}
                               accept="application/pdf,.doc,.docx,.txt,.csv,.json"
                             />
                             <input
                               type="file"
                               ref={cameraInputRef}
                               className="hidden"
                               onChange={handleFileUpload}
                               accept="image/*"
                               capture="environment"
                             />

                             {/* ChatGPT-style Floating Attachment Options Menu */}
                             <AttachmentSheet
                               isAttachmentSheetOpen={isAttachmentSheetOpen}
                               setIsAttachmentSheetOpen={setIsAttachmentSheetOpen}
                               cameraInputRef={cameraInputRef as React.RefObject<HTMLInputElement>}
                               imageInputRef={imageInputRef as React.RefObject<HTMLInputElement>}
                               docInputRef={docInputRef as React.RefObject<HTMLInputElement>}
                             />

                             {/* Jarvis Expert Thinking Mode Dropdown Menu */}
                             <AnimatePresence>
                               {isThinkingMenuOpen && activeChatMode === "Jarvis Expert" && (
                                 <>
                                   <motion.div
                                     initial={{ opacity: 0 }}
                                     animate={{ opacity: 1 }}
                                     exit={{ opacity: 0 }}
                                     transition={{ duration: 0.15 }}
                                     className="fixed inset-0 z-[90] bg-black/40 backdrop-blur-[2px] cursor-pointer"
                                     onClick={() => setIsThinkingMenuOpen(false)}
                                     onTouchStart={() => setIsThinkingMenuOpen(false)}
                                   />
                                   <motion.div
                                     initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                     animate={{ opacity: 1, y: 0, scale: 1 }}
                                     exit={{ opacity: 0, y: 8, scale: 0.95 }}
                                     transition={{ type: "spring", damping: 25, stiffness: 350 }}
                                     className="fixed bottom-[85px] left-3 sm:left-14 z-[100] w-[250px] sm:w-[270px] bg-[#070c1f]/95 border border-[#00f3ff]/30 rounded-2xl p-2.5 backdrop-blur-2xl select-none font-sans shadow-2xl shadow-[#00f3ff]/10"
                                   >
                                     <div className="flex items-center justify-between px-2 py-1 mb-1.5 border-b border-white/10">
                                       <div className="flex items-center gap-1.5">
                                         <Brain size={14} className="text-[#00f3ff]" />
                                         <span className="text-[11px] font-bold uppercase tracking-wider text-[#00f3ff]">
                                           Thinking Mode
                                         </span>
                                       </div>
                                       <span className="text-[9px] font-mono text-zinc-400 bg-white/5 px-1.5 py-0.5 rounded">
                                         Expert Only
                                       </span>
                                     </div>

                                     <div className="flex flex-col gap-1">
                                       {[
                                         {
                                           id: "low",
                                           name: "Low Thinking",
                                           desc: "Quick, concise reasoning for lighter logic",
                                           badge: "Speed",
                                           badgeColor: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
                                         },
                                         {
                                           id: "medium",
                                           name: "Medium Thinking",
                                           desc: "Balanced depth & reasoning steps",
                                           badge: "Balanced",
                                           badgeColor: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
                                         },
                                         {
                                           id: "high",
                                           name: "High Thinking",
                                           desc: "Deepest cognitive reasoning & architecture",
                                           badge: "Deep",
                                           badgeColor: "text-purple-400 bg-purple-500/10 border-purple-500/20",
                                         },
                                       ].map((item) => {
                                         const isSelected = expertThinkingLevel === item.id;
                                         return (
                                           <button
                                             key={item.id}
                                             type="button"
                                             onClick={() => {
                                               setExpertThinkingLevel(item.id as "low" | "medium" | "high");
                                               setIsThinkingMenuOpen(false);
                                             }}
                                             className={`flex items-start gap-2.5 w-full p-2 rounded-xl transition-all text-left cursor-pointer group active:scale-[0.98] ${
                                               isSelected
                                                 ? "bg-[#00f3ff]/15 border border-[#00f3ff]/40 shadow-sm shadow-[#00f3ff]/20"
                                                 : "hover:bg-white/5 border border-transparent"
                                             }`}
                                           >
                                             <div
                                               className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                                 isSelected
                                                   ? "border-[#00f3ff] bg-[#00f3ff]"
                                                   : "border-white/30 group-hover:border-white/60"
                                               }`}
                                             >
                                               {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-[#040816]" />}
                                             </div>
                                             <div className="flex-1 min-w-0">
                                               <div className="flex items-center justify-between gap-1">
                                                 <span
                                                   className={`text-xs font-semibold font-sans ${
                                                     isSelected
                                                       ? "text-[#00f3ff]"
                                                       : "text-slate-200 group-hover:text-white"
                                                   }`}
                                                 >
                                                   {item.name}
                                                 </span>
                                                 <span
                                                   className={`text-[9px] px-1.5 py-0.5 rounded-full font-mono border ${item.badgeColor}`}
                                                 >
                                                   {item.badge}
                                                 </span>
                                               </div>
                                               <p className="text-[10px] text-slate-400 leading-tight mt-0.5">
                                                 {item.desc}
                                               </p>
                                             </div>
                                           </button>
                                         );
                                       })}
                                     </div>
                                   </motion.div>
                                 </>
                               )}
                             </AnimatePresence>

                             {/* ChatGPT-style Floating Glass Input Container */}
                             <motion.div 
                               layoutId="live-mode-morph-container"
                               key="standard-composer"
                               onDragEnter={handleDragEnter}
                               onDragOver={handleDragOver}
                               onDragLeave={handleDragLeave}
                               onDrop={handleDrop}
                               className={`relative w-full liquid-glass-dock rounded-[28px] p-2 sm:p-2.5 transition-all duration-300 mb-0.5 ${isDraggingFile ? 'border-[#00f3ff] bg-[#00f3ff]/15 scale-[1.02]' : ''}`}
                               style={{ paddingBottom: "max(8px, env(safe-area-inset-bottom))" }}
                             >
                               {/* Edit Mode Ribbon */}
                               {isEditingMessageId && (
                                 <div className="flex items-center justify-between px-3 py-1.5 mb-2 bg-[#00f3ff]/10 border border-[#00f3ff]/20 rounded-xl">
                                   <div className="flex items-center gap-2 text-[#00f3ff]">
                                     <Edit3 size={14} />
                                     <span className="text-xs font-medium">Editing Message</span>
                                   </div>
                                   <button 
                                     onClick={() => {
                                       setIsEditingMessageId(null);
                                       setInputText("");
                                     }}
                                     className="p-1 hover:bg-[#00f3ff]/20 rounded-full transition-colors"
                                   >
                                     <X size={14} className="text-[#00f3ff]" />
                                   </button>
                                 </div>
                               )}
                               {isDraggingFile && (
                                 <div className="absolute inset-0 z-50 rounded-[28px] flex items-center justify-center bg-[#070c1f]/80 backdrop-blur-sm border-2 border-dashed border-[#00f3ff] pointer-events-none">
                                   <div className="flex flex-col items-center justify-center text-[#00f3ff] pointer-events-none">
                                     <Paperclip size={24} className="mb-2 animate-bounce" />
                                     <span className="font-bold text-sm">Drop file to attach</span>
                                   </div>
                                 </div>
                               )}
                               {/* Attachment Preview Chips */}
                               {attachmentItems.length > 0 && (
                                 <div className="flex flex-wrap gap-3 px-2 pt-1 pb-2 border-b border-white/10 mb-2 max-h-[110px] overflow-y-auto scrollbar-thin scrollbar-thumb-cyan-500/30">
                                   {attachmentItems.map((item) => {
                                     const isImg = item.type.startsWith("image/") || item.url.startsWith("data:image/");
                                     const isPdf = item.type.includes("pdf") || item.name.toLowerCase().endsWith(".pdf");
                                     const progress = driveUploadProgress[item.id];
                                     return (
                                       <div
                                         key={item.id}
                                         className="relative group animate-in fade-in zoom-in-95"
                                       >
                                         <div className="w-14 h-14 rounded-2xl bg-black/60 border border-white/10 overflow-hidden flex items-center justify-center relative">
                                           {isImg ? (
                                             <img
                                               src={item.url}
                                               alt={item.name}
                                               className="w-full h-full object-cover"
                                             />
                                           ) : isPdf ? (
                                             <div className="text-red-400 font-bold text-xs">
                                               PDF
                                             </div>
                                           ) : (
                                             <div className="text-cyan-400">
                                               <Paperclip size={18} />
                                             </div>
                                           )}
                                           
                                           {progress !== undefined && (
                                              <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center">
                                                <span className="text-[9px] font-bold text-[#00f3ff] mb-1">{progress}%</span>
                                                <div className="w-8 h-1 bg-white/20 rounded-full overflow-hidden">
                                                  <div className="h-full bg-[#00f3ff] transition-all duration-300" style={{ width: `${progress}%` }}></div>
                                                </div>
                                              </div>
                                           )}
                                           {item.isDriveSync && progress === undefined && (
                                              <div className="absolute bottom-0.5 right-0.5 bg-black/60 rounded-full p-0.5 backdrop-blur-sm">
                                                <svg viewBox="0 0 48 48" className="w-3 h-3">
                                                  <path fill="#FFC107" d="M17 7l6.5 11.5L17 30l-6.5-11.5z"></path>
                                                  <path fill="#1976D2" d="M30 30l6.5-11.5L43 30z"></path>
                                                  <path fill="#4CAF50" d="M17 30h13l-6.5 11.5z"></path>
                                                </svg>
                                              </div>
                                           )}
                                         </div>
                                         <button
                                           type="button"
                                           onClick={() => removeAttachmentItem(item.id)}
                                           className="absolute -top-2 -right-2 w-[22px] h-[22px] bg-[#1a1f36] border border-white/10 hover:bg-white/10 rounded-full flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
                                         >
                                           <X size={12} />
                                         </button>
                                       </div>
                                     );
                                   })}
                                 </div>
                               )}

                               <div className="flex items-center gap-2">
                                 {transcribeStatus !== 'idle' ? (
                                   /* Left Cancel (✕) Button replacing upload / plus button */
                                   <button
                                     type="button"
                                     onClick={() => cancelTranscribeRecord()}
                                     className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 transition-all shrink-0 cursor-pointer active:scale-95"
                                     title="Cancel recording"
                                   >
                                     <X size={20} strokeWidth={2.5} />
                                   </button>
                                 ) : (
                                   <React.Fragment>
                                     {/* Left Circular Plus Button */}
                                     <button
                                       type="button"
                                       onClick={() => {
                                         setIsAttachmentSheetOpen(!isAttachmentSheetOpen);
                                         setIsThinkingMenuOpen(false);
                                         setIsChatModeSheetOpen(false);
                                       }}
                                       className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-[#00f3ff] bg-white/5 hover:bg-[#00f3ff]/15 border border-white/10 hover:border-[#00f3ff]/40 transition-all shrink-0 cursor-pointer active:scale-95"
                                       title="Add attachment"
                                     >
                                       <Plus size={20} strokeWidth={2.5} />
                                     </button>

                                     {/* Jarvis Expert Thinking Mode Selector (Conditional) */}
                                     {activeChatMode === "Jarvis Expert" && (
                                       <button
                                         type="button"
                                         onClick={() => {
                                           setIsThinkingMenuOpen(!isThinkingMenuOpen);
                                           setIsAttachmentSheetOpen(false);
                                           setIsChatModeSheetOpen(false);
                                         }}
                                         className={`h-9 sm:h-10 px-2.5 rounded-full flex items-center gap-1.5 text-xs font-medium font-sans border transition-all shrink-0 cursor-pointer active:scale-95 animate-in fade-in zoom-in-95 duration-200 ${
                                           isThinkingMenuOpen
                                             ? "text-[#00f3ff] bg-[#00f3ff]/20 border-[#00f3ff] shadow-[0_0_12px_rgba(0,243,255,0.3)]"
                                             : "text-[#00f3ff] bg-white/5 hover:bg-[#00f3ff]/15 border-white/10 hover:border-[#00f3ff]/40"
                                         }`}
                                         title="Select Thinking Mode (Low, Medium, High)"
                                       >
                                         <Brain size={16} className="text-[#00f3ff] shrink-0" />
                                         <span className="capitalize font-semibold text-[11px] sm:text-xs">
                                           {expertThinkingLevel}
                                         </span>
                                       </button>
                                     )}
                                   </React.Fragment>
                                 )}

                                 {/* Transcribe Mode UI */}
                                 {transcribeStatus !== 'idle' ? (
                                   <React.Fragment>
                                     {/* Center Wavebars or Status */}
                                     <div
                                       className="flex-1 flex items-center justify-end overflow-hidden h-10 px-2 select-none"
                                       style={{
                                         WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 28px, black 100%)',
                                         maskImage: 'linear-gradient(to right, transparent 0%, black 28px, black 100%)'
                                       }}
                                     >
                                       {transcribeStatus === 'recording' ? (
                                         <div className="flex items-center gap-[3px] justify-end w-full overflow-hidden">
                                           {transcribeAudioLevels.map((level, i) => {
                                             const isSpeaking = level > 5;
                                             return (
                                               <div
                                                 key={i}
                                                 className={`rounded-full shrink-0 transition-all duration-75 ${
                                                   isSpeaking ? 'bg-white w-[3.5px]' : 'bg-[#666c7a] w-[3px]'
                                                 }`}
                                                 style={{
                                                   height: `${level}px`,
                                                   minHeight: '3px'
                                                 }}
                                               />
                                             );
                                           })}
                                         </div>
                                       ) : (
                                         <div className="flex items-center gap-2.5 text-slate-200 font-sans text-sm tracking-wide animate-pulse">
                                           <Loader2 size={16} className="animate-spin text-slate-300" />
                                           <span>Transcribing...</span>
                                         </div>
                                       )}
                                     </div>

                                     {/* Right Controls: Stop Button & Send Button */}
                                     <div className="flex items-center gap-2 shrink-0">
                                       {/* Stop Button */}
                                       <button
                                         type="button"
                                         onClick={() => stopTranscribeRecord(false)}
                                         disabled={transcribeStatus === 'transcribing'}
                                         className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[#282a2e] hover:bg-[#34373d] flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                                           transcribeStatus === 'transcribing' ? 'opacity-30 pointer-events-none' : ''
                                         }`}
                                         title="Stop recording"
                                       >
                                         <div className="w-3.5 h-3.5 bg-[#e2e8f0] rounded-[2.5px]" />
                                       </button>

                                       {/* Send Button */}
                                       <button
                                         type="button"
                                         onClick={() => stopTranscribeRecord(true)}
                                         disabled={transcribeStatus === 'transcribing'}
                                         className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white flex items-center justify-center transition-all cursor-pointer shadow-sm active:scale-95 ${
                                           transcribeStatus === 'transcribing' ? 'bg-[#2563eb]/40 opacity-40 pointer-events-none' : ''
                                         }`}
                                         title="Stop & Send"
                                       >
                                         <ArrowUp size={20} strokeWidth={2.5} />
                                       </button>
                                     </div>
                                   </React.Fragment>
                                 ) : (
                                   <React.Fragment>
                                     {/* Center Auto-growing Textarea */}
                                     <TextareaAutosize
                                       ref={textareaRef as any}
                                       placeholder={t("askJarvis")}
                                       value={inputText}
                                       onChange={(e) => setInputText(e.target.value)}
                                       onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) {
                                           e.preventDefault();
                                           handleSendMessage();
                                         }
                                       }}
                                       minRows={1}
                                       maxRows={6}
                                       className="flex-1 bg-transparent border-none outline-none resize-none text-slate-100 placeholder-slate-400 text-sm font-sans px-2.5 py-2 min-h-[36px] max-h-[160px] overflow-y-auto leading-5 scrollbar-thin scrollbar-thumb-cyan-500/20"
                                     />

                                     {/* Right Controls */}
                                     <div className="flex items-center gap-1.5 shrink-0 mb-0.5">
                                       {/* Mic Button: Click to Transcribe */}
                                       <motion.button
                                         key="mic-btn"
                                         initial={{ scale: 0.8, opacity: 0 }}
                                         animate={{ scale: 1, opacity: 1 }}
                                         transition={{ type: "spring", stiffness: 400, damping: 25 }}
                                         whileHover={{ scale: 1.05 }}
                                         whileTap={{ scale: 0.94 }}
                                         onClick={() => startTranscribeRecord()}
                                         className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center cursor-pointer will-change-transform relative text-[#00f3ff] bg-white/5 hover:bg-[#00f3ff]/15 border border-white/10 hover:border-[#00f3ff]/40"
                                         title="Tap to speak"
                                       >
                                         <Mic size={20} strokeWidth={2} />
                                       </motion.button>

                                       {/* Dynamic Second Button: Send Button during typing, Live Mode when input is empty */}
                                       <AnimatePresence mode="wait">
                                         {(inputText.trim() !== "" || attachmentItems.length > 0 || !!attachedFile) ? (
                                           <motion.button
                                             key="send-btn"
                                             initial={{ scale: 0.8, opacity: 0 }}
                                             animate={{ scale: 1, opacity: 1 }}
                                             exit={{ scale: 0.8, opacity: 0 }}
                                             transition={{ type: "spring", stiffness: 400, damping: 25 }}
                                             whileHover={{ scale: 1.05 }}
                                             whileTap={{ scale: 0.94 }}
                                             onClick={() => handleSendMessage()}
                                             className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#00f3ff] text-[#040816] hover:bg-[#33f5ff] flex items-center justify-center cursor-pointer will-change-transform"
                                             title="Send message"
                                           >
                                             <ArrowUp size={20} strokeWidth={2.5} />
                                           </motion.button>
                                         ) : (
                                           <motion.button
                                             key="live-btn"
                                             initial={{ scale: 0.8, opacity: 0 }}
                                             animate={{ scale: 1, opacity: 1 }}
                                             exit={{ scale: 0.8, opacity: 0 }}
                                             transition={{ type: "spring", stiffness: 400, damping: 25 }}
                                             whileHover={{ scale: 1.05 }}
                                             whileTap={{ scale: 0.94 }}
                                             onClick={() => {
                                               setCurrentScreen("live");
                                             }}
                                             className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-[#00f3ff] bg-white/5 hover:bg-[#00f3ff]/15 border border-white/10 hover:border-[#00f3ff]/40 shrink-0 cursor-pointer will-change-transform"
                                             title="Engage Live Mode"
                                           >
                                             <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current" strokeWidth="2.5" strokeLinecap="round">
                                               <path d="M4 12v0M8 9v6M12 5v14M16 8v8M20 12v0" />
                                             </svg>
                                           </motion.button>
                                         )}
                                       </AnimatePresence>
                                     </div>
                                   </React.Fragment>
                                 )}
                               </div>
                             </motion.div>
                           </div>
                         </div>
                       </div>
                     </motion.div>
                   )}



                   {/* SCREEN 2: MENU & SETTINGS SCREEN (Screenshot 3 / Settings Hub clone) */}
                   {currentScreen === "menu" && (
                     <motion.div
                       key="screen-2-menu"
                       variants={pageVariants}
                      initial="hidden"
                       animate="visible"
                       exit="exit"
                       transition={{ duration: 0.35, ease: "easeOut" }}
                       className="absolute inset-0 flex flex-col pt-1.5 px-4 pb-4 overflow-hidden transform-gpu"
                       style={{ willChange: "transform, opacity, filter" }}
                     >
                       {/* Sub-header inside glass container */}
                       {menuSubpage !== "index" && (
                         <div className="flex justify-between items-center pb-2.5 shrink-0 select-none">
                          <motion.div layoutId="left-action-button-container" className="flex items-center gap-2">
                            <motion.button
                              type="button"
                              whileHover={{ scale: 1.08, y: -0.5 }}
                              whileTap={{ scale: 0.92 }}
                              onClick={() => {
                                if (menuSubpage === "memories" && memoriesSubView === "saved") {
                                  setMemoriesSubView("main");
                                } else if (menuSubpage === "history") {
                                  setCurrentScreen("homepage");
                                } else {
                                  navigateMenu("index");
                                }
                              }}
                              className="w-9 h-9 rounded-full border border-white/10 bg-white/5 text-white hover:bg-white/10 hover:border-white/20 transition-all cursor-pointer outline-none flex items-center justify-center shrink-0"
                            >
                              <ChevronRight size={15} className="rotate-180" />
                            </motion.button>
                          </motion.div>
                          
                          <motion.div layoutId="center-screen-label-hub" className="text-center flex-1 min-w-0">
                            <motion.h2 layoutId="shared-main-headline-text" className="text-xs font-black tracking-widest font-mono uppercase text-white filter truncate px-2">
                              {menuSubpage === "api" ? t("apiKeyConfig") : 
                               menuSubpage === "personalization" ? t("personalizationTitle") : 
                               menuSubpage === "memories" ? (memoriesSubView === "main" ? t("memoryTitle") : "SAVED MEMORIES") : 
                               menuSubpage === "about" ? t("aboutTitle") : 
                               menuSubpage === "connectivity" ? t("connectivityTitle") : 
                               menuSubpage === "appearance-theme" ? t("appearanceTitle") :
                               menuSubpage === "button-color" ? t("buttonColorTitle") :
                               menuSubpage === "general" ? t("generalHeader") :
                               menuSubpage === "voice" ? t("voiceTitle") :
                               menuSubpage === "storage" ? t("storageTitle") :
                               menuSubpage === "profile-manage" ? "EDIT PROFILE" :
                               t("chatHistoryTitle")}
                            </motion.h2>
                          </motion.div>

                          <motion.div layoutId="right-status-action-container" className="flex items-center gap-1.5 shrink-0">
                            {menuSubpage === "voice" ? (
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.08 }}
                                whileTap={{ scale: 0.92 }}
                                onClick={async () => {
                                  setVoiceSaveStatus("saving");
                                  




                                  
                                  const bKey = (gmail || "").trim() || username;
                                  if (bKey) {
                                    try {
                                      await Promise.race([
                                        syncUserProfileToCloud(bKey, {
                                          googleVoiceName,
                                          selectedVoiceName, setSelectedVoiceName,
                                          voiceEngine,
                                          voiceRate,
                                          voicePitch,
                                          voiceLanguage,
                                        }),
                                        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 2000))
                                      ]);
                                      setVoiceSaveStatus("saved");
                                      setTimeout(() => {
                                        setVoiceSaveStatus("idle");
                                        navigateMenu("index");
                                      }, 1000);
                                    } catch (err) {
                                      console.warn("Voice update timeout:", err);
                                      setVoiceSaveStatus("saved");
                                      setTimeout(() => {
                                        setVoiceSaveStatus("idle");
                                        navigateMenu("index");
                                      }, 1000);
                                    }
                                  } else {
                                    setVoiceSaveStatus("saved");
                                    setTimeout(() => {
                                      setVoiceSaveStatus("idle");
                                      navigateMenu("index");
                                    }, 1000);
                                  }
                                }}
                                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer outline-none shadow-sm ${
                                  voiceSaveStatus === "saved" 
                                    ? "bg-emerald-500 text-white" 
                                    : voiceSaveStatus === "saving"
                                    ? "bg-amber-500 text-white animate-pulse"
                                    : "bg-[#00f3ff] text-slate-950 hover:bg-[#33f5ff] hover:scale-105 active:scale-95"
                                }`}
                                title="Save Voice Configuration"
                              >
                                {voiceSaveStatus === "saving" ? (
                                  <Loader2 size={15} className="animate-spin will-change-transform" />
                                ) : (
                                  <Check size={16} strokeWidth={3} />
                                )}
                              </motion.button>
                            ) : menuSubpage === "api" ? (
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.08 }}
                                whileTap={{ scale: 0.92 }}
                                disabled={apiKeySaveStatus === "saving"}
                                onClick={async () => {
                                  setApiKeySaveStatus("saving");
                                  
                                  const activeKey = (geminiKey || "").trim();
                                  geminiKeyRef.current = activeKey;

                                  // 1. Immediately cache in localStorage
                                  try {
                                    if (activeKey) {
                                      localStorage.setItem("jarvis_gemini_key", activeKey);
                                    } else {
                                      localStorage.removeItem("jarvis_gemini_key");
                                    }
                                  } catch (_) {}
                                  
                                  // 2. Sync to Cloud Firestore profile
                                  const bKey = (gmail || "").trim() || username || auth?.currentUser?.email || auth?.currentUser?.uid || "user";
                                  try {
                                    await syncUserProfileToCloud(bKey, {
                                      geminiKey: activeKey,
                                      geminiKeyPoolStr: JSON.stringify(activeKey ? [activeKey] : []),
                                      explicitClearGeminiKey: activeKey === ""
                                    });
                                    setApiKeySaveStatus("saved");
                                    showToast("✓ API Key successfully saved!");
                                    setTimeout(() => {
                                      setApiKeySaveStatus("idle");
                                      navigateMenu("index");
                                    }, 400);
                                  } catch (err: any) {
                                    console.warn("Firebase API Key update error:", err);
                                    const errMsg = err?.message || "";
                                    if (errMsg.includes("USER_NOT_AUTHENTICATED")) {
                                      showToast("✓ API Key saved locally! (Sign in to sync to cloud)");
                                    } else {
                                      showToast("✓ API Key saved locally");
                                    }
                                    setApiKeySaveStatus("saved");
                                    setTimeout(() => {
                                      setApiKeySaveStatus("idle");
                                      navigateMenu("index");
                                    }, 400);
                                  }
                                }}
                                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer outline-none shadow-sm ${
                                  apiKeySaveStatus === "saved" 
                                    ? "bg-emerald-500 text-white" 
                                    : apiKeySaveStatus === "saving"
                                    ? "bg-amber-500 text-white animate-pulse"
                                    : "bg-[#00f3ff] text-slate-950 hover:bg-[#33f5ff] hover:scale-105 active:scale-95"
                                }`}
                                title="Save API Key & Return"
                              >
                                {apiKeySaveStatus === "saving" ? (
                                  <Loader2 size={15} className="animate-spin will-change-transform" />
                                ) : (
                                  <Check size={16} strokeWidth={3} />
                                )}
                              </motion.button>
                            ) : menuSubpage === "history" ? (
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={() => navigateMenu("index")}
                                className="p-2 rounded-xl border border-white/10 bg-white/5 text-white hover:bg-white/10 hover:border-white/20 transition-all cursor-pointer outline-none flex items-center justify-center"
                                title="Settings"
                              >
                                <Settings size={15} />
                              </motion.button>
                            ) : menuSubpage === "profile-manage" ? (
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.08 }}
                                whileTap={{ scale: 0.92 }}
                                onClick={() => {
                                    if (!tempProfileName.trim()) {
                                      showToast("Name field cannot be empty.");
                                      return;
                                    }
                                    const nextName = tempProfileName.trim();
                                    
                                    setUsername(nextName);

                                    
                                    // Generate suitable initials
                                    const initials = nextName.split(" ").map(w => w.charAt(0)).join("").substring(0, 2);
                                    setAvatarInitials(initials || nextName.charAt(0));
                                    

                                    // Direct update to Firebase Auth's displayName
                                    updateAuthDisplayName(nextName).then(() => {
                                      console.log("Profile displayName updated in Firebase Auth successfully.");
                                    }).catch((err) => {
                                      console.warn("Firebase Auth profile updater experienced:", err);
                                    });
                                    // Direct synchronous update to Firestore cloud profile
                                    const backupKey = (gmail || "").trim() || nextName;
                                    const shouldSync = (googleUser !== null) || backupEnabled;
                                    if (shouldSync && backupKey) {
                                      syncUserProfileToCloud(backupKey, {
                                        gmail,
                                        dateOfBirth,
                                        backupEnabled,
                                        avatarInitials: initials || nextName.charAt(0),
                                        avatarImage,
                                        jarvisTone,
                                        selectedVoiceName, setSelectedVoiceName,
                                        googleVoiceName,
                                        voiceRate,
                                        voicePitch,
                                        textLanguage,
                                        voiceLanguage,
                                        connectedAppsStr: JSON.stringify(connectedApps),
                                        profile: {
                                          name: nextName,
                                          email: gmail || auth.currentUser?.email || ""
                                        },
                                        geminiKey,
                                        geminiKeyPoolStr: JSON.stringify(geminiKey ? [geminiKey] : []),
                                        appTheme,
                                        jarvisVolumePreset,
                                        voiceEngine,
                                        baseStyleTone,
                                        isFastAnswers,
                                        customInstructions,
                                        isReferenceMemories,
                                        isReferenceHistory,
                                        nicknameMemory,
                                        occupationMemory,
                                        moreAboutUser,
                                      }).then(() => {
                                        console.log("Firestore cloud profile updated synchronously with saved custom name.");
                                      }).catch((err) => {
                                        console.warn("Firestore cloud profile upgrade experienced:", err);
                                      });
                                    }
                                    
                                    navigateMenu("index");
                                }}
                                className="w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer outline-none shadow-sm bg-[#00f3ff] text-slate-950 hover:bg-[#33f5ff] hover:scale-105 active:scale-95"
                                title="Save Profile"
                              >
                                <Check size={16} strokeWidth={3} />
                              </motion.button>
                            ) : menuSubpage === "personalization" ? (
                              <motion.button
                                type="button"
                                whileHover={{ scale: 1.08 }}
                                whileTap={{ scale: 0.92 }}
                                onClick={async () => {
                                  const uid = auth?.currentUser?.uid || 'guest';
                                  // 1. Immediately cache all personalization values to localStorage
                                  try {
                                    localStorage.setItem(`jarvis_nickname_memory_${uid}`, nicknameMemory);
                                    localStorage.setItem("jarvis_nickname_memory", nicknameMemory);
                                    localStorage.setItem(`jarvis_occupation_memory_${uid}`, occupationMemory);
                                    localStorage.setItem("jarvis_occupation_memory", occupationMemory);
                                    localStorage.setItem(`jarvis_more_about_user_${uid}`, moreAboutUser);
                                    localStorage.setItem("jarvis_more_about_user", moreAboutUser);
                                    localStorage.setItem(`jarvis_base_style_tone_${uid}`, baseStyleTone);
                                    localStorage.setItem("jarvis_base_style_tone", baseStyleTone);
                                    localStorage.setItem(`jarvis_custom_instructions_${uid}`, customInstructions);
                                    localStorage.setItem("jarvis_custom_instructions", customInstructions);
                                    localStorage.setItem(`jarvis_fast_answers_${uid}`, String(isFastAnswers));
                                    localStorage.setItem("jarvis_fast_answers", String(isFastAnswers));
                                    localStorage.setItem(`jarvis_ref_memories_${uid}`, String(isReferenceMemories));
                                    localStorage.setItem("jarvis_ref_memories", String(isReferenceMemories));
                                    localStorage.setItem(`jarvis_ref_history_${uid}`, String(isReferenceHistory));
                                    localStorage.setItem("jarvis_ref_history", String(isReferenceHistory));
                                  } catch (_) {}

                                  // 2. Persist to Firestore cloud profile
                                  try {
                                    const backupKey = (gmail || "").trim() || username || auth?.currentUser?.email || auth?.currentUser?.uid || "user";
                                    await syncUserProfileToCloud(backupKey, {
                                      baseStyleTone,
                                      isFastAnswers,
                                      customInstructions,
                                      nicknameMemory,
                                      occupationMemory,
                                      moreAboutUser,
                                      isReferenceMemories,
                                      isReferenceHistory,
                                    });
                                    showToast("✓ Personalization preferences secured to Firestore");
                                  } catch (e) {
                                    console.warn("Cloud sync error for personalization:", e);
                                    showToast("✓ Personalization preferences updated locally");
                                  }
                                  navigateMenu("index");
                                }}
                                className="w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer outline-none shadow-sm bg-[#00f3ff] text-slate-950 hover:bg-[#33f5ff] hover:scale-105 active:scale-95 "
                                title="Save Personalization"
                              >
                                <Check size={16} strokeWidth={3} />
                              </motion.button>
                            ) : (menuSubpage === "memories" && memoriesSubView === "saved") ? (
                                  <motion.button
                                    type="button"
                                    whileHover={{ scale: 1.08 }}
                                    whileTap={{ scale: 0.92 }}
                                    onClick={() => setIsMemoryInfoOpen(!isMemoryInfoOpen)}
                                    className="w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer outline-none shadow-sm bg-[#00f3ff]/20 text-[#00f3ff] hover:bg-[#00f3ff]/40 border border-[#00f3ff]/30"
                                  >
                                    <Info size={16} />
                                  </motion.button>
                            ) : (menuSubpage === "memories" && memoriesSubView === "main") ? (
                                  <motion.button
                                    type="button"
                                    whileHover={{ scale: 1.08 }}
                                    whileTap={{ scale: 0.92 }}
                                    onClick={async () => {
                                      const uid = auth?.currentUser?.uid || 'guest';
                                      try {
                                        localStorage.setItem(`jarvis_nickname_memory_${uid}`, nicknameMemory);
                                        localStorage.setItem("jarvis_nickname_memory", nicknameMemory);
                                        localStorage.setItem(`jarvis_occupation_memory_${uid}`, occupationMemory);
                                        localStorage.setItem("jarvis_occupation_memory", occupationMemory);
                                        localStorage.setItem(`jarvis_more_about_user_${uid}`, moreAboutUser);
                                        localStorage.setItem("jarvis_more_about_user", moreAboutUser);
                                        localStorage.setItem(`jarvis_ref_memories_${uid}`, String(isReferenceMemories));
                                        localStorage.setItem("jarvis_ref_memories", String(isReferenceMemories));
                                        localStorage.setItem(`jarvis_ref_history_${uid}`, String(isReferenceHistory));
                                        localStorage.setItem("jarvis_ref_history", String(isReferenceHistory));
                                      } catch (_) {}

                                      try {
                                        const backupKey = (gmail || "").trim() || username || auth?.currentUser?.email || auth?.currentUser?.uid || "user";
                                        await syncUserProfileToCloud(backupKey, {
                                          nicknameMemory,
                                          occupationMemory,
                                          moreAboutUser,
                                          isReferenceMemories,
                                          isReferenceHistory,
                                          baseStyleTone,
                                          customInstructions,
                                          isFastAnswers
                                        });
                                        showToast("✓ Memory preferences saved to Firestore");
                                      } catch (e) {
                                        console.warn("Cloud sync error for memories:", e);
                                        showToast("✓ Memory preferences updated locally");
                                      }
                                      
                                      navigateMenu("index");
                                    }}
                                    className="w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer outline-none shadow-sm bg-[#00f3ff] text-slate-950 hover:bg-[#33f5ff] hover:scale-105 active:scale-95"
                                    title="Save changes"
                                  >
                                    <Check size={16} strokeWidth={3} />
                                  </motion.button>
                            ) : (
                              <div className="w-9 h-9 shrink-0 flex items-center justify-center pointer-events-none" />
                            )}
                          </motion.div>
                        </div>
                      )}

                      <div className="flex-1 overflow-hidden relative flex flex-col w-full">
                        <AnimatePresence custom={pageDirection} mode="wait">
                          {/* SUB-PAGE 1: INDEX MENU */}
                          {menuSubpage === "index" && (
                            <motion.div
                              key="index"
                              className="flex-1 flex flex-col overflow-y-auto mt-0.5 space-y-3.5 pr-1 scrollbar-none pb-6 transform-gpu"
                              variants={settingsContainerVariants}
                              initial="hidden"
                              animate="visible"
                              exit="hidden"
                            >
                              {/* Dedicated Top Action Row with a simple Back Button symbol on the top left */}
                              <motion.div variants={settingsItemVariants} className="flex items-center justify-between pb-1 select-none shrink-0">
                                <motion.button
                                  type="button"
                                  whileHover={{ scale: 1.08 }}
                                  whileTap={{ scale: 0.92 }}
                                  onClick={() => setCurrentScreen("homepage")}
                                  className="w-9 h-9 rounded-full border border-white/10 bg-white/5 text-white hover:bg-white/10 hover:border-white/20 transition-all cursor-pointer outline-none flex items-center justify-center font-bold"
                                  title="Back"
                                >
                                  <ArrowLeft size={18} />
                                </motion.button>
                                <div />
                              </motion.div>

                              {/* Round profile picture independent from any box container matching screenshot 3 */}
                              <motion.div variants={settingsItemVariants} className="flex flex-col items-center justify-center text-center pt-0 pb-2 select-none -mt-10">
                                <motion.div 
                                  whileHover={{ scale: 1.05 }}
                                  whileTap={{ scale: 0.95 }}
                                  onClick={() => navigateMenu("profile-manage")}
                                  className="relative group shrink-0 cursor-pointer transition-all duration-200"
                                  title="Edit profile settings"
                                >
                                  {/* Outer elegant glow/shadow around independent profile pic */}
                                  
                                  {/* Elegant round avatar - made smaller */}
                                  <div className="relative w-16 h-16 rounded-full bg-[#050c1e] border-2 border-white/10 flex items-center justify-center font-black text-white text-xl uppercase overflow-hidden">
                                    {avatarImage ? (
                                      <img src={avatarImage} alt="Profile Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                    ) : (
                                      avatarInitials || username.charAt(0) || "U"
                                    )}
                                  </div>

                                  {/* Small edit pencil button overlay tucked at the bottom right */}
                                  <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#1e1e24] text-white flex items-center justify-center border border-slate-700/80 hover:bg-slate-800 transition-all">
                                    <Pencil size={10} className="text-white" />
                                  </div>
                                </motion.div>
                                {/* User's name shown directly below the independent profile picture */}
                                <div className="mt-1.5 text-base font-bold text-white tracking-wide font-sans">
                                  {username}
                                </div>
                              </motion.div>

                              {/* Redesigned Menu Options split into gorgeous functional groups */}
                              <div className="space-y-4">
                                {/* CATEGORY 1: MY JARVIS */}
                                <motion.div variants={settingsItemVariants}>
                                  <h4 className="text-xs font-bold tracking-wider font-sans text-white uppercase mb-2 ml-1">
                                    {t("myJarvisCategory")}
                                  </h4>
                                  <div className="liquid-glass rounded-2xl overflow-hidden divide-y divide-white/10">
                                    {[
                                      { id: "personalization", label: t("personalizationLabel"), sub: "Adjust voice parameters and interaction accent", icon: Sliders, action: () => navigateMenu("personalization") },
                                      { id: "memories", label: t("memoryLabel"), sub: "Inject core memories, toggle persistence and facts", icon: Brain, action: () => navigateMenu("memories") },
                                      { id: "connectivity", label: t("connectivityLabel"), sub: "Manage online cloud synchronization & active channels", icon: Globe, action: () => navigateMenu("connectivity") },
                                    ].map((item, idx) => {
                                      const Icon = item.icon || Settings;
                                      return (
                                        <motion.button
                                          key={idx}
                                          type="button"
                                          whileTap={{ scale: 0.98 }}
                                          onClick={item.action}
                                          className="w-full text-left p-3.5 hover:bg-white/5 text-slate-100 hover:text-white transition-all cursor-pointer flex items-center justify-between group active:bg-white/5"
                                        >
                                          <div className="flex items-center gap-3">
                                            <div className="text-[#00f3ff] group-hover:text-cyan-300 group-hover:scale-110 transition-all shrink-0 flex items-center justify-center w-6 ml-0.5">
                                              <Icon size={18} />
                                            </div>
                                            <div>
                                              <div className="text-xs font-bold font-mono tracking-wide">{item.label}</div>
                                            </div>
                                          </div>
                                          <ChevronRight size={14} className="text-slate-500 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                                        </motion.button>
                                      );
                                    })}
                                  </div>
                                </motion.div>

                                {/* CATEGORY 2: SYSTEM CONFIGURATIONS */}
                                <motion.div variants={settingsItemVariants}>
                                  <h4 className="text-xs font-bold tracking-wider font-sans text-white uppercase mb-2 ml-1">
                                    {t("systemConfigsCategory")}
                                  </h4>
                                  <div className="liquid-glass rounded-2xl overflow-hidden divide-y divide-white/10">
                                    {[
                                      { id: "appearance-theme", label: t("appearanceLabel"), sub: "Customize visual skin, layout themes, and aesthetics", icon: Palette, action: () => navigateMenu("appearance-theme") },
                                      { id: "button-color", label: t("buttonColorLabel"), sub: "Choose system accent, active triggers", icon: Sparkles, action: () => navigateMenu("button-color") },
                                      { id: "general", label: t("generalLabel"), sub: "Adjust general user profile, basic preferences and interface modes", icon: Settings, action: () => navigateMenu("general") },
                                      { id: "voice", label: t("voiceLabel"), sub: "Configure active text-to-speech engine, pitch, and speech rates", icon: Volume2, action: () => navigateMenu("voice") },
                                      { id: "api", label: t("jarvisHeartLabel"), sub: "Secure Gemini API key pool & runtime parameters", icon: Lock, action: () => navigateMenu("api") },
                                      { id: "storage", label: t("storageLabel"), sub: "Manage active file backups and view database storage quota", icon: HardDrive, action: () => navigateMenu("storage") },
                                      { id: "about", label: t("aboutLabel"), sub: "Technical specifications, version logs and credits", icon: Info, action: () => navigateMenu("about") },
                                    ].map((item, idx) => {
                                      const Icon = item.icon || Settings;
                                      return (
                                        <motion.button
                                          key={idx}
                                          type="button"
                                          whileTap={{ scale: 0.98 }}
                                          onClick={item.action}
                                          className="w-full text-left p-3.5 hover:bg-white/5 text-slate-100 hover:text-white transition-all cursor-pointer flex items-center justify-between group active:bg-white/5"
                                        >
                                          <div className="flex items-center gap-3">
                                            <div className="text-[#00f3ff] group-hover:text-cyan-300 group-hover:scale-110 transition-all shrink-0 flex items-center justify-center w-6 ml-0.5">
                                              <Icon size={18} />
                                            </div>
                                            <div>
                                              <div className="text-xs font-bold font-mono tracking-wide">{item.label}</div>
                                            </div>
                                          </div>
                                          <ChevronRight size={14} className="text-slate-500 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                                        </motion.button>
                                      );
                                    })}
                                  </div>
                                </motion.div>

                                {/* CATEGORY 3: TERMINAL SESSION */}
                                <motion.div variants={settingsItemVariants}>
                                  <h4 className="text-xs font-bold tracking-wider font-sans text-red-500/90 uppercase mb-2 ml-1">
                                    {t("terminalSessionCategory")}
                                  </h4>
                                  <div className="bg-slate-900/35 border border-red-500/20 rounded-2xl overflow-hidden">
                                    <motion.button
                                      type="button"
                                      whileTap={{ scale: 0.98 }}
                                      onClick={() => setIsLogoutModalOpen(true)}
                                      className="w-full text-left p-3.5 hover:bg-red-500/5 text-slate-100 hover:text-white transition-all cursor-pointer flex items-center justify-between group active:bg-red-500/10"
                                    >
                                      <div className="flex items-center gap-3">
                                        <div className="text-red-400 group-hover:text-red-300 group-hover:scale-110 transition-all shrink-0 flex items-center justify-center w-6 ml-0.5">
                                          <LogOut size={18} />
                                        </div>
                                        <div>
                                          <div className="text-xs font-bold font-mono tracking-wide">{t("logoutLabel")}</div>
                                        </div>
                                      </div>
                                      <ChevronRight size={14} className="text-slate-500 group-hover:text-red-500 group-hover:translate-x-0.5 transition-all" />
                                    </motion.button>
                                  </div>
                                </motion.div>
                              </div>
                            </motion.div>
                          )}

                        {/* SUB-PAGE 2: SECURE API GATEWAY */}
                        {menuSubpage === "api" && (
  <motion.div
    key="api"
    className="flex-1 overflow-y-auto mt-4 space-y-6 pr-1 scrollbar-none pb-4 transform-gpu"
    style={{ willChange: "transform, opacity" }}
    variants={pageVariants}
    custom={pageDirection}
    initial="hidden"
    animate="visible"
    exit="exit"
  >
    <div className="space-y-6 animate-in fade-in slide-in-from-left-4 duration-500">
        {/* Single Gemini API Key Management */}
        <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg space-y-4 transition-all">
          <div className="flex items-center justify-between">
            <div className="text-[14px] font-bold tracking-wider font-mono text-white uppercase block">
              <span className="flex items-center gap-2">
                <Lock size={14} className="text-[#00f3ff]" />
                Gemini API Key
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-cyan-400 font-mono font-bold bg-cyan-500/10 px-2.5 py-1 rounded-md border border-cyan-500/20">
              <Cloud size={12} className="animate-pulse" />
              <span>Cloud Synced</span>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] text-slate-300 font-mono font-bold uppercase tracking-wider block">
              Google Gemini API Key
            </label>
            <div className="relative flex items-center">
              <input
                type={showApiKeyText ? "text" : "password"}
                value={geminiKey}
                onChange={(e) => {
                  const val = e.target.value;
                  setGeminiKey(val);
                  geminiKeyRef.current = val;
                  setKeyTestResult(null);
                  try {
                    if (val.trim()) {
                      localStorage.setItem("jarvis_gemini_key", val.trim());
                    } else {
                      localStorage.removeItem("jarvis_gemini_key");
                    }
                  } catch (_) {}
                }}
                placeholder="AIzaSy..."
                className="w-full bg-black/45 border border-white/10 focus:border-cyan-400 focus: rounded-xl py-3 pl-4 pr-24 text-[13px] text-white font-mono outline-none transition-all"
              />
              <div className="absolute right-2 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowApiKeyText(!showApiKeyText)}
                  className="p-1.5 text-slate-400 hover:text-cyan-300 hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
                  title={showApiKeyText ? "Hide Key" : "Show Key"}
                >
                  {showApiKeyText ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
                {geminiKey && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(geminiKey);
                      showToast("API Key copied to clipboard");
                    }}
                    className="p-1.5 text-slate-400 hover:text-cyan-300 hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
                    title="Copy Key"
                  >
                    <Copy size={15} />
                  </button>
                )}
              </div>
            </div>
            <p className="text-[10px] text-slate-400 font-mono flex items-center gap-1 mt-1">
              <ShieldCheck size={12} className="text-emerald-400 shrink-0" />
              Secure Persistence: Encrypted Google Cloud Firestore profile with instant local caching.
            </p>
          </div>

          {/* Action: Test Connection */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={isTestingKey || !geminiKey.trim()}
              onClick={async () => {
                const trimmed = geminiKey.trim();
                if (!trimmed) {
                  showToast("Please enter an API Key first");
                  return;
                }
                setIsTestingKey(true);
                setKeyTestResult(null);
                const startTime = Date.now();
                try {
                  const res = await fetch("/api/analyze-token", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ user_api_key: trimmed })
                  });
                  const elapsed = Date.now() - startTime;
                  const data = await res.json();
                  const isDiagOk = res.ok && data.success && data.analysis?.diagnostics?.status === "OK";
                  if (isDiagOk) {
                    setKeyTestResult({
                      success: true,
                      message: "API Key is valid and active on Google Cloud!",
                      latencyMs: elapsed
                    });
                    recordKeyUsage(trimmed, true, elapsed, 10);
                    showToast(`✓ API Key verified (${elapsed}ms)`);
                  } else {
                    const errMsg = data.analysis?.diagnostics?.message || data.error || data.message || "Key validation failed";
                    setKeyTestResult({
                      success: false,
                      message: errMsg,
                      latencyMs: elapsed
                    });
                    recordKeyUsage(trimmed, false, elapsed);
                    showToast("✗ API Key check failed: " + errMsg);
                  }
                } catch (err: any) {
                  const elapsed = Date.now() - startTime;
                  setKeyTestResult({
                    success: false,
                    message: err.message || "Network error",
                    latencyMs: elapsed
                  });
                  recordKeyUsage(trimmed, false, elapsed);
                  showToast("✗ Network error during key test");
                } finally {
                  setIsTestingKey(false);
                }
              }}
              className="px-4 py-2.5 text-[11px] font-bold font-mono tracking-wider uppercase bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-white rounded-xl cursor-pointer flex items-center gap-2 transition-all active:scale-98 disabled:opacity-50"
            >
              <Activity size={14} className={isTestingKey ? "animate-spin text-cyan-400" : "text-emerald-400"} />
              {isTestingKey ? "Testing..." : "Test Connection"}
            </button>
          </div>

          {/* Key Test Feedback Banner */}
          {keyTestResult && (
            <div className={`p-3 rounded-xl border text-xs font-mono flex items-start gap-2.5 animate-in fade-in duration-300 ${
              keyTestResult.success 
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" 
                : "bg-red-500/10 border-red-500/30 text-red-300"
            }`}>
              {keyTestResult.success ? (
                <CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <div className="font-bold">{keyTestResult.success ? "Connection Successful" : "Connection Failed"}</div>
                <div className="text-[11px] opacity-90 mt-0.5">{keyTestResult.message}</div>
                {keyTestResult.latencyMs !== undefined && (
                  <div className="text-[10px] opacity-75 mt-1 font-bold">Latency: {keyTestResult.latencyMs}ms</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Live Analytics Dashboard */}
        <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg space-y-4 relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-tr from-[#00f3ff]/10 to-transparent opacity-40 pointer-events-none" />
          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-2 text-[14px] font-bold tracking-wider font-mono text-white uppercase filter">
              <Activity size={18} className="text-[#00f3ff] animate-pulse drop-" />
              Live Analytics Dashboard
            </div>
            <div className="flex items-center gap-1 text-[9px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              <span>LIVE CLOUD TELEMETRY</span>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono relative z-10 pt-1">
            <div className="bg-black/40 border border-white/10 rounded-xl p-4 flex flex-col items-center justify-center shadow-inner hover:border-white/20 transition-colors">
              <span className="text-slate-500 text-[9px] font-extrabold uppercase tracking-widest">Total Requests</span>
              <span className="text-white text-2xl font-black mt-1.5">{totalRequests || 0}</span>
            </div>
            <div className="bg-black/40 border border-white/10 rounded-xl p-4 flex flex-col items-center justify-center shadow-inner hover:border-emerald-500/20 transition-colors">
              <span className="text-slate-500 text-[9px] font-extrabold uppercase tracking-widest">Success Rate</span>
              <span className="text-emerald-400 text-2xl font-black mt-1.5 drop-">{totalRequests > 0 ? Math.round((successRequests / totalRequests) * 100) : 100}%</span>
            </div>
            <div className="bg-black/40 border border-white/10 rounded-xl p-4 flex flex-col items-center justify-center shadow-inner hover:border-cyan-500/20 transition-colors">
              <span className="text-slate-500 text-[9px] font-extrabold uppercase tracking-widest">Total Tokens</span>
              <span className="text-cyan-300 text-2xl font-black mt-1.5 drop-">{totalTokens > 1000 ? (totalTokens/1000).toFixed(1)+'k' : totalTokens || 0}</span>
            </div>
            <div className="bg-black/40 border border-white/10 rounded-xl p-4 flex flex-col items-center justify-center shadow-inner hover:border-purple-500/20 transition-colors">
              <span className="text-slate-500 text-[9px] font-extrabold uppercase tracking-widest">Avg Latency</span>
              <span className="text-purple-300 text-2xl font-black mt-1.5 drop-">{averageResponseTime || 0}ms</span>
            </div>
          </div>

          {/* Real-time Latency Histogram Chart */}
          <div className="pt-2 relative z-10">
            <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono mb-2">
              <span>RESPONSE TIME TELEMETRY (RECENT CALLS)</span>
              <span>{latencyHistory[latencyHistory.length - 1] || 0}ms latest</span>
            </div>
            <div className="h-16 flex items-end justify-between gap-1.5 pt-1 px-1 bg-black/30 border border-white/5 rounded-xl">
              {latencyHistory.slice(-16).map((val, i) => {
                const maxVal = Math.max(...latencyHistory, 500);
                const heightPercent = Math.min(100, Math.max(15, Math.round((val / maxVal) * 100)));
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1 group/bar h-full justify-end">
                    <div 
                      className="w-full rounded-t-sm transition-all duration-500 bg-gradient-to-t from-cyan-500/40 to-cyan-400 hover:from-cyan-400 hover:to-cyan-200" 
                      style={{ height: `${heightPercent}%` }}
                      title={`${val}ms`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )}
{menuSubpage === "connectivity" && (
                          <motion.div
                            key="connectivity"
                            className="flex-grow flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 transform-gpu"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            
                          >
                            <GoogleWorkspaceDashboard
                              token={workspaceToken}
                              onLogin={handleGoogleSignInClick}
                              onLogout={handleLogOut}
                              gmail={gmail}
                              username={username}
                            />

                          </motion.div>
                        )}

                        {/* SUB-PAGE 3: SYSTEM RESPONSE PERSONALIZATION */}
                        {menuSubpage === "personalization" && (
                          <motion.div
                            key="personalization"
                            className="flex-1 overflow-y-auto mt-4 pr-1 scrollbar-none pb-4 transform-gpu flex flex-col space-y-4 font-sans text-[#e2e8f0]"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <div className="flex-1 flex flex-col space-y-4 pb-6">
                              
                              {/* 1. Core Identity & User Context */}
                              <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg transition-all space-y-4">
                                <div className="flex items-center gap-3 mb-2">
                                  <div className="w-9 h-9 rounded-xl bg-[#00f3ff]/10 border border-[#00f3ff]/30 text-[#00f3ff] flex items-center justify-center shrink-0 ">
                                    <User size={17} />
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-xs font-black font-mono tracking-wider text-white uppercase">Core Identity</span>
                                    <span className="text-[11px] font-mono text-slate-400 mt-0.5">How Jarvis knows and addresses you</span>
                                  </div>
                                </div>

                                <div className="space-y-3">
                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Preferred Call Sign / Nickname</label>
                                    <input
                                      type="text"
                                      value={nicknameMemory}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setNicknameMemory(val);
                                        try {
                                          const uid = auth?.currentUser?.uid || 'guest';
                                          localStorage.setItem(`jarvis_nickname_memory_${uid}`, val);
                                          localStorage.setItem("jarvis_nickname_memory", val);
                                        } catch (_) {}
                                      }}
                                      placeholder="e.g. Boss, Captain, Sir"
                                      className="w-full bg-slate-950/50 border border-slate-700/50 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/50 focus:bg-slate-900 transition-colors"
                                    />
                                  </div>
                                  
                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">My Profession / Role</label>
                                    <input
                                      type="text"
                                      value={occupationMemory}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setOccupationMemory(val);
                                        try {
                                          const uid = auth?.currentUser?.uid || 'guest';
                                          localStorage.setItem(`jarvis_occupation_memory_${uid}`, val);
                                          localStorage.setItem("jarvis_occupation_memory", val);
                                        } catch (_) {}
                                      }}
                                      placeholder="e.g. AI Researcher, Developer, Student"
                                      className="w-full bg-slate-950/50 border border-slate-700/50 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/50 focus:bg-slate-900 transition-colors"
                                    />
                                  </div>
                                  
                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">User Context (About Me)</label>
                                    <textarea
                                      value={moreAboutUser}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setMoreAboutUser(val);
                                        try {
                                          const uid = auth?.currentUser?.uid || 'guest';
                                          localStorage.setItem(`jarvis_more_about_user_${uid}`, val);
                                          localStorage.setItem("jarvis_more_about_user", val);
                                        } catch (_) {}
                                      }}
                                      placeholder="Share any background, preferences, or goals for Jarvis to keep in memory..."
                                      className="w-full h-24 resize-none bg-slate-950/50 border border-slate-700/50 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500/50 focus:bg-slate-900 transition-colors scrollbar-none"
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* 2. Base style and tone Matrix */}
                              <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg transition-all space-y-3">
                                <div 
                                  onClick={() => setIsStyleToneDropdownOpen(!isStyleToneDropdownOpen)}
                                  className="flex justify-between items-center cursor-pointer select-none group"
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-[#00f3ff]/10 border border-[#00f3ff]/30 text-[#00f3ff] flex items-center justify-center shrink-0 group-hover:scale-105 transition-all ">
                                      <Sliders size={17} />
                                    </div>
                                    <div className="flex flex-col">
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs font-black font-mono tracking-wider text-white uppercase">Base style & tone</span>
                                        <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase bg-cyan-500/15 text-cyan-300 border border-cyan-400/40">
                                          {[
                                            { id: "Friendly", title: "Friendly" },
                                            { id: "Professional", title: "Professional" },
                                            { id: "Mentor", title: "Mentor" },
                                            { id: "Sarcastic", title: "Sarcastic" },
                                            { id: "Custom", title: "Custom" },
                                          ].find(opt => opt.id.toLowerCase() === (baseStyleTone || "friendly").toLowerCase())?.title || baseStyleTone}
                                        </span>
                                      </div>
                                      <span className="text-[11px] font-mono text-slate-400 mt-0.5">
                                        Neural conversational cadence & behavioral persona (25% Base)
                                      </span>
                                    </div>
                                  </div>
                                  <motion.div animate={{ rotate: isStyleToneDropdownOpen ? 180 : 0 }}>
                                    <ChevronDown size={18} className="text-slate-400 group-hover:text-cyan-400 transition-colors" />
                                  </motion.div>
                                </div>

                                <AnimatePresence>
                                  {isStyleToneDropdownOpen && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: "auto" }}
                                      exit={{ opacity: 0, height: 0 }}
                                      className="overflow-hidden"
                                    >
                                      <div className="pt-4 grid grid-cols-1 gap-2">
                                        {[
                                          { id: "Friendly", title: "Friendly & Casual", desc: "Warm, supportive, and chatty. Perfect for daily interactions." },
                                          { id: "Professional", title: "Professional & Direct", desc: "Formal, respectful, and highly efficient executive demeanor." },
                                          { id: "Mentor", title: "Mentor / Guide", desc: "Caring but strict teacher that guides you to logical solutions." },
                                          { id: "Sarcastic", title: "Sarcastic & Witty", desc: "Light dry humor, highly witty, and slightly cynical." },
                                          { id: "Custom", title: "Purely Custom", desc: "Neutral baseline. Fully relies on your custom system instructions." },
                                        ].map((opt) => {
                                          const isSelected = (baseStyleTone || "friendly").toLowerCase() === opt.id.toLowerCase();
                                          return (
                                            <div
                                              key={opt.id}
                                              onClick={() => {
                                                setBaseStyleTone(opt.id);
                                                try {
                                                  const uid = auth?.currentUser?.uid || 'guest';
                                                  localStorage.setItem(`jarvis_base_style_tone_${uid}`, opt.id);
                                                  localStorage.setItem("jarvis_base_style_tone", opt.id);
                                                } catch (_) {}
                                                setIsStyleToneDropdownOpen(false);
                                              }}
                                              className={`flex flex-col p-3 rounded-xl cursor-pointer transition-all ${
                                                isSelected 
                                                  ? "bg-cyan-500/15 border border-cyan-500/30 " 
                                                  : "bg-slate-900/50 border border-slate-800 hover:bg-slate-800"
                                              }`}
                                            >
                                              <span className={`text-xs font-bold font-mono tracking-wide ${isSelected ? "text-cyan-300" : "text-slate-200"}`}>
                                                {opt.title}
                                              </span>
                                              <span className="text-[10px] text-slate-500 mt-1 leading-snug">
                                                {opt.desc}
                                              </span>
                                            </div>
                                          )
                                        })}
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>

                              {/* 3. The Absolute "System Instructions" */}
                              <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg transition-all space-y-4">
                                <div className="flex items-center gap-3 mb-2">
                                  <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400 flex items-center justify-center shrink-0 ">
                                    <Brain size={17} />
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-xs font-black font-mono tracking-wider text-white uppercase">System Instructions</span>
                                    <span className="text-[11px] font-mono text-slate-400 mt-0.5">Critical Override (75% Dominance)</span>
                                  </div>
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono italic px-1">
                                  Define specific rules, language styles (e.g. "always speak in Bengali Tui"), or exact behaviors. Jarvis will prioritize these rules above all else.
                                </div>
                                <textarea
                                  value={customInstructions}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setCustomInstructions(val);
                                    try {
                                      const uid = auth?.currentUser?.uid || 'guest';
                                      localStorage.setItem(`jarvis_custom_instructions_${uid}`, val);
                                      localStorage.setItem("jarvis_custom_instructions", val);
                                    } catch (_) {}
                                  }}
                                  placeholder="Enter custom mandate rules..."
                                  className="w-full h-32 resize-none bg-slate-950/80 border border-slate-700/50 rounded-xl px-4 py-3 text-sm text-slate-200 font-mono placeholder:text-slate-600 focus:outline-none focus:border-purple-500/50 focus:bg-slate-900 transition-colors shadow-inner"
                                />
                              </div>

                            </div>
                          </motion.div>
                        )}
                        
                        {/* SUB-PAGE 4: MEMORIES BIOS CONFIG */}
                        {menuSubpage === "memories" && (
                          <motion.div
                              key="memories"
                              className="flex-1 flex flex-col overflow-hidden transform-gpu h-full"
                              variants={pageVariants}
                              custom={pageDirection}
                              initial="hidden"
                              animate="visible"
                              exit="exit"
                            >

                            {/* MAIN VIEW: MEMORY CONFIGURATION */}
                            {memoriesSubView === "main" ? (
                              <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-none py-4 font-sans text-[#e2e8f0]">
                                
                                {/* Row 1: Manage memories */}
                                <button
                                  type="button"
                                  onClick={() => setMemoriesSubView("saved")}
                                  className="w-full p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg flex items-center justify-between transition-all select-none text-left cursor-pointer hover:bg-white/5 group"
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-[#00f3ff]/10 border border-[#00f3ff]/30 text-[#00f3ff] flex items-center justify-center shrink-0 group-hover:scale-105 transition-all ">
                                      <Brain size={17} />
                                    </div>
                                    <div>
                                      <span className="text-xs font-black font-mono tracking-wider text-white uppercase block">Manage Core Memories</span>
                                      <span className="text-[11px] font-sans text-slate-400 mt-0.5">View and edit synchronized neural facts</span>
                                    </div>
                                  </div>
                                  <ChevronRight size={18} className="text-slate-500 group-hover:text-cyan-400 transition-all" />
                                </button>

                                {/* System Settings Wrapper */}
                                <div className="rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg overflow-hidden divide-y divide-white/10">
                                  {/* Row 2: Reference saved memories switch */}
                                  <div className="p-4 sm:p-5 flex items-center justify-between group hover:bg-white/5 transition-all cursor-pointer" onClick={() => setIsReferenceMemories(!isReferenceMemories)}>
                                    <div className="flex flex-col pr-3">
                                      <span className="text-xs font-bold font-mono tracking-wide text-slate-100 group-hover:text-white uppercase">Reference saved memories</span>
                                      <span className="text-[11px] font-sans text-slate-400 mt-0.5">Allows Jarvis to fetch stored personal facts during synthesis</span>
                                    </div>
                                    <button
                                      type="button"
                                      className={`relative shrink-0 w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                                        isReferenceMemories ? "bg-[#00f3ff] " : "bg-slate-800 border border-slate-700"
                                      }`}
                                    >
                                      <motion.div 
                                        animate={{ x: isReferenceMemories ? 20 : 0 }}
                                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                        className={`w-5 h-5 rounded-full shadow-md ${isReferenceMemories ? "bg-slate-950" : "bg-slate-400"}`} 
                                      />
                                    </button>
                                  </div>

                                  {/* Row 3: Reference chats and files switch */}
                                  <div className="p-4 sm:p-5 flex items-center justify-between group hover:bg-white/5 transition-all cursor-pointer" onClick={() => setIsReferenceHistory(!isReferenceHistory)}>
                                    <div className="flex flex-col pr-3">
                                      <span className="text-xs font-bold font-mono tracking-wide text-slate-100 group-hover:text-white uppercase">Reference chat history</span>
                                      <span className="text-[11px] font-sans text-slate-400 mt-0.5">Contextual awareness from previous conversations</span>
                                    </div>
                                    <button
                                      type="button"
                                      className={`relative shrink-0 w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                                        isReferenceHistory ? "bg-[#00f3ff] " : "bg-slate-800 border border-slate-700"
                                      }`}
                                    >
                                      <motion.div 
                                        animate={{ x: isReferenceHistory ? 20 : 0 }}
                                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                        className={`w-5 h-5 rounded-full shadow-md ${isReferenceHistory ? "bg-slate-950" : "bg-slate-400"}`} 
                                      />
                                    </button>
                                  </div>
                                </div>

                                {/* Persona Context Fields */}
                                <div className="space-y-3">
                                  <div className="text-xs font-black text-white uppercase tracking-wider font-mono flex items-center gap-2 ml-1">
                                    <User size={14} className="text-[#00f3ff]" />
                                    <span>Identity Context Parameters</span>
                                  </div>
                                  
                                  <div className="rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg p-4 sm:p-5 space-y-4">
                                    {/* Row 4: Your nickname input */}
                                    <div className="space-y-1.5">
                                      <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Preferred Designation</span>
                                      <div className="rounded-xl border border-white/10 bg-black/40 focus-within:border-cyan-400/60 transition-all shadow-inner">
                                        <input
                                          type="text"
                                          value={nicknameMemory}
                                          onChange={(e) => setNicknameMemory(e.target.value)}
                                          placeholder="e.g. Commander, Sir"
                                          className="w-full p-3 bg-transparent border-none outline-none font-sans text-sm text-slate-100 placeholder:text-slate-600 rounded-xl"
                                        />
                                      </div>
                                    </div>

                                    {/* Row 5: Your occupation input */}
                                    <div className="space-y-1.5">
                                      <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Current Objective / Occupation</span>
                                      <div className="rounded-xl border border-white/10 bg-black/40 focus-within:border-cyan-400/60 transition-all shadow-inner">
                                        <input
                                          type="text"
                                          value={occupationMemory}
                                          onChange={(e) => setOccupationMemory(e.target.value)}
                                          placeholder="e.g. Software Engineer"
                                          className="w-full p-3 bg-transparent border-none outline-none font-sans text-sm text-slate-100 placeholder:text-slate-600 rounded-xl"
                                        />
                                      </div>
                                    </div>

                                    {/* Row 6: More about you textarea */}
                                    <div className="space-y-1.5">
                                      <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">Neural Overrides (Interests/Values)</span>
                                      <div className="rounded-xl border border-white/10 bg-black/40 focus-within:border-cyan-400/60 transition-all shadow-inner">
                                        <textarea
                                          rows={4}
                                          value={moreAboutUser}
                                          onChange={(e) => setMoreAboutUser(e.target.value)}
                                          placeholder="Specific formatting or personal traits..."
                                          className="w-full p-3 bg-transparent border-none outline-none font-sans text-sm text-slate-100 placeholder:text-slate-600 rounded-xl resize-none"
                                        />
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              /* SAVED MEMORIES VIEW WITH INTEGRATED LIST & SEARCH */
                              <div className="flex-1 flex flex-col py-4 overflow-hidden relative font-sans text-[#e2e8f0]">
                                
                                {/* Info Box Popup */}
                                <AnimatePresence>
                                  {isMemoryInfoOpen && (
                                    <motion.div
                                      initial={{ opacity: 0, y: -8 }}
                                      animate={{ opacity: 1, y: 0, scale: 1 }}
                                      exit={{ opacity: 0, y: -10, scale: 0.98 }}
                                      className="p-4 rounded-xl border border-cyan-500/30 bg-cyan-500/10 mb-4 select-none text-xs leading-relaxed transition-all "
                                    >
                                      <div className="flex items-center gap-2 mb-1.5 text-cyan-300 font-mono font-bold uppercase tracking-wider">
                                        <Info size={14} />
                                        <span>Neural Database Logistics</span>
                                      </div>
                                      <p className="text-cyan-100/70">
                                        Jarvis accumulates memories based on explicit statements, questions, or configurations you designate. You can query, review, or erase specific memory nodes at any time.
                                      </p>
                                    </motion.div>
                                  )}
                                </AnimatePresence>

                                {/* Search Capsule */}
                                <div className="mb-4 relative select-none">
                                  <Search size={14} className="absolute left-4 top-3.5 text-slate-500" />
                                  <input
                                    type="text"
                                    value={memoriesSearchQuery}
                                    onChange={(e) => setMemoriesSearchQuery(e.target.value)}
                                    placeholder="Search memory grid..."
                                    className="w-full pl-10 pr-12 py-3 rounded-xl text-xs font-mono outline-none transition-all bg-black/40 border border-white/10 text-slate-100 placeholder:text-slate-600 focus:border-cyan-500/50 focus:bg-white/5 shadow-inner"
                                  />
                                  {memoriesSearchQuery && (
                                    <button
                                      type="button"
                                      onClick={() => setMemoriesSearchQuery("")}
                                      className="absolute right-3 top-2.5 px-2 py-1 text-[10px] uppercase font-bold font-mono rounded bg-white/10 text-white hover:bg-white/20 transition-all cursor-pointer"
                                    >
                                      CLR
                                    </button>
                                  )}
                                </div>

                                {/* Custom Inline Add Memory to test immediately */}
                                <div className="mb-4 flex gap-2 select-none bg-slate-900/40 p-1.5 rounded-xl border border-white/10">
                                  <input
                                    type="text"
                                    placeholder="Add new manual memory node..."
                                    value={newMemoryInputText}
                                    onChange={(e) => setNewMemoryInputText(e.target.value)}
                                    className="flex-1 px-3 py-2 bg-transparent text-xs font-sans outline-none text-slate-100 placeholder:text-slate-500"
                                    onKeyDown={(e) => { if (e.key === "Enter" && newMemoryInputText.trim()) {
                                        const bKey = (gmail || "").trim() || username || auth?.currentUser?.email || auth?.currentUser?.uid || "user";
                                        const newMem = {
                                          id: `mem-${Date.now()}`,
                                          text: newMemoryInputText.trim(),
                                          timestamp: new Date().toLocaleDateString()
                                        };
                                        setJarvisMemories(prev => [newMem, ...prev]);
                                        syncJarvisMemoryToCloud(bKey, newMem).catch((err) => console.warn("Memory cloud sync:", err));
                                        setNewMemoryInputText("");
                                      }
                                    }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (newMemoryInputText.trim()) {
                                        const bKey = (gmail || "").trim() || username || auth?.currentUser?.email || auth?.currentUser?.uid || "user";
                                        const newMem = {
                                          id: `mem-${Date.now()}`,
                                          text: newMemoryInputText.trim(),
                                          timestamp: new Date().toLocaleDateString()
                                        };
                                        setJarvisMemories(prev => [newMem, ...prev]);
                                        syncJarvisMemoryToCloud(bKey, newMem).catch((err) => console.warn("Memory cloud sync:", err));
                                        setNewMemoryInputText("");
                                      }
                                    }}
                                    className="px-4 py-2 text-[10px] font-black font-mono tracking-widest uppercase rounded-lg transition-all cursor-pointer bg-[#00f3ff]/10 border border-[#00f3ff]/40 text-[#00f3ff] hover:bg-[#00f3ff]/20 hover:scale-105"
                                  >
                                    Add
                                  </button>
                                </div>

                                {/* scrollable items flow */}
                                <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-none">
                                  {(() => {
                                    const filtered = jarvisMemories.filter(m =>
                                      m.text.toLowerCase().includes(memoriesSearchQuery.toLowerCase())
                                    );
                                    if (filtered.length === 0) {
                                      return (
                                        <div className="p-8 text-center rounded-2xl border border-dashed border-white/10 bg-white/5 select-none mt-2">
                                          <Brain size={28} className="text-slate-600 mx-auto mb-3" />
                                          <p className="text-[11px] font-mono text-slate-500 uppercase tracking-wide">No active memory nodes detected</p>
                                        </div>
                                      );
                                    }
                                    return filtered.map((mem) => (
                                      <div
                                        key={mem.id}
                                        className="p-3 sm:p-4 rounded-xl border border-white/10 bg-slate-900/60 transition-all text-left flex justify-between items-start gap-4 group/mem-item hover:border-cyan-500/40 hover:"
                                      >
                                        <div>
                                          <span className="text-xs leading-relaxed font-sans text-slate-300 block mb-1.5">{mem.text}</span>
                                          <span className="text-[9px] font-mono text-slate-600 uppercase tracking-widest">{mem.timestamp || "Archived"}</span>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const bKey = (gmail || "").trim() || username || auth?.currentUser?.email || auth?.currentUser?.uid || "user";
                                            setJarvisMemories(prev => prev.filter(m => m.id !== mem.id));
                                            deleteJarvisMemoryFromCloud(bKey, mem.id).catch((err) => console.warn("Memory cloud delete:", err));
                                          }}
                                          className="shrink-0 opacity-100 md:opacity-0 group-hover/mem-item:opacity-100 transition-opacity p-1.5 rounded-lg border border-red-500/30 text-red-400 bg-red-500/10 hover:bg-red-500/20 hover:scale-105 cursor-pointer"
                                          title="Purge Memory Node"
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      </div>
                                    ));
                                  })()}
                                </div>

                                {/* Bottom Delete All Pill */}
                                <div className="pt-4 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (window.confirm("CRITICAL ACTION: Are you absolutely sure you want to delete all saved memories? This action is irreversible.")) {
                                        const bKey = (gmail || "").trim() || username || auth?.currentUser?.email || auth?.currentUser?.uid || "user";
                                        jarvisMemories.forEach(m => {
                                          deleteJarvisMemoryFromCloud(bKey, m.id).catch(() => {});
                                        });
                                        setJarvisMemories([]);
                                      }
                                    }}
                                    className="w-full py-3.5 font-bold font-mono text-[11px] tracking-widest uppercase rounded-full transition-all cursor-pointer flex items-center justify-center gap-2 border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20  hover:"
                                  >
                                    <Trash2 size={14} />
                                    Delete all memories
                                  </button>
                                </div>
                              </div>
                            )}
                          </motion.div>
                        )}

                        {/* SUB-PAGE 5: PREVIOUS CHAT HISTORY */}
                        {/* SUB-PAGE 6: MANAGE PROFILE & SYSTEMS */}
                        {menuSubpage === "profile-manage" && (
                          <motion.div
                            key="profile-manage"
                            className="flex-1 overflow-y-auto mt-4 pr-1 scrollbar-none pb-4 transform-gpu"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            
                          >
                            <div className="flex flex-col items-center justify-center py-6 w-full max-w-sm mx-auto">
                              {/* Avatar edit center wrapper */}
                              <div className="relative shrink-0 select-none mb-8">
                                {/* Profile photo container */}
                                <div 
                                  onClick={() => document.getElementById("profile-manage-avatar-input")?.click()}
                                  className="w-28 h-28 rounded-full border-2 border-white/20 bg-black/60  hover:border-cyan-400 hover: overflow-hidden flex items-center justify-center font-black text-slate-100 text-3xl uppercase cursor-pointer group transition-all"
                                >
                                  {avatarImage ? (
                                    <img src={avatarImage} alt="Profile Avatar" className="w-full h-full object-cover group-hover:scale-105 transition-transform" referrerPolicy="no-referrer" />
                                  ) : (
                                    avatarInitials || tempProfileName.charAt(0) || "M"
                                  )}
                                </div>

                                {/* Dark-themed overlapping Camera button overlay as in screenshot 2 */}
                                <button
                                  type="button"
                                  onClick={() => document.getElementById("profile-manage-avatar-input")?.click()}
                                  className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center cursor-pointer hover:bg-cyan-500/20 active:scale-90 transition-all  focus:outline-none"
                                  title="Change profile photo"
                                >
                                  <Camera size={14} />
                                </button>
                                
                                <input
                                  type="file"
                                  id="profile-manage-avatar-input"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={handleAvatarUpload}
                                />
                              </div>

                              {/* Styled Inputs with label breaking into top outline */}
                              <div className="w-full space-y-6 mb-5">
                                {/* Input field 1: Name */}
                                <div className="relative">
                                  <div className="border border-slate-700 focus-within:border-white/10 rounded-2xl px-4 py-3.5 bg-slate-900/30 transition-all relative">
                                    <label className="absolute -top-2 left-4 bg-[#050c1e] px-1.5 text-[10px] font-bold text-slate-400 font-sans uppercase tracking-wider">
                                      Name
                                    </label>
                                    <input
                                      type="text"
                                      value={tempProfileName}
                                      onChange={(e) => setTempProfileName(e.target.value)}
                                      className="w-full bg-transparent text-sm text-slate-100 outline-none font-sans font-medium"
                                      placeholder="Enter professional name"
                                    />
                                  </div>
                                </div>

                                {/* Input field 2: Email */}
                                <div className="relative">
                                  <div className="border border-slate-800 rounded-2xl px-4 py-3.5 bg-slate-900/10 transition-all relative">
                                    <label className="absolute -top-2 left-4 bg-[#050c1e] px-1.5 text-[10px] font-bold text-slate-500 font-sans uppercase tracking-wider">
                                      Email
                                    </label>
                                    <input
                                      type="email"
                                      value={auth.currentUser?.email || gmail || ""}
                                      readOnly
                                      className="w-full bg-transparent text-sm text-slate-400 outline-none font-sans font-medium cursor-not-allowed"
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Explanatory description helper */}
                              <p className="text-xs text-slate-400 font-sans text-center px-4 mb-8 leading-relaxed">
                                Your profile helps people recognize you.
                              </p>


                            </div>
                          </motion.div>
                        )}


                        {/* SUB-PAGE 2: APPEARANCE AND THEME */}
                        {menuSubpage === "appearance-theme" && (
                          <motion.div
                            key="appearance-theme"
                            className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 font-sans text-[#e2e8f0] transform-gpu flex flex-col"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg space-y-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-[#00f3ff]/10 border border-[#00f3ff]/30 text-[#00f3ff] flex items-center justify-center shrink-0 ">
                                  <Palette size={17} />
                                </div>
                                <div>
                                  <div className="text-xs font-black font-mono tracking-wider text-white uppercase block">System Skin & Aesthetics</div>
                                  <div className="text-[11px] font-sans text-slate-400 mt-0.5">Select the OS environment skin and styling</div>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 gap-3 pt-1">
                                {[
                                  { id: "cosmic", name: "Cosmic Dark", desc: "Futuristic deep space aesthetic with neon cyan and blue highlights", colors: ["bg-[#030816]", "bg-[#00f3ff]"] },
                                  { id: "slate", name: "Slate Light", desc: "Minimalist, high-contrast clean slate-gray design with elegant teal icons", colors: ["bg-slate-100", "bg-[#10a37f]"] },
                                ].map((t) => {
                                  const isActive = appTheme === t.id;
                                  return (
                                    <button
                                      key={t.id}
                                      onClick={() => {
                                        setAppTheme(t.id as any);
                                        const bKey = (gmail || "").trim() || username;
                                        if (bKey) {
                                          syncUserProfileToCloud(bKey, { appTheme: t.id }).catch(() => {});
                                        }
                                      }}
                                      className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between group cursor-pointer ${
                                        isActive 
                                          ? "bg-cyan-500/15 border-cyan-400/50 text-cyan-300 " 
                                          : "bg-black/25 border-white/5 hover:bg-white/5 hover:border-white/15 text-slate-300"
                                      }`}
                                    >
                                      <div className="flex gap-3">
                                        <div className="w-10 h-10 rounded-lg flex items-center justify-center border border-white/15 bg-slate-950/55 relative overflow-hidden shrink-0 shadow-inner">
                                          <div className={`absolute top-0 left-0 w-1/2 h-full ${t.colors[0]}`} />
                                          <div className={`absolute top-0 right-0 w-1/2 h-full ${t.colors[1]}`} />
                                        </div>
                                        <div>
                                          <div className="text-xs font-bold uppercase tracking-wider font-mono text-white group-hover:text-cyan-300 transition-colors">{t.name}</div>
                                          <div className={`text-[10px] leading-normal mt-0.5 ${isActive ? "text-cyan-200/80" : "text-slate-400"}`}>{t.desc}</div>
                                        </div>
                                      </div>
                                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ml-2 ${
                                        isActive ? "border-transparent bg-[#00f3ff] text-slate-950" : "border-slate-700 bg-transparent"
                                      }`}>
                                        {isActive && <Check size={12} strokeWidth={3} />}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </motion.div>
                        )}


                        {/* SUB-PAGE 3: BUTTON COLOR */}
                        {menuSubpage === "button-color" && (
                          <motion.div
                            key="button-color"
                            className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 font-sans text-[#e2e8f0] transform-gpu flex flex-col"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg space-y-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-[#00f3ff]/10 border border-[#00f3ff]/30 text-[#00f3ff] flex items-center justify-center shrink-0 ">
                                  <Sparkles size={17} />
                                </div>
                                <div>
                                  <div className="text-xs font-black font-mono tracking-wider text-white uppercase block">Interface Accent Color</div>
                                  <div className="text-[11px] font-sans text-slate-400 mt-0.5">Customize UI accents</div>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-3 pt-1">
                                {[
                                  { id: "cyan", name: appTheme === "slate" ? "Deep Blue" : "Neon Cyan", colorHex: appTheme === "slate" ? "#2563eb" : "#00f3ff" },
                                  { id: "emerald", name: appTheme === "slate" ? "Deep Emerald" : "Emerald", colorHex: appTheme === "slate" ? "#059669" : "#10a37f" },
                                  { id: "purple", name: appTheme === "slate" ? "Royal Purple" : "Pulse Purple", colorHex: appTheme === "slate" ? "#7c3aed" : "#bf5af2" },
                                  { id: "sunset", name: appTheme === "slate" ? "Burnt Orange" : "Sunset Orange", colorHex: appTheme === "slate" ? "#ea580c" : "#ff9f0a" },
                                  { id: "ruby", name: appTheme === "slate" ? "Crimson Red" : "Ruby Red", colorHex: appTheme === "slate" ? "#dc2626" : "#ff453a" },
                                  { id: "pink", name: appTheme === "slate" ? "Rose Pink" : "Hot Pink", colorHex: appTheme === "slate" ? "#e11d48" : "#ff2d55" },
                                ].map((color) => {
                                  const isSelected = buttonAccentColor === color.id;
                                  return (
                                    <button
                                      key={color.id}
                                      onClick={() => {
                                        setButtonAccentColor(color.id);
                                        const bKey = (gmail || "").trim() || username;
                                        if (bKey) {
                                          syncUserProfileToCloud(bKey, { buttonAccentColorStr: color.id }).catch(() => {});
                                        }
                                      }}
                                      className={`p-3 sm:p-4 rounded-xl border flex flex-col items-center gap-3 transition-all cursor-pointer group ${
                                        isSelected 
                                          ? "bg-black/5" 
                                          : "bg-black/25 border-white/5 hover:bg-white/5 hover:border-white/15"
                                      }`}
                                      style={{
                                        borderColor: isSelected ? color.colorHex : undefined,
                                        boxShadow: isSelected ? `0 0 15px ${color.colorHex}22` : undefined,
                                        backgroundColor: isSelected ? `${color.colorHex}15` : undefined
                                      }}
                                    >
                                      <div 
                                        className="w-8 h-8 rounded-full relative flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300"
                                        style={{ backgroundColor: color.colorHex }}
                                      >
                                        {isSelected && <Check size={14} style={{ color: appTheme === "slate" ? '#ffffff' : '#000000' }} className="font-black relative z-10" strokeWidth={4} />}
                                      </div>
                                      <div 
                                        className="text-[10px] font-bold uppercase tracking-wider font-mono"
                                        style={{ color: isSelected ? color.colorHex : 'var(--text-muted)' }}
                                      >
                                        {color.name}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </motion.div>
                        )}


                        {/* SUB-PAGE 4: GENERAL */}
                        {menuSubpage === "general" && (
                          <motion.div
                            key="general"
                            className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 text-[#e2e8f0] transform-gpu flex flex-col font-sans"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <div className="flex flex-col gap-4 font-sans px-1">
                              {/* Language Settings Card */}
                              <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg transition-all">
                                <button
                                  type="button"
                                  onClick={() => setIsGeneralLangExpanded(!isGeneralLangExpanded)}
                                  className="w-full text-left flex justify-between items-center outline-none cursor-pointer group"
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-[#00f3ff]/10 border border-[#00f3ff]/30 text-[#00f3ff] flex items-center justify-center shrink-0 group-hover:scale-105 transition-all ">
                                      <Globe size={17} />
                                    </div>
                                    <div className="space-y-0.5">
                                      <span className="text-xs font-black text-white uppercase tracking-wider font-mono group-hover:text-cyan-300 transition-colors">{t("languageLabel")}</span>
                                      <span className="text-[11px] text-slate-400 font-sans block">{textLanguage}</span>
                                    </div>
                                  </div>
                                  <ChevronRight 
                                    size={16} 
                                    className={`text-slate-500 transition-transform duration-200 ${isGeneralLangExpanded ? "rotate-90 text-cyan-400" : "group-hover:text-white group-hover:translate-x-0.5"}`} 
                                  />
                                </button>
                                
                                <AnimatePresence>
                                  {isGeneralLangExpanded && (
                                    <motion.div 
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: "auto" }}
                                      exit={{ opacity: 0, height: 0 }}
                                      className="mt-4 pt-3 border-t border-white/10 space-y-1.5 overflow-hidden"
                                    >
                                      {(["English", "Hindi", "Bengali", "Benglish", "Mix"] as const).map((lang) => {
                                        const isSelected = textLanguage === lang;
                                        return (
                                          <button
                                            key={lang}
                                            type="button"
                                            onClick={() => {
                                              setTextLanguage(lang);
                                              setIsGeneralLangExpanded(false);
                                              const bKey = (gmail || "").trim() || username;
                                              if (bKey) {
                                                syncUserProfileToCloud(bKey, { textLanguage: lang }).catch(() => {});
                                              }
                                            }}
                                            className={`w-full flex justify-between items-center py-3 px-4 rounded-xl transition-all cursor-pointer ${
                                              isSelected 
                                                ? "bg-cyan-500/15 text-cyan-300 border border-cyan-400/50 " 
                                                : "hover:bg-white/5 hover:border-white/10 text-slate-300 border border-transparent"
                                            }`}
                                          >
                                            <span className="text-xs font-bold font-mono tracking-wide uppercase">{lang}</span>
                                            {isSelected && (
                                              <div className="w-5 h-5 rounded-full bg-[#00f3ff] text-slate-950 flex items-center justify-center">
                                                <Check size={12} strokeWidth={3} />
                                              </div>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>

                              {/* Section Title */}
                              <div className="text-[10px] uppercase tracking-widest text-slate-500 font-mono font-bold px-1 mt-2">
                                Automatic Operations & Toggles
                              </div>

                              <div className="rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg overflow-hidden divide-y divide-white/10">
                                {/* Web Search Card & Description */}
                                <div className="p-4 sm:p-5 hover:bg-white/5 transition-all group flex flex-col gap-1 cursor-pointer" onClick={() => setWebSearchEnabled(!webSearchEnabled)}>
                                  <div className="flex justify-between items-center">
                                    <span className="text-xs font-bold text-slate-100 font-mono uppercase tracking-wide group-hover:text-white">{t("webSearchLabel")}</span>
                                    <button
                                      type="button"
                                      className={`relative shrink-0 w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                                        webSearchEnabled ? "bg-[#00f3ff] " : "bg-slate-800 border border-slate-700"
                                      }`}
                                    >
                                      <motion.div 
                                        animate={{ x: webSearchEnabled ? 20 : 0 }}
                                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                        className={`w-5 h-5 rounded-full shadow-md ${webSearchEnabled ? "bg-slate-950" : "bg-slate-400"}`} 
                                      />
                                    </button>
                                  </div>
                                  <p className="text-[11px] text-slate-400 leading-normal pr-12">
                                    {t("searchWebDesc")}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}


                        {/* SUB-PAGE 5: VOICE */}
                        {menuSubpage === "voice" && (
                          <motion.div
                            key="voice"
                            className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 text-[#e2e8f0] transform-gpu flex flex-col"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <div className="flex flex-col gap-4 font-sans px-1">
                              {/* 1. Live AI Voice Persona */}
                              <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg space-y-4 transition-all">
                                <div>
                                  <span className="text-[14px] font-bold tracking-wider font-mono text-white uppercase block mb-1">Live Voice Persona</span>
                                  <span className="text-xs text-slate-400 block font-sans">Select the vocal identity JARVIS uses during real-time Live Voice conversation.</span>
                                </div>

                                <div className="space-y-2">
                                  {[
                                    { id: "Charon", label: "Charon", tag: "Deep & Confident" },
                                    { id: "Puck", label: "Puck", tag: "Energetic & Modern" },
                                    { id: "Fenrir", label: "Fenrir", tag: "Authoritative & Strong" },
                                    { id: "Aoede", label: "Aoede", tag: "Warm & Melodic" },
                                    { id: "Kore", label: "Kore", tag: "Calm & Gentle" },
                                  ].map((v) => {
                                    const isSelected = (googleVoiceName || "Charon") === v.id;
                                    return (
                                      <div
                                        key={v.id}
                                        onClick={() => {
                                          setGoogleVoiceName(v.id);
                                          const bKey = (gmail || "").trim() || username;
                                          if (bKey) {
                                            syncUserProfileToCloud(bKey, { googleVoiceName: v.id }).catch(() => {});
                                          }
                                        }}
                                        className={`w-full flex justify-between items-center text-left py-3 px-4 rounded-xl transition-all cursor-pointer border ${
                                          isSelected ? "bg-cyan-500/15 text-cyan-300 border-cyan-400/50" : "hover:bg-white/5 text-slate-300 border-transparent hover:border-white/10"
                                        }`}
                                      >
                                        <div className="space-y-0.5 max-w-[75%]">
                                          <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold uppercase tracking-wider font-mono">{v.label}</span>
                                            <span className="text-[10px] text-slate-400 font-mono">({v.tag})</span>
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-3 shrink-0">
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              playVoicePreview(v.id);
                                            }}
                                            className={`p-2 rounded-lg border transition-all ${
                                              previewVoiceId === v.id
                                                ? "bg-cyan-500/20 border-cyan-400 text-cyan-400"
                                                : "bg-black/30 border-white/10 text-slate-400 hover:text-white hover:border-white/20 hover:bg-white/5"
                                            }`}
                                            title={previewVoiceId === v.id ? "Stop preview" : "Listen to preview"}
                                          >
                                            {previewVoiceId === v.id ? (
                                              <Pause size={12} className="text-cyan-400 animate-pulse" />
                                            ) : (
                                              <Play size={12} fill="currentColor" className="opacity-80" />
                                            )}
                                          </button>
                                          {isSelected && <Check size={14} className="text-cyan-400" />}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* 2. Live Vocal Language Profile */}
                              <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg space-y-4 transition-all">
                                <div className="flex justify-between items-center">
                                  <div>
                                    <span className="text-[14px] font-bold tracking-wider font-mono text-white uppercase block mb-1">Live Vocal Language Profile</span>
                                    <span className="text-xs text-slate-400 block font-sans">Configure regional speech interpretation and response language for Live Voice.</span>
                                  </div>
                                </div>
                                <div className="relative">
                                  <select
                                    value={voiceLanguage}
                                    onChange={(e) => {
                                      const lang = e.target.value as any;
                                      setVoiceLanguage(lang);
                                      voiceLanguageRef.current = lang;
                                      const bKey = (gmail || "").trim() || username;
                                      if (bKey) {
                                        syncUserProfileToCloud(bKey, { voiceLanguage: lang }).catch(() => {});
                                      }
                                    }}
                                    className="w-full bg-black/45 border border-white/10 hover:border-white/25 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-cyan-400 cursor-pointer transition-all appearance-none font-sans font-medium"
                                  >
                                    <option value="English" className="bg-[#030816] text-white">English (UK/US Global Standard)</option>
                                    <option value="Bengali" className="bg-[#030816] text-white">Bengali (বাংলা - India/Bangladesh)</option>
                                    <option value="Hindi" className="bg-[#030816] text-white">Hindi (हिन्दी - India)</option>
                                    <option value="Benglish" className="bg-[#030816] text-white">Benglish (Bangla script written in English alphabet)</option>
                                    <option value="Mix" className="bg-[#030816] text-white">Multilingual Auto-Match (Dynamic Script)</option>
                                  </select>
                                  <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                                    <ChevronDown size={14} />
                                  </div>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                        {/* SUB-PAGE 6: STORAGE */}
                        {menuSubpage === "storage" && (
                          <motion.div
                            key="storage"
                            className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 font-mono text-[#e2e8f0] transform-gpu flex flex-col"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            
                          >


                            <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg space-y-5">
                              <div>
                                <h3 className="text-sm font-black text-white uppercase tracking-wider mb-2 font-mono flex items-center gap-2">
                                  <div className="w-8 h-8 rounded-xl bg-[#00f3ff]/10 border border-[#00f3ff]/30 text-[#00f3ff] flex items-center justify-center shrink-0 ">
                                    <HardDrive size={16} />
                                  </div>
                                  Database Storage Overview
                                </h3>
                                <p className="text-slate-400 text-[11px] leading-relaxed font-sans">
                                  Manage active client caching layers, view Firestore cloud storage limits, and manage manual synchronizations.
                                </p>
                              </div>

                              {/* Cloud Storage quota visual */}
                              <div className="p-4 bg-black/30 border border-white/10 rounded-xl space-y-3.5 shadow-inner">
                                <div className="flex justify-between items-center">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Cloud Data Usage</span>
                                  <span className="text-cyan-300 font-bold text-[10px] font-mono">
                                    {(() => {
                                      let bytes = 0;
                                      try {
                                        bytes += JSON.stringify(chatHistoryItems).length;
                                        bytes += JSON.stringify(jarvisMemories).length;
                                        bytes += 1500; // rough size of other settings
                                      } catch (_) {}
                                      const kb = (bytes / 1024).toFixed(1);
                                      return `${kb} KB / 5.0 GB`;
                                    })()}
                                  </span>
                                </div>
                                <div className="w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-white/10 shadow-inner">
                                  <div className="bg-gradient-to-r from-[#00f3ff] to-cyan-400 h-full rounded-full " style={{ width: `${Math.min(100, Math.max(0.1, ((JSON.stringify(chatHistoryItems).length + JSON.stringify(jarvisMemories).length + 1500) / (5120 * 1024 * 1024)) * 100))}%` }} />
                                </div>
                                <div className="flex justify-between text-[9px] text-slate-500 font-semibold uppercase font-mono">
                                  <span>
                                    {(() => {
                                      let bytes = 0;
                                      try {
                                        bytes += JSON.stringify(chatHistoryItems).length;
                                        bytes += JSON.stringify(jarvisMemories).length;
                                        bytes += 1500;
                                      } catch (_) {}
                                      const pct = (bytes / (5120 * 1024 * 1024)) * 100;
                                      return `${pct < 0.01 ? '<0.01' : pct.toFixed(2)}% used`;
                                    })()}
                                  </span>
                                  <span>{(() => {
                                    let bytes = 0;
                                    try {
                                      bytes += JSON.stringify(chatHistoryItems).length;
                                      bytes += JSON.stringify(jarvisMemories).length;
                                      bytes += 1500;
                                    } catch (_) {}
                                    const pct = (bytes / (5120 * 1024 * 1024)) * 100;
                                    return `${pct < 0.01 ? '<0.01' : pct.toFixed(2)}% capacity`;
                                  })()}</span>
                                </div>
                              </div>

                              {/* Storage stats */}
                              <div className="p-4 bg-black/30 border border-white/10 rounded-xl divide-y divide-white/10 space-y-2 text-[10.5px] shadow-inner font-sans">
                                <div className="flex justify-between pb-2 items-center">
                                  <span className="text-slate-400 uppercase font-bold text-[9px] tracking-wider font-mono">Active Database:</span>
                                  <span className="text-white font-bold bg-white/10 px-2 py-0.5 rounded-md border border-white/10">Cloud Firestore DB</span>
                                </div>
                                <div className="flex justify-between py-2 items-center">
                                  <span className="text-slate-400 uppercase font-bold text-[9px] tracking-wider font-mono">Offline Cache:</span>
                                  <span className="text-emerald-400 font-bold uppercase flex items-center gap-1.5 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse " /> Active (Local)
                                  </span>
                                </div>
                                <div className="flex justify-between py-2 items-center">
                                  <span className="text-slate-400 uppercase font-bold text-[9px] tracking-wider font-mono">Last Backup Sync:</span>
                                  <span className="text-cyan-300 font-bold text-[10px]">Just now</span>
                                </div>
                              </div>


                              {/* Cloud Storage File Explorer */}
                              <div className="p-4 bg-black/30 border border-white/10 rounded-xl space-y-3.5 shadow-inner">
                                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between font-mono">
                                  <span>Cloud Uploads & Generated Media</span>
                                  <span className="text-white flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#00f3ff] animate-pulse " /> Live DB</span>
                                </h4>
                                <div className="space-y-4 max-h-[320px] overflow-y-auto pr-1 jarvis-scrollbar">
                                  {(() => {
                                    const allImages = [];
                                    const allDocs = [];
                                    chatHistoryItems.forEach(session => {
                                      if (session.messages) {
                                        session.messages.forEach(msg => {
                                          if (msg.attachment) {
                                            const fileData = {
                                              id: msg.id,
                                              url: msg.attachment,
                                              type: msg.attachmentType || (msg.attachment.startsWith('data:image') ? 'image/jpeg' : 'application/pdf'),
                                              timestamp: msg.timestamp || new Date().toISOString(),
                                              sender: msg.sender
                                            };
                                            if (fileData.type.startsWith('image/')) {
                                              allImages.push(fileData);
                                            } else {
                                              allDocs.push(fileData);
                                            }
                                          }
                                        });
                                      }
                                    });
                                    
                                    if (allImages.length === 0 && allDocs.length === 0) {
                                      return (
                                        <div className="py-6 text-center text-slate-500 text-[10px] uppercase font-bold font-mono border border-dashed border-white/10 rounded-xl">
                                          No files uploaded yet
                                        </div>
                                      );
                                    }
                                    
                                    


return (
                                      <div className="space-y-4 font-sans">
                                        {/* Images Section */}
                                        {allImages.length > 0 && (
                                          <div>
                                            <h5 className="text-[9px] text-slate-400 uppercase font-bold mb-2 tracking-wider font-mono">Photos & Images ({allImages.length})</h5>
                                            <div className="grid grid-cols-3 gap-2">
                                              {allImages.reverse().map((file, i) => (
                                                <div key={`img-${file.id}-${i}`} className="relative group cursor-pointer aspect-square rounded-lg overflow-hidden border border-white/10 hover:border-cyan-500/50 hover: transition-all bg-slate-900" onClick={() => window.open(file.url, '_blank')}>
                                                  <img src={file.url} alt="upload" className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all duration-300" />
                                                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2">
                                                    <span className="text-[8px] text-cyan-300 font-bold uppercase truncate tracking-wider font-mono">{file.sender === 'jarvis' ? 'Generated' : 'Uploaded'}</span>
                                                    <span className="text-[7.5px] text-slate-300 font-mono">{((file.url?.length || 0) / 1024).toFixed(1)} KB</span>
                                                  </div>
                                                </div>
                                              ))}
                                            </div>
                                          </div>
                                        )}
                                        
                                        {/* Documents Section */}
                                        {allDocs.length > 0 && (
                                          <div className="pt-3 border-t border-white/10">
                                            <h5 className="text-[9px] text-slate-400 uppercase font-bold mb-2 tracking-wider font-mono">Documents & Files ({allDocs.length})</h5>
                                            <div className="space-y-2">
                                              {allDocs.reverse().map((file, i) => (
                                                <div key={`doc-${file.id}-${i}`} className="flex items-center gap-3 p-3 rounded-xl bg-black/40 border border-white/10 hover:border-cyan-500/30 hover:bg-white/5 transition-all cursor-pointer group shadow-sm" onClick={() => window.open(file.url, '_blank')}>
                                                  <div className="w-9 h-9 shrink-0 rounded-lg bg-white/5 flex items-center justify-center border border-white/10 group-hover:bg-cyan-500/10 group-hover:border-cyan-500/30 transition-colors">
                                                    <FileText className="w-4 h-4 text-slate-400 group-hover:text-cyan-400 transition-colors" />
                                                  </div>
                                                  <div className="flex-1 min-w-0">
                                                    <div className="text-[11px] text-slate-200 font-bold truncate group-hover:text-white transition-colors">
                                                      Document File
                                                    </div>
                                                    <div className="text-[9.5px] text-slate-500 flex gap-2 font-mono mt-0.5">
                                                      <span className="uppercase text-cyan-500/80 font-bold">{file.type.split('/')[1] || 'FILE'}</span>
                                                      <span>•</span>
                                                      <span>{((file.url?.length || 0) / 1024).toFixed(1)} KB</span>
                                                    </div>
                                                  </div>
                                                </div>
                                              ))}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })()}
                                </div>
                              </div>
                              
                              {/* Storage actions */}
                              <div className="flex flex-col gap-2.5 pt-2 select-none">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const backupKey = (gmail || "").trim() || username;
                                    if (backupKey) {
                                      syncUserProfileToCloud(backupKey, {
                                        gmail,
                                        dateOfBirth,
                                        backupEnabled,
                                        avatarInitials,
                                        avatarImage,
                                                                                jarvisTone,
                                        selectedVoiceName, setSelectedVoiceName,
                                        googleVoiceName,
                                        voiceRate,
                                        voicePitch,
                                        textLanguage,
                                        voiceLanguage,
                                        connectedAppsStr: JSON.stringify(connectedApps),
                                        username,
                                        geminiKey,
                                        geminiKeyPoolStr: JSON.stringify(geminiKey ? [geminiKey] : []),
                                        appTheme,
                                        jarvisVolumePreset,
                                        voiceEngine,
                                        baseStyleTone,
                                        isFastAnswers,
                                        customInstructions,
                                        isReferenceMemories,
                                        isReferenceHistory,
                                        nicknameMemory,
                                        occupationMemory,
                                        moreAboutUser,
                                        profileHandle,
                                        buttonAccentColorStr: buttonAccentColor
                                      }).then(() => {
                                        showToast("Manual synchronization completed! Your chat history, profile settings, and configuration preferences have been successfully secured to Google Cloud Firestore.");
                                      }).catch((err) => {
                                        showToast("Synchronization failed: " + (err.message || String(err)));
                                      });
                                    } else {
                                      showToast("Unable to synchronize: No active identity key found. Please sign in to save your history.");
                                    }
                                  }}
                                  className="w-full py-3 bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-[10px] uppercase tracking-widest font-black font-mono rounded-xl hover:bg-cyan-500/20 hover:border-cyan-400 hover: transition-all cursor-pointer text-center"
                                >
                                  Force Manual Synchronization
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (confirm("Are you sure you want to purge local cache? This will reset local theme preferences but won't delete your secured cloud dialogue history.")) {



                                      window.location.reload();
                                    }
                                  }}
                                  className="w-full py-3 bg-red-500/10 border border-red-500/30 text-red-400 text-[10px] uppercase tracking-widest font-black font-mono rounded-xl hover:bg-red-500/20 hover:border-red-400 hover: transition-all cursor-pointer text-center"
                                >
                                  Wipe Local Cache
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        )}


                        {/* SUB-PAGE 7: ABOUT JARVIS OS */}
                        {menuSubpage === "about" && (
                          <motion.div
                            key="about"
                            className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 font-mono text-[#e2e8f0] transform-gpu"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            
                          >

                          <div className="p-4 sm:p-5 rounded-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl shadow-lg space-y-5 text-[11px] leading-relaxed font-sans">
                            <div className="flex items-start gap-3">
                              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 text-white flex items-center justify-center shrink-0 ">
                                <Sparkles size={20} />
                              </div>
                              <p className="text-slate-200 font-medium">
                                <span className="text-[#00f3ff] font-extrabold mr-1 font-mono">▶</span>
                                JARVIS OS is a futuristic AI assistant system designed with a vision to create a next-generation intelligent operating experience directly from mobile devices.
                              </p>
                            </div>

                            <p className="text-slate-300">
                              Built using advanced web technologies like HTML, CSS, React, and Gemini, JARVIS combines modern artificial intelligence with a sleek cyber-inspired glassmorphism interface.
                            </p>

                            <div className="border-t border-white/10 pt-4">
                              <h3 className="text-xs font-black text-white uppercase tracking-wider mb-3.5 flex items-center gap-2 font-mono">
                                <div className="w-6 h-6 rounded-md bg-[#00f3ff]/10 border border-[#00f3ff]/30 text-[#00f3ff] flex items-center justify-center ">
                                  <Sparkles size={12} />
                                </div>
                                AI Ecosystem Core Features
                              </h3>
                              <div className="grid grid-cols-1 gap-2.5">
                                {[
                                  { title: "Smart conversational AI", desc: "Complex conversational reasoning and prompt execution." },
                                  { title: "Voice interaction system", desc: "Dual audio/speech parsing with high performance native output." },
                                  { title: "Live AI communication mode", desc: "Immersive animated face responsive to vocal pulses." },
                                  { title: "Image & PDF understanding", desc: "Advanced computer vision capabilities." },
                                  { title: "Memory-based responses", desc: "Deep context modeling based on local BIOS memory parameters." },
                                  { title: "Multi-provider AI switching", desc: "Interchangeable system intelligence adapters." },
                                  { title: "Advanced personalization", desc: "Configurable agent identity, custom themes, and custom tones." },
                                  { title: "Futuristic UI/UX animations", desc: "Reactive digital space grids and custom glass panels." },
                                  { title: "AI-powered utilities & tools", desc: "Integrated modules including syllabus/todo helpers." },
                                ].map((feature, fIdx) => (
                                  <div key={fIdx} className="flex gap-3 bg-black/25 border border-white/5 p-3 rounded-xl hover:border-white/15 hover:bg-white/5 transition-all shadow-inner group">
                                    <span className="text-[#00f3ff] font-extrabold text-[12px] select-none leading-none mt-0.5 opacity-70 group-hover:opacity-100 transition-opacity">•</span>
                                    <div>
                                      <div className="text-white font-bold text-[10px] uppercase tracking-wide leading-normal font-mono group-hover:text-cyan-200 transition-colors">
                                        {feature.title}
                                      </div>
                                      <div className="text-slate-400 text-[9.5px] mt-1.5 leading-normal">
                                        {feature.desc}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <p className="border-t border-white/10 pt-4 text-slate-300 italic text-[10.5px] leading-relaxed relative">
                              <span className="absolute -top-3 left-4 bg-slate-900 px-2 text-cyan-500/50 text-2xl font-serif">"</span>
                              Every part of JARVIS OS was crafted with creativity, experimentation, and passion for innovation. This is not just a project — it is a dream built with imagination, determination, countless late-night coding sessions, and the belief that even a single person with a smartphone can create something futuristic and extraordinary. JARVIS reflects the idea that powerful AI systems can be built from pure passion and vision.
                            </p>

                            <div className="border-t border-white/10 pt-4 space-y-2 text-[10px] font-mono bg-black/40 p-4 rounded-xl border border-white/10 shadow-inner mt-2">
                              <div className="flex justify-between border-b border-white/5 pb-2">
                                <span className="text-slate-400 font-semibold uppercase">Version:</span>
                                <span className="text-cyan-300 font-bold tracking-wider">Jarvis 1.00</span>
                              </div>
                              <div className="flex justify-between border-b border-white/5 pb-2">
                                <span className="text-slate-400 font-semibold uppercase">Developer:</span>
                                <span className="text-white font-bold">Mohit Khan (Original Creator)</span>
                              </div>
                              <div className="flex justify-between border-b border-white/5 pb-2">
                                <span className="text-slate-400 font-semibold uppercase">Status:</span>
                                <span className="text-emerald-400 font-bold uppercase animate-pulse flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 "></span> Online & Evolving</span>
                              </div>
                              <div className="flex flex-col gap-1.5 pt-1">
                                <span className="text-slate-400 font-semibold uppercase">Mission:</span>
                                <span className="text-cyan-200 italic font-medium">"Building the future, one line of code at a time."</span>
                              </div>
                            </div>
                            </div>
                          </motion.div>
                        )}
                        </AnimatePresence>
                      </div>
                    </motion.div>
                  )}

                  {currentScreen === "live" && (
                    <motion.div
                      key="screen-3-live"
                      variants={pageVariants}
                      initial="hidden"
                      animate="visible"
                      exit="exit"
                      
                      className={`absolute inset-0 flex flex-col gap-1.5 sm:gap-2.5 p-2 sm:p-4 pb-2 sm:pb-4 overflow-hidden select-none touch-none border border-[#00f3ff]/20 transition-colors duration-1000 transform-gpu ${
                        faceEmotion === "happy" || faceEmotion === "laughing"
                          ? "bg-gradient-to-b from-[#3b1c0a] via-[#050a1d] to-[#01040f]"
                          : faceEmotion === "cry"
                          ? "bg-gradient-to-b from-[#0b1b3d] via-[#050a1d] to-[#01040f]"
                          : faceEmotion === "love"
                          ? "bg-gradient-to-b from-[#2e0933] via-[#050a1d] to-[#01040f]"
                          : faceEmotion === "angry"
                          ? "bg-gradient-to-b from-[#3b0a0a] via-[#050a1d] to-[#01040f]"
                          : faceEmotion === "surprised"
                          ? "bg-gradient-to-b from-[#240b36] via-[#050a1d] to-[#01040f]"
                          : faceEmotion === "disturbed"
                          ? "bg-gradient-to-b from-[#262002] via-[#050a1d] to-[#01040f]"
                          : faceEmotion === "sleepy"
                          ? "bg-gradient-to-b from-[#0c1424] via-[#040815] to-[#000207]"
                          : faceEmotion === "contemplative"
                          ? "bg-gradient-to-b from-[#1c1236] via-[#050a1d] to-[#01040f]"
                          : faceEmotion === "bored"
                          ? "bg-gradient-to-b from-[#1b1e24] via-[#050a1d] to-[#01040f]"
                          : faceEmotion === "skeptical"
                          ? "bg-gradient-to-b from-[#291e10] via-[#050a1d] to-[#01040f]"
                          : "bg-[#040816]/95"
                       }`}
                    >
                      <div className="flex justify-end items-center pb-1 sm:pb-2 shrink-0 relative z-10 pr-2 gap-2">
                        {/* Top-Right Web Search Toggle Button */}
                        <button
                          id="live-mode-search-toggle-btn"
                          onClick={() => {
                            if (toggleLiveWebSearch) {
                              toggleLiveWebSearch();
                            }
                          }}
                          className={`px-3 py-1.5 rounded-xl border text-[10px] sm:text-[11px] font-mono font-bold tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-lg backdrop-blur-md select-none ${
                            isLiveSearchEnabled
                              ? "bg-[#10b981]/20 border-[#10b981] text-[#10b981]"
                              : "bg-[#050b18]/80 border-slate-700/80 text-slate-400 hover:border-[#10b981]/50 hover:text-white"
                          }`}
                          title={isLiveSearchEnabled ? "Disable Web Search" : "Enable Web Search"}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span className="font-sans font-black text-[11px]">WEB</span>
                          <span className="text-[8px] uppercase tracking-widest font-semibold">
                            {isLiveSearchEnabled ? "ON" : "OFF"}
                          </span>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            isLiveSearchEnabled ? "bg-[#10b981] animate-pulse" : "bg-slate-500"
                          }`} />
                        </button>
                        {/* Top-Right CC Toggle Button */}
                        <button
                          id="live-mode-cc-toggle-btn"
                          onClick={() => {
                            setShowLiveCaption(prev => {
                              const next = !prev;
                              try { localStorage.setItem("jarvis_show_live_caption", String(next)); } catch(_) {}
                              return next;
                            });
                          }}
                          className={`px-3 py-1.5 rounded-xl border text-[10px] sm:text-[11px] font-mono font-bold tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-lg backdrop-blur-md select-none ${
                            showLiveCaption
                              ? "bg-[#00f3ff]/20 border-[#00f3ff] text-[#00f3ff] "
                              : "bg-[#050b18]/80 border-slate-700/80 text-slate-400 hover:border-[#00f3ff]/50 hover:text-white"
                          }`}
                          title={showLiveCaption ? "Turn Captions Off" : "Turn Captions On"}
                        >
                          <span className="font-sans font-black text-[11px]">CC</span>
                          <span className="text-[8px] uppercase tracking-widest font-semibold">
                            {showLiveCaption ? "ON" : "OFF"}
                          </span>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            showLiveCaption ? "bg-[#00f3ff] animate-pulse" : "bg-slate-500"
                          }`} />
                        </button>
                      </div>

                      {/* Animated Center Stage: Either Robotic Face OR Live Camera/Screen Video */}
                      <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 sm:gap-2.5 w-full relative z-10 my-0.5">
                        {isCameraActive || isScreenSharing ? (
                          /* Camera / Screen Share Video Feed taking center stage */
                          <div className="relative w-full h-full min-h-0 flex-1 rounded-xl sm:rounded-2xl overflow-hidden border border-[#00f3ff]/40 bg-black/80 flex items-center justify-center ">
                            <video
                              ref={videoRef}
                              autoPlay
                              playsInline
                              muted
                              className={`w-full h-full object-cover transition-transform duration-500 ${isCameraActive && cameraFacingMode === "user" ? "scale-x-[-1]" : ""}`}
                            />

                            {/* Futuristic HUD Viewport Framing Reticles */}
                            <div className="absolute inset-3 pointer-events-none z-10">
                              <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#00f3ff] " />
                              <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-[#00f3ff] " />
                              <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-[#00f3ff] " />
                              <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#00f3ff] " />
                            </div>
                            
                            <div className="absolute bottom-2 left-2 right-2 flex justify-between items-center z-10 gap-2">
                              <span className="text-[7.5px] sm:text-[8.5px] font-mono bg-black/80 text-[#00f3ff] border border-[#00f3ff]/30 px-2.5 py-0.5 rounded-full uppercase tracking-widest font-black flex items-center gap-1.5 backdrop-blur-md shadow-sm">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                                {isScreenSharing ? "DISPLAY SHARE ACTIVE" : `LIVE VISION • ${cameraFacingMode === "user" ? "FRONT" : "REAR"}`}
                              </span>
                              
                              <div className="flex items-center gap-1.5">
                                {isCameraActive && (
                                  <button
                                    type="button"
                                    onClick={switchCameraFacingMode}
                                    className="px-2.5 py-1 bg-black/80 hover:bg-black border border-[#00f3ff]/35 text-[#00f3ff] hover:text-white font-black font-mono text-[8.5px] sm:text-[9px] uppercase tracking-wider rounded-md transition-all cursor-pointer flex items-center gap-1.5 backdrop-blur-md active:scale-95"
                                  >
                                    Flip
                                    <RefreshCw size={9} />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ) : (
                          /* Interactive Robotic Face taking center stage */
                          <div className="w-full h-full min-h-0 flex flex-col items-center justify-center gap-1 sm:gap-2">
                            <div className="w-full min-h-0 flex flex-1 items-center justify-center shrink-0">
                              <FluidOrb status={faceStatus} emotion={faceEmotion} />
                            </div>

                            {/* Real-time Dynamic Mood Pill */}
                            <motion.div 
                              key={faceEmotion}
                              initial={{ scale: 0.95, opacity: 0.8 }}
                              animate={{ scale: 1, opacity: 1 }}
                              transition={{ duration: 0.2 }}
                              className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-[8.5px] sm:text-[9.5px] font-mono tracking-widest uppercase shadow-md transition-all shrink-0 ${
                                faceEmotion === "happy" || faceEmotion === "laughing"
                                  ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-400 "
                                  : faceEmotion === "surprised"
                                  ? "border-amber-400/40 bg-amber-500/10 text-amber-400 "
                                  : faceEmotion === "angry"
                                  ? "border-red-400/40 bg-red-500/10 text-red-400 "
                                  : faceEmotion === "love"
                                  ? "border-pink-400/40 bg-pink-500/10 text-pink-400 "
                                  : faceEmotion === "contemplative"
                                  ? "border-cyan-400/40 bg-cyan-500/10 text-cyan-300 "
                                  : "border-[#00f3ff]/30 bg-[#00f3ff]/5 text-[#00f3ff]"
                              }`}
                            >
                              <Activity className={`w-3 h-3 animate-pulse ${
                                faceEmotion === "happy" || faceEmotion === "laughing"
                                  ? "text-emerald-400"
                                  : faceEmotion === "surprised"
                                  ? "text-amber-400"
                                  : faceEmotion === "angry"
                                  ? "text-red-400"
                                  : faceEmotion === "love"
                                  ? "text-pink-400"
                                  : faceEmotion === "contemplative"
                                  ? "text-cyan-300"
                                  : "text-[#00f3ff]"
                              }`} />
                              <span className="font-bold leading-none">
                                {faceStatus === "thinking" 
                                  ? "THINKING..."
                                  : faceStatus === "listening"
                                  ? "LISTENING..."
                                  : `JARVIS MOOD: ${faceEmotion.toUpperCase()}`}
                              </span>
                            </motion.div>
                          </div>
                        )}

                        {apiQuotaExceeded && (
                          <motion.div
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            onClick={() => {
                              setCurrentScreen("menu");
                              navigateMenu("api");
                            }}
                            className="w-full max-w-sm p-2 bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/35 rounded-xl flex items-center gap-2 backdrop-blur-md cursor-pointer shrink-0 animate-in fade-in zoom-in duration-300"
                          >
                            <Sparkles size={11} className="animate-pulse text-amber-400 shrink-0" />
                            <div className="text-left">
                              <h4 className="text-[8.5px] font-black tracking-wider uppercase text-amber-300 font-sans leading-none">
                                API QUOTA CONGESTED (429)
                              </h4>
                              <p className="text-[7.5px] text-amber-200/80 font-mono mt-0.5 leading-snug">
                                Tap to configure your own free Gemini API key to restore premium voice pipelines.
                              </p>
                            </div>
                          </motion.div>
                        )}

                      </div>

                      {/* Controls Area (Optimized & scroll-safe) */}
                      <div className="space-y-2.5 sm:space-y-4 pt-0.5 transition-all shrink-0 w-full mb-1">
                        {/* PURE REAL-TIME LIVE CAPTION BOX (Smooth Collapsible with CC Toggle) */}
                        <AnimatePresence>
                          {showLiveCaption && (
                            <motion.div
                              initial={{ opacity: 0, height: 0, y: 10, scale: 0.98 }}
                              animate={{ opacity: 1, height: "auto", y: 0, scale: 1 }}
                              exit={{ opacity: 0, height: 0, y: 10, scale: 0.98 }}
                              transition={{ duration: 0.22, ease: "easeOut" }}
                              ref={(el: HTMLDivElement | null) => { if (el) { el.scrollTop = el.scrollHeight; } }}
                              className={`w-full rounded-2xl p-3 sm:p-3.5 flex flex-col justify-start shrink-0 min-h-[64px] max-h-[140px] relative overflow-y-auto scrollbar-hide ${appTheme === "slate" ? "liquid-glass shadow-sm" : "border border-[#00f3ff]/25 bg-gradient-to-b from-[#081226]/95 via-[#050a16]/95 to-[#02050d]/95 backdrop-blur-xl "}`}
                            >
                              {/* Subtle Ambient Accent */}
                              <div className={`absolute top-0 left-0 right-0 h-[1px] pointer-events-none ${appTheme === "slate" ? "bg-gradient-to-r from-transparent via-[var(--accent)]/30 to-transparent" : "bg-gradient-to-r from-transparent via-[#00f3ff]/50 to-transparent"}`} />

                              {/* Real-Time Live Captions Body - Clean without clutter headers */}
                              <div className="w-full flex items-center justify-center">
                                <AnimatePresence mode="wait">
                                  {liveCaption?.speaker === "user" && liveCaption?.text ? (
                                    <motion.div
                                      key="live-cap-user"
                                      initial={{ opacity: 0, y: 2 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0, y: -2 }}
                                      transition={{ duration: 0.12 }}
                                      className="w-full text-left"
                                    >
                                      <div className="flex items-center gap-1.5 mb-0.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                        <span className="text-[8px] sm:text-[8.5px] font-mono tracking-widest text-emerald-400 font-bold uppercase">
                                          YOU
                                        </span>
                                      </div>
                                      <p className={`text-[11.5px] sm:text-[12.5px] font-sans font-medium leading-snug ${appTheme === "slate" ? "text-slate-800" : "text-[#e0f7fa]"}`}>
                                        "{liveCaption?.text}"
                                      </p>
                                    </motion.div>
                                  ) : liveCaption?.speaker === "jarvis" && liveCaption?.text ? (
                                    <motion.div
                                      key="live-cap-jarvis"
                                      initial={{ opacity: 0, y: 2 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0, y: -2 }}
                                      transition={{ duration: 0.12 }}
                                      className="w-full text-left"
                                    >
                                      <div className="flex items-center gap-1.5 mb-0.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#00f3ff] animate-ping" />
                                        <span className="text-[8px] sm:text-[8.5px] font-mono tracking-widest text-[#00f3ff] font-bold uppercase">
                                          JARVIS
                                        </span>
                                      </div>
                                      <p className={`text-[11.5px] sm:text-[12.5px] font-sans font-medium leading-snug ${appTheme === "slate" ? "text-slate-900" : "text-white"}`}>
                                        {liveCaption?.text}
                                      </p>
                                    </motion.div>
                                  ) : (
                                    <motion.div
                                      key="live-cap-idle"
                                      initial={{ opacity: 0 }}
                                      animate={{ opacity: 1 }}
                                      exit={{ opacity: 0 }}
                                      className="w-full text-center"
                                    >
                                      <p className={`text-[10.5px] sm:text-[11.5px] font-sans tracking-wide ${appTheme === "slate" ? "text-slate-500 font-medium" : "text-[#00f3ff]/65"}`}>
                                        {textLanguage === "Bengali" || textLanguage === "Benglish"
                                          ? "কথা বলুন অথবা আশেপাশে দেখাতে ক্যামেরা চালু করুন..."
                                          : textLanguage === "Hindi"
                                          ? "बोलिए या आसपास की चीजें दिखाने के लिए कैमरा ऑन करें..."
                                          : "Speak naturally or turn on camera to share your view..."}
                                      </p>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                        
                        <div className="flex justify-around items-center px-4 py-0.5">
                          {/* Screen Share Control */}
                          <div className="flex flex-col items-center gap-1 text-[8.5px] sm:text-[9px] font-mono text-[#00f3ff]/70 shrink-0">
                            <button
                              onClick={toggleScreenSharing}
                              className={`w-9 h-9 sm:w-10 sm:h-10 border rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                isScreenSharing ? "bg-[#00f3ff]/25 border-[#00f3ff] text-white" : "bg-black/40 border-[#00f3ff]/25 text-[#00f3ff]/85 hover:text-white"
                              }`}
                            >
                              <Monitor size={12} />
                            </button>
                            <span className="font-bold tracking-wider uppercase text-[7.5px] sm:text-[8px]">SHARE</span>
                          </div>

                          {/* Camera Control */}
                          <div className="flex flex-col items-center gap-1 text-[8.5px] sm:text-[9px] font-mono text-[#00f3ff]/70 shrink-0">
                            <button
                              onClick={toggleVisionActive}
                              className={`w-9 h-9 sm:w-10 sm:h-10 border rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                isCameraActive ? "bg-[#00f3ff]/25 border-[#00f3ff] text-white" : "bg-black/40 border-[#00f3ff]/25 text-[#00f3ff]/85 hover:text-white"
                              }`}
                            >
                              <Camera size={12} />
                            </button>
                            <span className="font-bold tracking-wider uppercase text-[7.5px] sm:text-[8px]">CAMERA</span>
                          </div>

                          {/* Mute Control */}
                          <div className="flex flex-col items-center gap-1 text-[8.5px] sm:text-[9px] font-mono text-[#00f3ff]/70 shrink-0">
                            <button
                              onClick={() => {
                                const newMuted = !isMuted;
                                setIsMuted(newMuted);
                                if (liveMicStreamRef.current) {
                                  liveMicStreamRef.current.getAudioTracks().forEach(t => t.enabled = !newMuted);
                                }
                              }}
                              className={`w-11 h-11 sm:w-12 sm:h-12 border rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                isMuted ? "bg-red-600 border-red-400 text-white" : "bg-slate-950/70 border-[#00f3ff]/35 text-[#00f3ff]"
                              }`}
                            >
                              {isMuted ? <MicOff size={14} /> : <Mic size={14} />}
                            </button>
                            <span className="font-bold tracking-wider uppercase text-[7.5px] sm:text-[8px]">{isMuted ? "MUTED" : "MIC"}</span>
                          </div>

                          {/* End Session Control */}
                          <div className="flex flex-col items-center gap-1 text-[8.5px] sm:text-[9px] font-mono text-[#00f3ff]/70 shrink-0">
                            <button
                              onClick={() => {
                                stopLiveVoiceSession();
                                setCurrentScreen("homepage");
                              }}
                              className="w-9 h-9 sm:w-10 sm:h-10 border rounded-full flex items-center justify-center transition-all cursor-pointer bg-red-950/70 border-red-500/50 text-red-100"
                            >
                              <PhoneOff size={12} />
                            </button>
                            <span className="font-bold tracking-wider uppercase text-[7.5px] sm:text-[8px]">END</span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Context Action Menu for User Messages (Edit/Copy) */}
      <AnimatePresence>
        {activeActionMenuMessage && (
          <div
            className="fixed inset-0 z-[9999]"
            onContextMenu={(e) => {
              e.preventDefault();
              setActiveActionMenuMessage(null);
            }}
            onClick={() => setActiveActionMenuMessage(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="absolute bg-[#0f172a]/95 backdrop-blur-xl border border-white/20 rounded-xl shadow-2xl py-1 w-44 overflow-hidden z-[10000]"
              style={{
                top: Math.min(actionMenuCoords.y, window.innerHeight - 150),
                left: Math.min(actionMenuCoords.x, window.innerWidth - 180),
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="w-full text-left px-4 py-3 text-sm text-slate-200 hover:bg-white/10 flex items-center gap-3 transition-colors cursor-pointer font-sans"
                onClick={() => {
                  setIsEditingMessageId(activeActionMenuMessage.id);
                  setInputText(activeActionMenuMessage.text);
                  setActiveActionMenuMessage(null);
                  if (textareaRef.current) {
                    textareaRef.current.value = activeActionMenuMessage.text;
                    textareaRef.current.style.height = "auto";
                    textareaRef.current.style.height = textareaRef.current.scrollHeight + "px";
                    textareaRef.current.focus();
                  }
                }}
              >
                <Edit3 size={15} className="text-cyan-400" />
                <span>Edit Message</span>
              </button>
              <button
                className="w-full text-left px-4 py-3 text-sm text-slate-200 hover:bg-white/10 flex items-center gap-3 transition-colors cursor-pointer font-sans"
                onClick={() => {
                  copyMessageText(activeActionMenuMessage.id, activeActionMenuMessage.text);
                  setActiveActionMenuMessage(null);
                }}
              >
                <Copy size={15} className="text-emerald-400" />
                <span>Copy Text</span>
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* HISTORY DRAWER */}
      <HistoryDrawer
        isHistoryDrawerOpen={isHistoryDrawerOpen}
        setIsHistoryDrawerOpen={setIsHistoryDrawerOpen}
        historyMenuOpenId={historyMenuOpenId}
        setHistoryMenuOpenId={setHistoryMenuOpenId}
        historySearchQuery={historySearchQuery}
        setHistorySearchQuery={setHistorySearchQuery}
        chatHistoryItems={chatHistoryItems}
        activeSessionId={activeSessionId}
        isCloudDataLoaded={isCloudDataLoaded}
        handleHistoryTouchStart={handleHistoryTouchStart}
        handleHistoryTouchEnd={handleHistoryTouchEnd}
        isHistoryLongPressRef={isHistoryLongPressRef}
        loadChatFromHistory={loadChatFromHistory}
        updateAndSyncChatHistory={updateAndSyncChatHistory}
        setRenameDialogId={setRenameDialogId}
        setRenameDialogText={setRenameDialogText}
        setDeleteDialogId={setDeleteDialogId}
        setCurrentScreen={setCurrentScreen}
        setMenuSubpage={setMenuSubpage}
      />

      {/* RE-NAME DIALOG */}
      <RenameDialog
        renameDialogId={renameDialogId}
        setRenameDialogId={setRenameDialogId}
        renameDialogText={renameDialogText}
        setRenameDialogText={setRenameDialogText}
        updateAndSyncChatHistory={updateAndSyncChatHistory}
      />

      {/* DELETE DIALOG */}
      <DeleteDialog
        deleteDialogId={deleteDialogId}
        setDeleteDialogId={setDeleteDialogId}
        chatHistoryItems={chatHistoryItems}
        updateAndSyncChatHistory={updateAndSyncChatHistory}
        setUndoSnackbarItem={setUndoSnackbarItem}
        activeSessionId={activeSessionId}
        setActiveSessionId={setActiveSessionId}
        setMessages={setMessages}
        getInitialWelcomeMessage={getInitialWelcomeMessage}
      />

      {/* LOG OUT WARNING MODAL */}
      <LogoutModal
        isLogoutModalOpen={isLogoutModalOpen}
        setIsLogoutModalOpen={setIsLogoutModalOpen}
        textLanguage={textLanguage}
        handleLogOut={handleLogOut}
      />

      {/* HUD TOAST NOTIFICATION POPUP */}
      <AnimatePresence>
        {activeToast && (
          <motion.div
            key={activeToast.id}
            initial={{ opacity: 0, y: -25, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="fixed top-5 left-1/2 -translate-x-1/2 z-[300] max-w-[92vw] sm:max-w-md w-full px-3 pointer-events-auto"
          >
            <div className="liquid-glass border border-white/15 shadow-2xl rounded-2xl p-3.5 sm:p-4 flex items-start gap-3 text-white backdrop-blur-2xl">
              <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0 text-slate-200 mt-0.5">
                <Monitor className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0 pr-1">
                <div className="text-[10px] font-mono tracking-widest text-slate-300 uppercase font-bold mb-1 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00f3ff]"></span>
                  JARVIS SYSTEM NOTICE
                </div>
                <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed font-sans">
                  {activeToast.message}
                </p>
              </div>
              <button
                onClick={() => setActiveToast(null)}
                className="text-slate-400 hover:text-white p-1 hover:bg-white/10 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* UNDO SNACKBAR */}
      <AnimatePresence>
        {undoSnackbarItem && (
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-[#12182b] border border-white/10 text-white px-4 py-3 rounded-xl shadow-2xl z-[150] flex items-center gap-4 min-w-[280px] max-w-[90vw]"
          >
             <span className="text-sm flex-1 truncate">Chat deleted</span>
             <button
               onClick={() => {
                 updateAndSyncChatHistory(prev => {
                   if ((prev || []).some(c => c.id === undoSnackbarItem.id)) return prev;
                   const newArr = [undoSnackbarItem, ...(prev || [])];
                   return newArr.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
                 });
                 setUndoSnackbarItem(null);
               }}
               className="text-[#00f3ff] font-bold text-sm uppercase tracking-wide hover:underline shrink-0 cursor-pointer"
             >
               Undo
             </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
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
