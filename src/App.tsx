import { annotatePdf } from "./utils/pdfAnnotator";
import React, { useState, useEffect, useRef, useMemo, useCallback, memo } from "react";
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
import {
  MessageSquare, MoreVertical, GitFork, RotateCcw, Lightbulb,
  Sparkles,
  Search,
  Volume2,
  VolumeX,
  Plus,
  Trash2,
  Clock,
  Calendar,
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
  Upload,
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
  Download,
  CalendarClock,
  Plug
} from "lucide-react";

import { Message } from "./types";
import { ThinkingModeKey, ThinkingLevelChoice, DEFAULT_THINKING_LEVELS, getModeThinkingKey } from "./config/models";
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
  logout,
  checkUserAuthorization,
  submitAccessRequest,
  isUserAdmin,
  ADMIN_EMAIL,
  getDriveToken,
  clearAllWorkspaceTokens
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
  sortBehaviorRulesNewestFirst,
  syncVoiceMessageToCloud,
  deleteVoiceMessageFromCloud,
  recoverAllVoiceMessagesFromCloud,
  syncScheduledTaskToCloud,
  deleteScheduledTaskFromCloud,
  recoverAllScheduledTasksFromCloud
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
import ConnectorsAndToolsDashboard from "./components/ConnectorsAndToolsDashboard";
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
import { SourcesDrawer } from "./components/modals/SourcesDrawer";
import { ScheduledTasksView } from "./components/views/ScheduledTasksView";
import { AdminConsoleView } from "./components/views/AdminConsoleView";
import { AccessPendingScreen } from "./components/views/AccessPendingScreen";
import { ExtractedSource, ScheduledTask } from "./types";

import { getLanguageMandatePrompt } from "./utils/languageMandate";
import { emotionLabels, detectEmotionFromText, EmotionType } from "./utils/emotionDetector";
import { ChatMessageContent } from "./components/chat/ChatMessageContent";
import { parseMarkdownToPdfData } from "./utils/pdfDataParser";
import { formatCurrentMemoryTimestamp, formatMemoryTimestamp } from "./utils/memoryHelpers";
export { emotionLabels, detectEmotionFromText, parseMarkdownToPdfData };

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
      "gemini-3.1-flash-lite"
    ],
    options: [
      { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash Lite (Ultra Fast)" },
      { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash Lite (High Speed)" }
    ]
  },
  "Jarvis Core": {
    label: "Core / Flash",
    description: "2026 Flagship workhorse, coding & agentic reasoning",
    default: "gemini-3.8-flash",
    chain: [
      "gemini-3.8-flash",
      "gemini-3.6-flash"
    ],
    options: [
      { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Primary Flagship)" },
      { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash (Token Efficient)" }
    ]
  },
  "Jarvis Expert": {
    label: "Expert / Deep Research",
    description: "Deep reasoning, high-level math, research & complex logic",
    default: "gemini-3.8-flash",
    chain: [
      "gemini-3.8-flash",
      "gemini-3.6-flash"
    ],
    options: [
      { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (High Thinking)" },
      { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash (Token Efficient)" }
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

  // Check saved preferences for this mode, falling back to default if not in valid options
  const savedModel = savedPreferences?.[normalizedMode] || savedPreferences?.[activeMode];
  const isValidSaved = savedModel && config.options.some((opt: { id: string }) => opt.id === savedModel);

  const modelId = isValidSaved ? savedModel : config.default;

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

import { formatModelName } from "./utils/modelHelpers";
import { ChatMessageBubble } from "./components/chat/ChatMessageBubble";
export { formatModelName };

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
  
  // New three-screen state matching user request (opens to menu/secrets panel as requested)
  const [currentScreen, setCurrentScreen] = useState<"homepage" | "menu" | "live">("menu");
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
    return {
      lat: 0,
      lng: 0,
      address: "",
      granted: false,
      loading: false
    };
  });
  const userLocationRef = useRef(userLocation);
  useEffect(() => {
    userLocationRef.current = userLocation;
  }, [userLocation]);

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
  const [menuReturnTarget, setMenuReturnTarget] = useState<"index" | "homepage">("index");

  const navigateMenu = (page: string, returnTarget: "index" | "homepage" = "index") => {
    // If going back to index, slide left. Otherwise slide right.
    if (page === "index") {
      setPageDirection(-1);
    } else {
      setPageDirection(1);
    }
    setMenuReturnTarget(returnTarget);
    setMenuSubpage(page as any);
  };
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [sourcesDrawerData, setSourcesDrawerData] = useState<{
    isOpen: boolean;
    sources: ExtractedSource[];
    searchQueries?: string[];
    timestamp?: string;
  }>({
    isOpen: false,
    sources: [],
  });

  const handleOpenSourcesDrawer = useCallback(
    (sources: ExtractedSource[], searchQueries?: string[], timestamp?: string) => {
      setSourcesDrawerData({
        isOpen: true,
        sources,
        searchQueries,
        timestamp,
      });
    },
    []
  );

  const handleCloseSourcesDrawer = useCallback(() => {
    setSourcesDrawerData((prev) => ({ ...prev, isOpen: false }));
  }, []);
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
    | "behavior-rules"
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
    | "scheduled-tasks"
    | "admin-console"
  >("api");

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
    try {
      const saved = localStorage.getItem("jarvis_web_search_enabled");
      return saved !== null ? JSON.parse(saved) : true;
    } catch (_) {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("jarvis_web_search_enabled", JSON.stringify(webSearchEnabled));
    } catch (_) {}
  }, [webSearchEnabled]);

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
  const [thinkingByMode, setThinkingByMode] = useState<Record<ThinkingModeKey, ThinkingLevelChoice>>(() => {
    const defaults: Record<ThinkingModeKey, ThinkingLevelChoice> = { ...DEFAULT_THINKING_LEVELS };
    try {
      const raw = localStorage.getItem("jarvis_thinking_by_mode");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          const validLevels: ThinkingLevelChoice[] = ["low", "medium", "high"];
          if (validLevels.includes(parsed.Lightning)) defaults.Lightning = parsed.Lightning;
          if (validLevels.includes(parsed.Core)) defaults.Core = parsed.Core;
          if (validLevels.includes(parsed.Expert)) defaults.Expert = parsed.Expert;
        }
      }
    } catch (_) {}
    return defaults;
  });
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

  // Dual-Layer Memory: Ephemeral Scheduled Tasks / Timed Memories (User-Scoped)
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>(() => {
    try {
      const uid = auth?.currentUser?.uid;
      if (uid) {
        const saved = localStorage.getItem(`jarvis_scheduled_tasks_${uid}`);
        return saved ? JSON.parse(saved) : [];
      }
      return [];
    } catch (_) {
      return [];
    }
  });

  // Sync scheduled tasks to user-scoped localStorage whenever modified
  useEffect(() => {
    try {
      const uid = auth?.currentUser?.uid;
      if (uid) {
        localStorage.setItem(`jarvis_scheduled_tasks_${uid}`, JSON.stringify(scheduledTasks));
      }
    } catch (_) {}
  }, [scheduledTasks]);

  // Scheduled Memory TTL Auto-Purge: removes tasks after their expiry threshold has passed
  useEffect(() => {
    const purgeExpired = () => {
      const now = Date.now();
      setScheduledTasks((prev) => {
        const active = prev.filter((t) => t.expiresAt > now);
        if (active.length !== prev.length) {
          return active;
        }
        return prev;
      });
    };

    purgeExpired();
    const interval = setInterval(purgeExpired, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleAddScheduledTask = useCallback((taskData: Omit<ScheduledTask, "id" | "createdAt" | "status">) => {
    const newTask: ScheduledTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ...taskData,
      status: "pending",
      createdAt: Date.now(),
    };
    setScheduledTasks((prev) => [newTask, ...prev]);
    const activeEmail = (auth?.currentUser?.email || auth?.currentUser?.displayName || "user").trim();
    syncScheduledTaskToCloud(activeEmail, newTask).catch(() => {});
    showToast(`⏰ Scheduled: ${newTask.title}`);
  }, []);

  const handleDeleteScheduledTask = useCallback((id: string) => {
    setScheduledTasks((prev) => prev.filter((t) => t.id !== id));
    const activeEmail = (auth?.currentUser?.email || auth?.currentUser?.displayName || "user").trim();
    deleteScheduledTaskFromCloud(activeEmail, id).catch(() => {});
    showToast("Task removed");
  }, []);

  const handleToggleScheduledTaskStatus = useCallback((id: string) => {
    setScheduledTasks((prev) => {
      const updated = prev.map((t) => {
        if (t.id === id) {
          const next = t.status === "completed" ? "pending" : "completed";
          const updatedTask = { ...t, status: next as "pending" | "completed" };
          const activeEmail = (auth?.currentUser?.email || auth?.currentUser?.displayName || "user").trim();
          syncScheduledTaskToCloud(activeEmail, updatedTask).catch(() => {});
          return updatedTask;
        }
        return t;
      });
      return updated;
    });
  }, []);

  const handleClearExpiredTasks = useCallback(() => {
    const now = Date.now();
    setScheduledTasks((prev) => {
      const remaining = prev.filter((t) => t.expiresAt > now && t.status !== "completed");
      const removed = prev.filter((t) => t.expiresAt <= now || t.status === "completed");
      const activeEmail = (auth?.currentUser?.email || auth?.currentUser?.displayName || "user").trim();
      removed.forEach((task) => {
        deleteScheduledTaskFromCloud(activeEmail, task.id).catch(() => {});
      });
      return remaining;
    });
    showToast("Cleared completed & expired tasks");
  }, []);

  const handleScheduledTaskCreatedFromAI = useCallback((task: ScheduledTask) => {
    setScheduledTasks((prev) => {
      const exists = prev.some((t) => t.id === task.id || (t.title.toLowerCase() === task.title.toLowerCase() && Math.abs(t.createdAt - task.createdAt) < 5000));
      if (exists) return prev;
      const activeEmail = (auth?.currentUser?.email || auth?.currentUser?.displayName || "user").trim();
      syncScheduledTaskToCloud(activeEmail, task).catch(() => {});
      return [task, ...prev];
    });
  }, []);

  const handleUpdateScheduledTaskFromAI = useCallback((taskId: string, changes: Partial<ScheduledTask>) => {
    setScheduledTasks((prev) => {
      let updatedTask: ScheduledTask | null = null;
      const next = prev.map((t) => {
        if (t.id === taskId) {
          updatedTask = { ...t, ...changes };
          return updatedTask;
        }
        return t;
      });
      if (updatedTask) {
        const activeEmail = (auth?.currentUser?.email || auth?.currentUser?.displayName || "user").trim();
        syncScheduledTaskToCloud(activeEmail, updatedTask).catch(() => {});
      }
      return next;
    });
    showToast("Task updated");
  }, []);

  const handleClearAllScheduledTasksFromAI = useCallback(() => {
    setScheduledTasks((prev) => {
      const activeEmail = (auth?.currentUser?.email || auth?.currentUser?.displayName || "user").trim();
      const count = prev.length;
      prev.forEach((t) => {
        deleteScheduledTaskFromCloud(activeEmail, t.id).catch(() => {});
      });
      showToast(`Cleared ${count} tasks`);
      return [];
    });
  }, []);

  const handleMemoryCreatedFromAI = useCallback((memText: string) => {
    if (!memText) return;
    const now = new Date();
    setJarvisMemories((prev) => {
      if (prev.some((u) => u.text.toLowerCase() === memText.toLowerCase())) return prev;
      return [
        {
          id: `mem-${now.getTime()}-${Math.random().toString(36).substring(2, 6)}`,
          text: memText,
          createdAt: now.getTime(),
          timestamp: formatCurrentMemoryTimestamp(now),
        },
        ...prev,
      ];
    });
  }, []);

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

  const currentModeKey = getModeThinkingKey(activeChatMode);
  const currentThinkingLevel = thinkingByMode[currentModeKey] || DEFAULT_THINKING_LEVELS[currentModeKey];
  const expertThinkingLevel = currentThinkingLevel;

  const updateThinkingForMode = (modeKey: ThinkingModeKey, level: ThinkingLevelChoice) => {
    setThinkingByMode((prev) => {
      const next = { ...prev, [modeKey]: level };
      try {
        localStorage.setItem("jarvis_thinking_by_mode", JSON.stringify(next));
      } catch (_) {}
      return next;
    });
  };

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
        "Jarvis Expert": "gemini-3.8-flash",
        "Jarvis Ultra Flash": "gemini-3.5-flash-lite",
        "Jarvis Flash": "gemini-3.8-flash",
        "Jarvis Deep Research": "gemini-3.8-flash"
      }
    };
  });
  const [profileHandle, setProfileHandle] = useState(() => { try { return ""; } catch (_) { return ""; } });

  // User details
  const [username, setUsername] = useState(() => { 
    try { 
      return auth?.currentUser?.displayName || (auth?.currentUser?.email ? auth.currentUser.email.split("@")[0] : "User"); 
    } catch (_) { 
      return "User"; 
    } 
  });
  const [tempProfileName, setTempProfileName] = useState(() => { 
    try { 
      return auth?.currentUser?.displayName || (auth?.currentUser?.email ? auth.currentUser.email.split("@")[0] : "User"); 
    } catch (_) { 
      return "User"; 
    } 
  });
    
  const [jarvisTone, setJarvisTone] = useState(() => "Caring & Support");

  // Additional user profile settings (Manage panel)
  const [avatarInitials, setAvatarInitials] = useState(() => (auth?.currentUser?.displayName ? auth.currentUser.displayName.charAt(0).toUpperCase() : (auth?.currentUser?.email ? auth.currentUser.email.charAt(0).toUpperCase() : "U")));
  const [avatarImage, setAvatarImage] = useState(() => "");
  const [gmail, setGmail] = useState(() => auth?.currentUser?.email || "");
  const [dateOfBirth, setDateOfBirth] = useState(() => "");
  const [backupEnabled, setBackupEnabled] = useState<boolean>(() => false);

  // User Access Authorization & Whitelist Gate (Default false until verified to avoid screen flashing)
  const [isAuthorizedUser, setIsAuthorizedUser] = useState<boolean>(false);
  const [authCheckComplete, setAuthCheckComplete] = useState<boolean>(false);
  const [isMasterAdmin, setIsMasterAdmin] = useState<boolean>(false);

  // Re-verify authorization status whenever googleUser or gmail changes
  useEffect(() => {
    let isCancelled = false;

    const verifyAccess = async () => {
      const email = (googleUser?.email || gmail || "").trim().toLowerCase();

      // If not logged in, pass through to let login screen display
      if (!isLoggedIn || !email) {
        if (!isCancelled) {
          setIsAuthorizedUser(false);
          setIsMasterAdmin(false);
          setAuthCheckComplete(true);
        }
        return;
      }

      // Check if Master Operator
      const isAdmin = isUserAdmin(email);
      if (isAdmin) {
        if (!isCancelled) {
          setIsMasterAdmin(true);
          setIsAuthorizedUser(true);
          setAuthCheckComplete(true);
          if (!username || username === "Guest User" || username === "Guest" || username === "User") {
            setUsername("Mohit Khan");
            setTempProfileName("Mohit Khan");
            setAvatarInitials("MK");
          }
        }
        return;
      }

      // Query authorization from Firestore
      try {
        const authStatus = await checkUserAuthorization(email);
        if (!isCancelled) {
          setIsMasterAdmin(false);
          setIsAuthorizedUser(authStatus.isAuthorized);
          setAuthCheckComplete(true);
          
          // If authorized user has a name in the whitelist or request record, preserve it
          if (authStatus.name && authStatus.name.trim() && (!username || username === "Guest User" || username === "Guest" || username === "User" || username === email)) {
            const resolvedName = authStatus.name.trim();
            setUsername(resolvedName);
            setTempProfileName(resolvedName);
            const inits = resolvedName.split(" ").filter(Boolean).map((n: string) => n.charAt(0)).join("").toUpperCase();
            setAvatarInitials(inits.slice(0, 2) || "U");
            updateAuthDisplayName(resolvedName).catch(() => {});
          }
        }
      } catch (err) {
        console.warn("Authorization verification fallback:", err);
        if (!isCancelled) {
          setIsAuthorizedUser(false);
          setAuthCheckComplete(true);
        }
      }
    };

    if (isAuthReady) {
      verifyAccess();
    }

    return () => {
      isCancelled = true;
    };
  }, [isLoggedIn, isAuthReady, googleUser?.email, gmail]);

  // Single API Key (Firestore persistent with instant local hydration, user-scoped)
  const [geminiKey, setGeminiKey] = useState<string>("");
  const [showApiKeyText, setShowApiKeyText] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [keyTestResult, setKeyTestResult] = useState<{ success: boolean; message: string; latencyMs?: number } | null>(null);
  const [aiPlanMode, setAiPlanMode] = useState<"Paid" | "Free">("Paid");
  const [hasServerSavedKey, setHasServerSavedKey] = useState<boolean>(false);

  useEffect(() => {
    let isCancelled = false;
    const checkServerKey = async () => {
      if (!auth.currentUser) {
        setHasServerSavedKey(false);
        return;
      }
      try {
        const idToken = await auth.currentUser.getIdToken();
        const res = await fetch("/api/user-secret/gemini-key-status", {
          headers: { "Authorization": `Bearer ${idToken}` }
        });
        if (res.ok && !isCancelled) {
          const data = await res.json();
          setHasServerSavedKey(!!data.hasSavedKey);
        }
      } catch (_) {}
    };
    checkServerKey();
    return () => {
      isCancelled = true;
    };
  }, [isLoggedIn, isAuthReady, googleUser?.uid]);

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
      return saved ? JSON.parse(saved) : [];
    } catch (_) {
      return [];
    }
  });

  const [newBehaviorRuleInputText, setNewBehaviorRuleInputText] = useState("");

  const handleManualAddBehaviorRule = useCallback(() => {
    const text = newBehaviorRuleInputText.trim();
    if (text.length < 3 || text.length > 500) return;
    const exists = jarvisBehaviorRules.some(r => r.rule.toLowerCase() === text.toLowerCase());
    if (exists) {
      showToast("This rule already exists");
      return;
    }
    const newRule = {
      id: `rule-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      rule: text,
      timestamp: new Date().toLocaleDateString(),
    };
    setJarvisBehaviorRules(prev => [newRule, ...prev]);
    setNewBehaviorRuleInputText("");
  }, [newBehaviorRuleInputText, jarvisBehaviorRules, showToast]);

  const handleBehaviorUpdatedFromAI = useCallback((behavior: { id?: string; rule: string; timestamp?: string } | string) => {
    const ruleText = typeof behavior === "string" ? behavior.trim() : (behavior?.rule ? String(behavior.rule).trim() : "");
    if (!ruleText) return;
    setJarvisBehaviorRules((prev) => {
      const existed = prev.some((r) => r.rule.toLowerCase() === ruleText.toLowerCase());
      if (existed) return prev;
      const newRule = {
        id: (typeof behavior === "object" && behavior?.id) ? behavior.id : `rule-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        rule: ruleText,
        timestamp: (typeof behavior === "object" && behavior?.timestamp) ? behavior.timestamp : new Date().toLocaleDateString(),
      };
      return [newRule, ...prev];
    });
  }, []);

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
      moreAboutUser: moreAboutUser,
      jarvisMemories: jarvisMemoriesRef.current || jarvisMemories,
      isReferenceMemories: isReferenceMemoriesRef.current ?? isReferenceMemories,
      location: userLocationRef.current || userLocation,
    });
  };

  const processAndStripBehaviorUpdates = (text: string): string => {
    if (!text) return "";
    let currentString = text;

    // Reset last extracted memory ref so each reply gets clean single turn identification
    lastExtractedMemoryRef.current = null;

    // Fallback parser only: kept in case older cached responses or a future regression re-introduce the marker
    // 1. Process SAVE_MEMORY marker: [SAVE_MEMORY: content]
    const memoryMarker = "[SAVE_MEMORY:";
    if (currentString.includes(memoryMarker)) {
      console.warn("[Legacy Marker Fallback Used] Parsing text marker [SAVE_MEMORY:] instead of native tool call.");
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
            const now = new Date();
            memoriesToSave.forEach(m => {
              if (!updated.some(u => u.text.toLowerCase() === m.toLowerCase())) {
                updated = [
                  {
                    id: `mem-${now.getTime()}-${Math.random().toString(36).substring(2, 6)}`,
                    text: m,
                    createdAt: now.getTime(),
                    timestamp: formatCurrentMemoryTimestamp(now)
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
    const listToRender = messages.filter(m => m && (m.text || m.attachment || m.generationStatus === "generating") && !m.id?.startsWith("sys-voice-error"));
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

  const pdfUrlByMessageId = useMemo(() => {
    const map: Record<string, string | null> = {};
    let currentLastPdf: string | null = null;
    for (const msg of renderedMessages) {
      if (msg.attachmentType === 'application/pdf' || msg.attachment?.startsWith('data:application/pdf')) {
        currentLastPdf = msg.attachment;
      }
      map[msg.id] = currentLastPdf;
    }
    return map;
  }, [renderedMessages]);

  // Track message IDs that have finished typing animation so we don't repeat them
  const [completedTypingMessageIds, setCompletedTypingMessageIds] = useState<Record<string, boolean>>({});

  const handleCompleteTyping = useCallback((id: string) => {
    setCompletedTypingMessageIds(prev => prev[id] ? prev : ({ ...prev, [id]: true }));
  }, []);

  const handleToggleMsgMenu = useCallback((id: string, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (activeMsgMenuId === id) {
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
      setActiveMsgMenuId(id);
    }
  }, [activeMsgMenuId]);

  const handleCloseMsgMenu = useCallback(() => {
    setActiveMsgMenuId(null);
    setMsgMenuPos(null);
  }, []);

  const handleImageClick = useCallback((attachmentUrl: string) => {
    setLightboxImageUrl(attachmentUrl);
    setLightboxZoom(1);
  }, []);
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
  const [faceStatus, setFaceStatus] = useState<"idle" | "listening" | "thinking" | "speaking" | "sleeping" | "processing" | "off">("idle");
  const faceStatusRef = useRef<"idle" | "listening" | "thinking" | "speaking" | "sleeping" | "processing" | "off">("idle");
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

  const copyMessageText = useCallback((msgId: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMsgId(msgId);
    setTimeout(() => setCopiedMsgId(null), 2000);
  }, []);

;

;

  const fetchWithApiKeyPool = async (url: string, bodyData: any, signal?: AbortSignal): Promise<Response> => {
    setActiveRequests((prev) => prev + 1);
    const startTime = Date.now();
    try {
      const res = await fetchWithApiKeyPoolActual(url, bodyData, signal);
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
    } catch (err: any) {
      if (err?.name === "AbortError") {
        throw err;
      }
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

  const fetchWithApiKeyPoolActual = async (url: string, bodyData: any, signal?: AbortSignal): Promise<Response> => {
    const singleKey = geminiKeyRef.current?.trim() || "";

    const fetchWithRetry = async (targetUrl: string, config: any, maxRetries = 2): Promise<Response> => {
      let lastErr: any = null;
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const res = await fetch(targetUrl, { ...config, signal });
          if (res.status === 502 || res.status === 503 || res.status === 504) {
            throw new Error(`Server gateway error: HTTP status ${res.status}`);
          }
          return res;
        } catch (err: any) {
          if (err?.name === "AbortError") {
            throw err;
          }
          lastErr = err;
          console.warn(`[Network Retry] Attempt ${attempt + 1}/${maxRetries + 1} failed for ${targetUrl}:`, err);
          if (attempt < maxRetries) {
            await new Promise(r => setTimeout(r, 400 * Math.pow(2, attempt)));
          }
        }
      }
      throw lastErr;
    };

    if (!auth.currentUser) {
      setIsLoggedIn(false);
      setIsAuthorizedUser(false);
      throw new Error("UNAUTHENTICATED: User is not logged in. Please sign in to continue.");
    }
    const idToken = await auth.currentUser.getIdToken();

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

    const userEmailVal = auth.currentUser?.email || (typeof gmail === "string" ? gmail : "");
    const rawProfileName = usernameRef.current || username || "User";
    const cleanProfileName = (!rawProfileName || rawProfileName.trim() === "" || rawProfileName === "User" || rawProfileName === "Guest" || rawProfileName === "Guest User") ? (auth.currentUser?.displayName || "User") : rawProfileName;

    const baseUserMetadata = {
      userEmail: userEmailVal,
      uid: auth.currentUser?.uid || "",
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
      // Send workspace tokens strictly via Authorization-style HTTP headers, never inside JSON request bodies
      const requestHeaders: Record<string, string> = {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${idToken}`
      };

      if ((payload as any).driveToken || (payload as any).workspaceToken) {
        const dToken = (payload as any).driveToken || (payload as any).workspaceToken;
        if (dToken) {
          requestHeaders["X-Google-Drive-Token"] = `Bearer ${dToken}`;
        }
        delete (payload as any).driveToken;
        delete (payload as any).workspaceToken;
      }
      if ((payload as any).gmailToken) {
        requestHeaders["X-Google-Gmail-Token"] = `Bearer ${(payload as any).gmailToken}`;
        delete (payload as any).gmailToken;
      }
      if ((payload as any).calendarToken) {
        requestHeaders["X-Google-Calendar-Token"] = `Bearer ${(payload as any).calendarToken}`;
        delete (payload as any).calendarToken;
      }

      const response = await fetchWithRetry(url, {
        method: "POST",
        headers: requestHeaders,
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
      if (err?.name === "AbortError") {
        throw err;
      }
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
      const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : "";
      const response = await fetch("/api/analyze-token", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(idToken ? { "Authorization": `Bearer ${idToken}` } : {})
        },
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
             syncJarvisMemoryToCloud(activeEmail, item).catch((err) => {
                console.error("[Memory Sync] Failed to save memory to cloud:", item.id, err);
                showToast("Couldn't save memory to cloud. It's saved on this device only.");
             });
          }
       });
       prev.forEach(item => {
          if (!next.find((x: any) => x.id === item.id)) {
             deleteJarvisMemoryFromCloud(activeEmail, item.id).catch((err) => {
                console.error("[Memory Sync] Failed to delete memory from cloud:", item.id, err);
                showToast("Couldn't remove memory from cloud. It's removed on this device only.");
             });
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
             syncJarvisBehaviorRuleToCloud(activeEmail, item).catch((err) => {
               console.error("[Behavior Sync] Failed to save behavior rule to cloud:", item.id, err);
               showToast("Couldn't save behavior rule to cloud.");
             });
          }
       });
       prev.forEach(item => {
          if (!next.find((x: any) => x.id === item.id)) {
             deleteJarvisBehaviorRuleFromCloud(activeEmail, item.id).catch((err) => {
               console.error("[Behavior Sync] Failed to delete behavior rule from cloud:", item.id, err);
               showToast("Couldn't remove behavior rule from cloud.");
             });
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
  const { seedChatSyncSnapshot } = useFirebaseAutoSync({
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
          modelUsed: "gemini-3.8-flash [Vision]",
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


  // Comprehensive MIME type detector for robust file handling
  const inferMimeType = (fileName: string, mimeType?: string): string => {
    if (mimeType && mimeType.trim() !== "" && mimeType !== "application/octet-stream") {
      return mimeType;
    }
    const ext = (fileName || "").split(".").pop()?.toLowerCase() || "";
    switch (ext) {
      case "png": return "image/png";
      case "jpg":
      case "jpeg": return "image/jpeg";
      case "webp": return "image/webp";
      case "gif": return "image/gif";
      case "svg": return "image/svg+xml";
      case "bmp": return "image/bmp";
      case "ico": return "image/x-icon";
      case "pdf": return "application/pdf";
      case "txt":
      case "log": return "text/plain";
      case "csv": return "text/csv";
      case "json": return "application/json";
      case "md": return "text/markdown";
      case "html":
      case "htm": return "text/html";
      case "js":
      case "jsx":
      case "ts":
      case "tsx":
      case "py":
      case "java":
      case "cpp":
      case "c":
      case "cs":
      case "php":
      case "rb":
      case "go":
      case "rs":
      case "sh":
      case "yaml":
      case "yml":
      case "xml":
      case "css":
      case "scss":
      case "sql": return "text/plain";
      case "doc": return "application/msword";
      case "docx": return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      case "xls": return "application/vnd.ms-excel";
      case "xlsx": return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      case "ppt": return "application/vnd.ms-powerpoint";
      case "pptx": return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
      case "mp3": return "audio/mp3";
      case "wav": return "audio/wav";
      case "m4a": return "audio/m4a";
      case "ogg": return "audio/ogg";
      case "mp4": return "video/mp4";
      case "webm": return "video/webm";
      default: return mimeType || "application/octet-stream";
    }
  };

  // File uploading processor supporting any dragged/uploaded file (images, PDFs, documents, text)
  const processFile = async (file: File) => {
    if (!file) return;
    const rawType = file.type || "";
    const fileName = file.name || "attachment";
    const detectedType = inferMimeType(fileName, rawType);
    const isImage = detectedType.startsWith("image/");
    const finalType = isImage ? "image/jpeg" : detectedType;
    const id = Date.now().toString() + "-" + Math.random().toString(36).substring(2, 7);

    const currentUid = auth?.currentUser?.uid;
    const activeToken = workspaceToken || (currentUid ? getDriveToken(currentUid) : null);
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
        showToast(`📎 Attached: ${fileName}`);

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

  // Global window drag counter to eliminate drag-leave flickering
  const dragCounterRef = useRef(0);

  // Window-level drag-and-drop listener to accept any file dropped anywhere on screen
  useEffect(() => {
    const handleWindowDragEnter = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (currentScreen !== "homepage") return;
      if (e.dataTransfer && e.dataTransfer.types && Array.from(e.dataTransfer.types).includes("Files")) {
        dragCounterRef.current += 1;
        setIsDraggingFile(true);
      }
    };

    const handleWindowDragOver = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = "copy";
      }
    };

    const handleWindowDragLeave = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (currentScreen !== "homepage") {
        dragCounterRef.current = 0;
        setIsDraggingFile(false);
        return;
      }
      dragCounterRef.current -= 1;
      if (dragCounterRef.current <= 0) {
        dragCounterRef.current = 0;
        setIsDraggingFile(false);
      }
    };

    const handleWindowDrop = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dragCounterRef.current = 0;
      setIsDraggingFile(false);

      if (currentScreen !== "homepage") return;

      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const files = Array.from(e.dataTransfer.files);
        files.forEach((file, index) => {
          setTimeout(() => {
            processFile(file);
          }, index * 80);
        });
      }
    };

    window.addEventListener("dragenter", handleWindowDragEnter);
    window.addEventListener("dragover", handleWindowDragOver);
    window.addEventListener("dragleave", handleWindowDragLeave);
    window.addEventListener("drop", handleWindowDrop);

    return () => {
      window.removeEventListener("dragenter", handleWindowDragEnter);
      window.removeEventListener("dragover", handleWindowDragOver);
      window.removeEventListener("dragleave", handleWindowDragLeave);
      window.removeEventListener("drop", handleWindowDrop);
    };
  }, [currentScreen]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file, index) => {
      setTimeout(() => {
        processFile(file);
      }, index * 80);
    });
    e.target.value = "";
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = "copy";
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const relatedTarget = e.relatedTarget as Node | null;
    if (!e.currentTarget.contains(relatedTarget)) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
    dragCounterRef.current = 0;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = Array.from(e.dataTransfer.files);
      files.forEach((file, index) => {
        setTimeout(() => {
          processFile(file);
        }, index * 80);
      });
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
    stopActiveRequest,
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
    thinkingByMode,
    expertThinkingLevel: currentThinkingLevel,
    scheduledTasks,
    setScheduledTasks,
    onScheduledTaskCreated: handleScheduledTaskCreatedFromAI,
    onScheduledTaskUpdated: handleUpdateScheduledTaskFromAI,
    onScheduledTaskDeleted: handleDeleteScheduledTask,
    onScheduledTasksCleared: handleClearAllScheduledTasksFromAI,
    onMemoryCreated: handleMemoryCreatedFromAI,
    workspaceToken,
    jarvisBehaviorRules,
    setJarvisBehaviorRules,
  });

  const isPending = messages.some((m: any) => m.generationStatus === "generating");

  const handleLiveTranscriptsCompleted = useCallback((transcripts: Message[]) => {
    if (!transcripts || transcripts.length === 0) return;
    
    const currentActiveId = activeSessionIdRef.current || activeSessionId;
    if (currentActiveId) {
      setMessages(prev => [...prev, ...transcripts]);
      updateAndSyncChatHistory(prev => {
        return (prev || []).map(item => {
          if (item.id === currentActiveId) {
            const existingMsgs = item.messages || [];
            return {
              ...item,
              messages: [...existingMsgs, ...transcripts],
              timestamp: Date.now(),
              actualTs: Date.now()
            };
          }
          return item;
        });
      });
      const currentItem = chatHistoryItems.find(item => item.id === currentActiveId);
      if (!currentItem || isPlaceholderTitle(currentItem.text)) {
        const firstUserMsg = transcripts.find(m => m.sender === "user")?.text || "";
        const firstAssistantMsg = transcripts.find(m => m.sender === "jarvis" && m.text)?.text || "";
        if (firstUserMsg.trim()) {
          generateAiTitleForSession(currentActiveId, firstUserMsg, firstAssistantMsg);
        }
      }
    } else {
      const newId = `s-${Date.now()}`;
      activeSessionIdRef.current = newId;
      setActiveSessionId(newId);
      setMessages(transcripts);
      const firstUserMsg = transcripts.find(m => m.sender === "user")?.text || "";
      const firstAssistantMsg = transcripts.find(m => m.sender === "jarvis" && m.text)?.text || "";
      const defaultTitle = firstUserMsg.trim() ? (firstUserMsg.slice(0, 30) + (firstUserMsg.length > 30 ? "..." : "")) : "Live Voice Session";
      
      updateAndSyncChatHistory(prev => {
        const filtered = (prev || []).filter(item => item.id !== newId);
        return [{ id: newId, text: defaultTitle, messages: transcripts, timestamp: Date.now(), actualTs: Date.now() }, ...(filtered || [])];
      });
      
      if (firstUserMsg.trim()) {
        generateAiTitleForSession(newId, firstUserMsg, firstAssistantMsg);
      }
    }

    setTimeout(() => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTo({
          top: chatContainerRef.current.scrollHeight,
          behavior: "smooth"
        });
      }
    }, 100);
  }, [activeSessionId, chatHistoryItems, isPlaceholderTitle, generateAiTitleForSession, updateAndSyncChatHistory, setActiveSessionId, setMessages]);

  const {
    liveSearchSources,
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
    liveActiveModel,
    isLiveFallbackActive,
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
    userLocation,
    syncGeolocation,
    isReferenceMemoriesRef, jarvisMemoriesRef, processAndStripBehaviorUpdates, lastExtractedMemoryRef,
    detectEmotionFromText, executeLocalCommand, onLiveTranscriptsCompleted: handleLiveTranscriptsCompleted,
    scheduledTasks,
    onScheduledTaskCreated: handleScheduledTaskCreatedFromAI,
    onMemoryCreated: handleMemoryCreatedFromAI,
    onBehaviorUpdated: handleBehaviorUpdatedFromAI,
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
      const safeGet = (key: string) => {
        try { return localStorage.getItem(key); } catch (_) { return null; }
      };

      try {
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

        let rawName = (cloudProfile.profile?.name || auth.currentUser?.displayName || "").trim();
        let finalDisplayName = rawName;
        if (!finalDisplayName || finalDisplayName === "Guest User" || finalDisplayName === "Guest" || finalDisplayName === "User") {
          if (auth.currentUser?.displayName && auth.currentUser.displayName !== "Guest User" && auth.currentUser.displayName !== "Guest") {
            finalDisplayName = auth.currentUser.displayName;
          } else if (auth.currentUser?.email) {
            finalDisplayName = auth.currentUser.email.split("@")[0];
          } else {
            finalDisplayName = "User";
          }
        }
        setUsername(finalDisplayName);
        setTempProfileName(finalDisplayName);
        if (finalDisplayName && finalDisplayName !== "User") {
          const inits = finalDisplayName.split(" ").filter(Boolean).map((n: string) => n.charAt(0)).join("").toUpperCase();
          setAvatarInitials(inits.slice(0, 2) || "U");
        }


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

        auth.currentUser?.getIdToken().then((idToken) => {
          if (idToken) {
            fetch("/api/user-secret/gemini-key-status", {
              headers: { "Authorization": `Bearer ${idToken}` }
            })
            .then(res => res.json())
            .then(data => {
              if (data && data.success && data.hasSavedKey) {
                setHasServerSavedKey(true);
              } else {
                setHasServerSavedKey(false);
              }
            })
            .catch(() => {});
          }
        }).catch(() => {});

        // Recover Scheduled Tasks (User-Scoped from Cloud or Local)
        try {
          const cloudTasks = await recoverAllScheduledTasksFromCloud();
          if (cloudTasks && cloudTasks.length > 0) {
            setScheduledTasks(cloudTasks);
            try {
              localStorage.setItem(`jarvis_scheduled_tasks_${uid}`, JSON.stringify(cloudTasks));
            } catch (_) {}
          } else {
            const savedTasks = safeGet(`jarvis_scheduled_tasks_${uid}`);
            if (savedTasks) {
              try {
                setScheduledTasks(JSON.parse(savedTasks));
              } catch (_) {
                setScheduledTasks([]);
              }
            } else {
              setScheduledTasks([]);
            }
          }
        } catch (_) {}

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
          } catch (_) {}
        }
        if (cloudProfile.isFastAnswers !== undefined) {
          setIsFastAnswers(Boolean(cloudProfile.isFastAnswers));
          try {
            localStorage.setItem(`jarvis_fast_answers_${uid}`, String(cloudProfile.isFastAnswers));
          } catch (_) {}
        }
        if (cloudProfile.customInstructions !== undefined) {
          setCustomInstructions(cloudProfile.customInstructions);
          try {
            localStorage.setItem(`jarvis_custom_instructions_${uid}`, cloudProfile.customInstructions);
          } catch (_) {}
        }
        if (cloudProfile.isReferenceMemories !== undefined) {
          setIsReferenceMemories(Boolean(cloudProfile.isReferenceMemories));
          try {
            localStorage.setItem(`jarvis_ref_memories_${uid}`, String(cloudProfile.isReferenceMemories));
          } catch (_) {}
        }
        if (cloudProfile.isReferenceHistory !== undefined) {
          setIsReferenceHistory(Boolean(cloudProfile.isReferenceHistory));
          try {
            localStorage.setItem(`jarvis_ref_history_${uid}`, String(cloudProfile.isReferenceHistory));
          } catch (_) {}
        }
        if (cloudProfile.nicknameMemory !== undefined) {
          setNicknameMemory(cloudProfile.nicknameMemory);
          try {
            localStorage.setItem(`jarvis_nickname_memory_${uid}`, cloudProfile.nicknameMemory);
          } catch (_) {}
        }
        if (cloudProfile.occupationMemory !== undefined) {
          setOccupationMemory(cloudProfile.occupationMemory);
          try {
            localStorage.setItem(`jarvis_occupation_memory_${uid}`, cloudProfile.occupationMemory);
          } catch (_) {}
        }
        if (cloudProfile.moreAboutUser !== undefined) {
          setMoreAboutUser(cloudProfile.moreAboutUser);
          try {
            localStorage.setItem(`jarvis_more_about_user_${uid}`, cloudProfile.moreAboutUser);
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
           prevJarvisMemoriesRef2.current = cloudMemories;
           setJarvisMemories(cloudMemories);
        } else if (cloudProfile.jarvisMemoriesStr && !cloudProfile.legacyDataMigrated) {
           try {
             const parsedMemories = JSON.parse(cloudProfile.jarvisMemoriesStr);
             if (Array.isArray(parsedMemories)) {
               prevJarvisMemoriesRef2.current = parsedMemories;
               setJarvisMemories(parsedMemories);
             }
           } catch (_) {}
        }

        const cloudBehaviorRules = await recoverAllJarvisBehaviorRulesFromCloud();
        if (cloudBehaviorRules.length > 0) {
           const sortedRules = sortBehaviorRulesNewestFirst(cloudBehaviorRules);
           prevJarvisBehaviorRulesRef2.current = sortedRules;
           setJarvisBehaviorRules(sortedRules);
        } else if (cloudProfile.jarvisBehaviorRulesStr && !cloudProfile.legacyDataMigrated) {
           try {
             const parsedRules: { id: string; rule: string; timestamp: string }[] = sortBehaviorRulesNewestFirst(JSON.parse(cloudProfile.jarvisBehaviorRulesStr));
             prevJarvisBehaviorRulesRef2.current = parsedRules;
             setJarvisBehaviorRules(parsedRules);
           } catch (_) {}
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
           seedChatSyncSnapshot(deduplicated);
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
           seedChatSyncSnapshot([]);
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
               seedChatSyncSnapshot([newSess]);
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
          let initialName = (user.displayName || "").trim();
          if (!initialName && user.email) {
            initialName = user.email.split("@")[0];
          }
          if (!initialName) initialName = "User";
          setUsername(initialName);
          setTempProfileName(initialName);
          const initials = initialName.split(" ").filter(Boolean).map((n: string) => n.charAt(0)).join("").toUpperCase();
          setAvatarInitials(initials.slice(0, 2) || "U");
          if (user.photoURL) {
            setAvatarImage(user.photoURL);
          }
          setIsLoggedIn(true);
          setIsAuthReady(true);
        },
        () => {
          clearTimeout(failsafeTimer);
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
        // User opts in to Workspace from Connectors & Tools settings separately
        const uid = res.user.uid || 'guest';
        const existingToken = getDriveToken(uid);
        setWorkspaceToken(existingToken);
        setAccessToken(existingToken);

        if (res.user.email) {
          setGmail(res.user.email);
        }
        let nameToUse = (res.user.displayName || (res.user.email ? res.user.email.split("@")[0] : "User")).trim();
        if (!nameToUse) nameToUse = "User";
        setUsername(nameToUse);
        setTempProfileName(nameToUse);
        const initials = nameToUse.split(" ").filter(Boolean).map((n: string) => n.charAt(0)).join("").toUpperCase();
        setAvatarInitials(initials.slice(0, 2) || "U");

        if (res.user.photoURL) {
          setAvatarImage(res.user.photoURL);
        }
        setIsLoggedIn(true);

        // Wait for full profile restoration from cloud before syncing basic profile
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
        // Submit access request to Firestore for review
        submitAccessRequest(authEmail.trim(), signUpDisplayName.trim(), "Registered via email/password form").catch(() => {});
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

        let nameToUse = isSignUpMode 
          ? signUpDisplayName.trim() 
          : (user.displayName || (user.email ? user.email.split("@")[0] : "User"));
        if (!nameToUse) nameToUse = "User";
        setUsername(nameToUse);
        setTempProfileName(nameToUse);

        const initials = nameToUse.split(" ").filter(Boolean).map((n: string) => n.charAt(0)).join("").toUpperCase();
        setAvatarInitials(initials.slice(0, 2) || "U");

        setIsLoggedIn(true);
        setShowWelcomeOnboarding(false);

        // Wait for full profile restoration from cloud before syncing basic profile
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
    setUsername("User");
    setTempProfileName("User");
    setGmail("");
    setAvatarInitials("U");
    setAvatarImage(null);
    
    // Actually sign out of Firebase
    try {
      await logout();
    } catch(err) {}
    
    // Completely wipe chat history runtime state so next user gets empty slate until they load theirs
    setMessages(getInitialWelcomeMessage());
    setChatHistoryItems([]);
    setActiveSessionId(null);
    
    // Clear runtime configuration & memory states
    setAiPlanMode("Free");
    setGeminiKey("");
    geminiKeyRef.current = "";
    setHasServerSavedKey(false);
    setScheduledTasks([]);
    setJarvisMemories([]);
    setJarvisBehaviorRules([]);
    setVoiceMessages([]);
    setNicknameMemory("");
    setOccupationMemory("");
    setMoreAboutUser("");
    setCustomInstructions("");
    setSignUpDisplayName("");
    setIsAuthorizedUser(false);
    setIsMasterAdmin(false);
    setAuthCheckComplete(false);
    setShowWelcomeOnboarding(false);

    try {
      const uid = auth?.currentUser?.uid;
      const keysToRemove = [
        "jarvis_gemini_key",
        "jarvis_scheduled_tasks",
        "jarvis_nickname_memory",
        "jarvis_occupation_memory",
        "jarvis_more_about_user",
        "jarvis_custom_instructions",
        "jarvis_base_style_tone",
        "jarvis_fast_answers",
        "jarvis_ref_memories",
        "jarvis_ref_history",
      ];
      if (uid) {
        keysToRemove.push(
          `jarvis_gemini_key_${uid}`,
          `jarvis_scheduled_tasks_${uid}`,
          `jarvis_nickname_memory_${uid}`,
          `jarvis_occupation_memory_${uid}`,
          `jarvis_more_about_user_${uid}`,
          `jarvis_custom_instructions_${uid}`,
          `jarvis_base_style_tone_${uid}`,
          `jarvis_fast_answers_${uid}`,
          `jarvis_ref_memories_${uid}`,
          `jarvis_ref_history_${uid}`,
          `jarvis_username_${uid}`
        );
      }
      keysToRemove.forEach((k) => {
        try { localStorage.removeItem(k); } catch (_) {}
      });
      clearAllWorkspaceTokens(uid);
    } catch (_) {}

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
    <div id="app-root-shell" style={{ background: "var(--bg-gradient)", color: "var(--text-main)" }} className={`safe-h-screen h-[100dvh] min-h-[100dvh] max-h-[100dvh] w-full flex flex-col font-serif relative overflow-hidden antialiased selection:bg-cyan-500/30 selection:text-[#00f3ff] theme-${appTheme} transition-all duration-1000 ease-in-out`}>
      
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

      {/* --- WELCOME & PROFILE SETUP ONBOARDING MODAL (FOR AUTHORIZED USERS ONLY) --- */}
      {isLoggedIn && (isAuthorizedUser || isMasterAdmin) && (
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
      )}

      {/* --- PHASE 1: PRE-AUTHENTICATION LOGIN WINDOW --- */}
      <AnimatePresence mode="wait">
        {!isAuthReady || (isLoggedIn && !authCheckComplete) ? (
          <motion.div
            key="auth-loading-screen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0e0f12] select-none p-6 text-center"
          >
            {/* Clean Transparent Official Vector Mark with subtle pulsing animation */}
            <div className="relative flex items-center justify-center">
              <motion.img
                src="/app-icon.png"
                alt="Official Logo"
                initial={{ scale: 0.95, opacity: 0.7 }}
                animate={{
                  scale: [0.95, 1.05, 0.95],
                  opacity: [0.65, 1, 0.65],
                  filter: [
                    "drop-shadow(0 0 0px rgba(255,255,255,0))",
                    "drop-shadow(0 0 12px rgba(255,255,255,0.22))",
                    "drop-shadow(0 0 0px rgba(255,255,255,0))",
                  ],
                }}
                transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
                className="w-16 h-16 sm:w-20 sm:h-20 object-contain will-change-transform"
              />
            </div>
          </motion.div>
        ) : !isLoggedIn ? (
          <motion.div
            key="login-screen-wrapper"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            id="login-screen-container"
            className="fixed inset-0 z-50 flex flex-col items-center justify-center p-3 sm:p-4 bg-[#0e0f12] overflow-y-auto select-none"
          >
            {/* Frameless centered dark zinc login layout */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              id="login-content-wrapper"
              className="w-full max-w-[390px] sm:max-w-[420px] relative z-10 my-auto shrink-0 px-5 py-6 bg-[#18191c] border border-zinc-800 rounded-2xl shadow-2xl"
            >
              {/* Header inside card with official logo */}
              <div className="flex flex-col items-center mb-5 select-none text-center">
                <div className="mb-2 flex items-center justify-center">
                  <img src="/app-logo.png" alt="Official Logo" className="h-10 sm:h-12 max-w-[240px] object-contain select-none" />
                </div>
                <p className="text-[10px] font-mono tracking-[0.2em] text-zinc-400 uppercase mt-0.5 text-center">
                  JUST A RATHER VERY INTELLIGENT SYSTEM
                </p>
              </div>

              {/* Capsule Segmented Tab Switcher */}
              <div className="bg-[#121316] p-1 rounded-xl border border-zinc-800 grid grid-cols-2 relative select-none mb-4">
                {/* Active backdrop pill */}
                <motion.div
                  className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-zinc-800 border border-zinc-700/80 pointer-events-none will-change-transform"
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
                  className={`py-2 rounded-lg text-xs font-semibold tracking-wider uppercase relative z-10 transition-colors duration-150 cursor-pointer text-center ${
                    !isSignUpMode
                      ? "text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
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
                  className={`py-2 rounded-lg text-xs font-semibold tracking-wider uppercase relative z-10 transition-colors duration-150 cursor-pointer text-center ${
                    isSignUpMode
                      ? "text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  REGISTER
                </button>
              </div>

              <form onSubmit={handleFirebaseEmailAuth} className="space-y-3.5">
                {loginError && (
                  <div className="p-3 bg-rose-950/30 border border-rose-800/50 rounded-xl text-[11px] text-rose-300 font-sans mb-2 space-y-1.5 animate-fadeIn">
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
                        className="px-2.5 py-1 bg-zinc-900 text-zinc-400 hover:text-white transition-colors cursor-pointer rounded-lg border border-zinc-800"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}

                {loginSuccess && (
                  <div className="p-3 bg-emerald-950/30 border border-emerald-800/50 rounded-xl text-[11px] text-emerald-300 font-sans mb-2 space-y-1.5 animate-fadeIn">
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
                        className="px-2.5 py-1 bg-zinc-900 text-zinc-400 hover:text-white transition-colors cursor-pointer rounded-lg border border-zinc-800"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}

                {isSignUpMode && (
                  <div className="transition-all duration-200 ease-out">
                    <label className="text-[10px] font-semibold text-zinc-400 tracking-wider uppercase mb-1 block">
                      DISPLAY NAME
                    </label>
                    <div className="w-full bg-[#121316] border border-zinc-800 focus-within:border-zinc-600 rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 transition-colors">
                      <User size={15} className="text-zinc-500 shrink-0" />
                      <input
                        type="text"
                        required
                        placeholder="ENTER YOUR NAME"
                        value={signUpDisplayName}
                        onChange={(e) => setSignUpDisplayName(e.target.value)}
                        className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-600 outline-none uppercase tracking-wider"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-[10px] font-semibold text-zinc-400 tracking-wider uppercase mb-1 block">
                    EMAIL ADDRESS
                  </label>
                  <div className="w-full bg-[#121316] border border-zinc-800 focus-within:border-zinc-600 rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 transition-colors">
                    <Mail size={15} className="text-zinc-500 shrink-0" />
                    <input
                      type="email"
                      required
                      placeholder="Enter your email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-600 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-zinc-400 tracking-wider uppercase mb-1 block">
                    PASSWORD
                  </label>
                  <div className="w-full bg-[#121316] border border-zinc-800 focus-within:border-zinc-600 rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 transition-colors">
                    <Lock size={15} className="text-zinc-500 shrink-0" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="Enter your password"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-600 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-zinc-500 hover:text-zinc-300 focus:outline-none transition-colors shrink-0 cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {isSignUpMode && (
                  <div className="transition-all duration-200 ease-out">
                    <label className="text-[10px] font-semibold text-zinc-400 tracking-wider uppercase mb-1 block">
                      CONFIRM PASSWORD
                    </label>
                    <div className="w-full bg-[#121316] border border-zinc-800 focus-within:border-zinc-600 rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 transition-colors">
                      <Lock size={15} className="text-zinc-500 shrink-0" />
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        required
                        placeholder="Confirm your password"
                        value={confirmPasswordInput}
                        onChange={(e) => setConfirmPasswordInput(e.target.value)}
                        className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-600 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="text-zinc-500 hover:text-zinc-300 focus:outline-none transition-colors shrink-0 cursor-pointer"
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
                      className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                )}

                {/* Main Action Button */}
                <button
                  type="submit"
                  id="login-action-btn"
                  className="w-full cursor-pointer bg-zinc-100 hover:bg-white text-zinc-950 py-2.5 sm:py-3 rounded-xl text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-all mt-3 active:scale-[0.99]"
                >
                  <LogIn size={15} />
                  <span>{isSignUpMode ? "REGISTER" : "SIGN IN"}</span>
                </button>

                {/* Subtext below button */}
                <p className="text-[11px] font-mono text-zinc-400 text-center mt-1 tracking-wide">
                  {isSignUpMode ? "Initialize new profile" : "System standing by"}
                </p>

                {/* Divider */}
                <div className="relative flex py-2 items-center">
                  <div className="flex-grow border-t border-zinc-800"></div>
                  <span className="shrink-0 mx-3 text-[10px] font-mono text-zinc-500 uppercase tracking-widest">OR</span>
                  <div className="flex-grow border-t border-zinc-800"></div>
                </div>

                {/* Google Sign In Button */}
                <button
                  type="button"
                  onClick={handleGoogleSignInClick}
                  className="w-full cursor-pointer bg-[#121316] hover:bg-zinc-800/80 border border-zinc-800 hover:border-zinc-700 py-2.5 sm:py-3 rounded-xl text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2.5 transition-all"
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
        ) : (!isAuthorizedUser && !isMasterAdmin && authCheckComplete) ? (
          /* --- ACCESS PENDING LOCK SCREEN FOR UNAUTHORIZED USERS --- */
          <AccessPendingScreen
            userEmail={googleUser?.email || gmail || ""}
            userName={googleUser?.displayName || username || "Guest User"}
            onLogout={handleLogOut}
            showToast={showToast}
          />
        ) : (
          /* --- PHASE 2: THREE-SCREEN EXPERIENCE INSIDE RESPONSIVE PHONE MOCK CHASSIS --- */
          <div key="workspace-main-wrapper" className="flex-1 w-full max-w-6xl mx-auto p-1.5 sm:p-3 md:p-5 lg:p-6 flex flex-col relative z-10 h-full overflow-hidden safe-pb-area">
            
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
                      className="absolute inset-0 flex flex-col justify-between px-2 sm:px-4 md:px-6 pb-1 pt-2 sm:pt-4 md:p-4 max-w-4xl mx-auto w-full transform-gpu"
                      style={{ willChange: "transform, opacity, filter" }}
                    >
                      {/* Full-screen Dropzone Overlay when dragging any file */}
                      <AnimatePresence>
                        {isDraggingFile && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                            transition={{ duration: 0.15 }}
                            className="fixed inset-0 z-[140] flex flex-col items-center justify-center bg-zinc-950/85 backdrop-blur-md p-4 pointer-events-none select-none"
                          >
                            <div className="w-full max-w-md p-8 sm:p-10 rounded-3xl border-2 border-dashed border-zinc-400 bg-zinc-900/90 flex flex-col items-center justify-center text-center shadow-2xl">
                              <div className="w-16 h-16 rounded-2xl bg-zinc-800 border border-zinc-700/80 flex items-center justify-center text-zinc-200 mb-4 animate-bounce">
                                <Upload size={32} strokeWidth={2.2} />
                              </div>
                              <h3 className="text-base sm:text-lg font-bold text-white mb-1.5 font-sans">
                                Drop files or images here
                              </h3>
                              <p className="text-xs text-zinc-400 font-sans max-w-xs">
                                Photos, PDFs, documents, text files, code, or any attachment
                              </p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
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
                            className="flex items-center gap-2.5 cursor-pointer outline-none select-none py-1.5 px-3 sm:px-3.5 rounded-xl hover:bg-zinc-800/60 transition-all group"
                          >
                            <img
                              src="/app-logo.png"
                              alt="Official Logo"
                              className="h-6 sm:h-7 md:h-8 object-contain max-w-[130px] sm:max-w-[150px] select-none ml-1 sm:ml-1.5"
                            />
                            <div className="w-[1px] h-4 bg-zinc-800/90 shrink-0 self-center mx-1" />
                            <span className="font-medium text-zinc-100 group-hover:text-white tracking-wide text-xs sm:text-sm font-sans transition-colors">
                              {activeChatMode.replace("Jarvis ", "")}
                            </span>
                            <span className="text-[10px] text-zinc-400 group-hover:text-zinc-200 transition-colors">▾</span>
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
                                  className="absolute top-full mt-2 w-[290px] bg-[#18191c] border border-zinc-800 rounded-2xl p-2 z-50 text-left select-none shadow-2xl backdrop-blur-xl flex flex-col gap-1"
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
                                        ? "bg-zinc-800 border border-zinc-700/80 text-zinc-100 shadow-sm"
                                        : "text-zinc-300 hover:bg-zinc-800/50 hover:text-zinc-100 border border-transparent"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-bold font-mono tracking-wide">Jarvis Lightning</span>
                                      {activeChatMode === "Jarvis Lightning" && (
                                        <span className="w-2 h-2 rounded-full bg-zinc-200 shadow-sm"></span>
                                      )}
                                    </div>
                                    <span className="text-[10.5px] text-zinc-400 mt-1 leading-normal font-sans">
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
                                        ? "bg-zinc-800 border border-zinc-700/80 text-zinc-100 shadow-sm"
                                        : "text-zinc-300 hover:bg-zinc-800/50 hover:text-zinc-100 border border-transparent"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-bold font-mono tracking-wide">Jarvis Core</span>
                                      {activeChatMode === "Jarvis Core" && (
                                        <span className="w-2 h-2 rounded-full bg-zinc-200 shadow-sm"></span>
                                      )}
                                    </div>
                                    <span className="text-[10.5px] text-zinc-400 mt-1 leading-normal font-sans">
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
                                        ? "bg-zinc-800 border border-zinc-700/80 text-zinc-100 shadow-sm"
                                        : "text-zinc-300 hover:bg-zinc-800/50 hover:text-zinc-100 border border-transparent"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-bold font-mono tracking-wide">Jarvis Expert</span>
                                      {activeChatMode === "Jarvis Expert" && (
                                        <span className="w-2 h-2 rounded-full bg-zinc-200 shadow-sm"></span>
                                      )}
                                    </div>
                                    <span className="text-[10.5px] text-zinc-400 mt-1 leading-normal font-sans">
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
                                    className="absolute right-0 mt-2.5 w-[320px] bg-[#18191c] border border-zinc-800 rounded-2xl p-4 z-50 text-left select-none shadow-2xl backdrop-blur-xl"
                                  >
                                    <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5 mb-3">
                                      <div className="flex items-end gap-1.5 sm:gap-2">
                                        <Compass size={16} className="text-zinc-300 animate-spin will-change-transform-slow" />
                                        <span className="text-xs font-bold font-mono tracking-wider text-zinc-200">JARVIS NAVIGATION FEED</span>
                                      </div>
                                      <span className={`text-[9px] font-black tracking-widest px-1.5 py-0.5 rounded ${
                                        userLocation.granted 
                                          ? "bg-emerald-500/20 text-emerald-400" 
                                          : userLocation.loading 
                                          ? "bg-amber-500/20 text-amber-400" 
                                          : "bg-zinc-800 text-zinc-400"
                                      }`}>
                                        {userLocation.granted ? "OPERATIONAL" : userLocation.loading ? "LOADING" : "OFFLINE"}
                                      </span>
                                    </div>

                                    {/* Location Info Box */}
                                    <div className="space-y-3 font-mono text-[11px] leading-relaxed">
                                      <div className="p-2.5 rounded-xl bg-[#121316] border border-zinc-800">
                                        <div className="text-zinc-400 text-[10px] mb-1">CURRENT RESOLVED REGION:</div>
                                        <div className="text-zinc-100 font-bold font-sans mb-3">
                                          {userLocation.address || (userLocation.loading ? "Acquiring GPS Signal..." : "Location Unset / GPS Standby")}
                                        </div>
                                        
                                        {/* Real-time Weather Widget */}
                                        <div className="pt-2.5 border-t border-zinc-800/80">
                                          <div className="text-zinc-400 text-[9px] mb-1.5 uppercase font-semibold tracking-wider">Real-time Weather Report:</div>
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
                                          className="w-full py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 font-bold text-[10.5px] cursor-pointer flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-95"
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
                            className="p-2.5 rounded-xl border border-white/10 bg-white/5 text-zinc-200 hover:text-white hover:bg-white/10 hover:border-white/20 backdrop-blur-md transition-all cursor-pointer outline-none flex items-center justify-center"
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
                              {/* Clean Transparent Official Vector Logo Above Greeting Text */}
                              <div className="mb-3.5 flex items-center justify-center">
                                <img
                                  src="/app-icon.png"
                                  alt="Official Logo"
                                  className="w-14 h-14 sm:w-16 sm:h-16 object-contain select-none"
                                />
                              </div>

                              {/* Centered Dynamic Greeting */}
                              <h3 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-center font-sans px-4 leading-snug bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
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
                          } overflow-y-auto space-y-3 pr-1 scrollbar-none pb-28 overscroll-contain will-change-scroll`}
                        >
                          <AnimatePresence initial={false}>
                            {renderedMessages.map((m) => {
                              const isCurrentlyTyping = m.sender === "jarvis" && !completedTypingMessageIds[m.id];
                              return (
                                <ChatMessageBubble
                                  key={m.id}
                                  m={m}
                                  isCurrentlyTyping={isCurrentlyTyping}
                                  lastPdfUrl={pdfUrlByMessageId[m.id] || null}
                                  copiedMsgId={copiedMsgId}
                                  activeMsgMenuId={activeMsgMenuId}
                                  msgMenuPos={msgMenuPos}
                                  onCompleteTyping={handleCompleteTyping}
                                  onUserContextMenu={handleUserMessageContextMenu}
                                  onTouchStart={handleTouchStart}
                                  onTouchEnd={handleTouchEnd}
                                  onCopyMessage={copyMessageText}
                                  onShareMessage={handleShareMessage}
                                  onToggleMsgMenu={handleToggleMsgMenu}
                                  onCloseMsgMenu={handleCloseMsgMenu}
                                  onBranchNewChat={handleBranchNewChat}
                                  onRetryMessage={handleRetryMessage}
                                  onUseThinking={handleUseThinking}
                                  onSearchTheWeb={handleSearchTheWeb}
                                  onDownloadPDF={downloadMessageAsPDF}
                                  onImageClick={handleImageClick}
                                  onOpenSourcesDrawer={handleOpenSourcesDrawer}
                                  setAttachedFile={setAttachedFile}
                                  setMessages={setMessages}
                                />
                              );
                            })}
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
                              className="absolute bottom-20 right-5 z-40 p-2.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-zinc-700/80 shadow-xl flex items-center justify-center cursor-pointer transition-all duration-200 active:scale-95"
                              title="Go to end of conversation"
                            >
                              <ArrowDown size={14} className="stroke-[3]" />
                            </motion.button>
                          )}
                        </AnimatePresence>
                      </div>

                       {/* Homepage Interactive Input Drawer footer */}
                       <div className="absolute bottom-1.5 md:bottom-3 left-2 sm:left-4 md:left-6 right-2 sm:right-4 md:right-6 z-30">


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
                                  <div className="flex items-center gap-2">
                                    <span className="text-[8.5px] font-bold font-mono px-2 py-0.5 bg-[#00f3ff]/15 border border-[#00f3ff]/30 text-[#00f3ff] rounded-full uppercase tracking-wider scale-[95%] sm:scale-100">
                                      {activeChatTag === "image" && "IMAGEN 3.0 FAST"}
                                      {activeChatTag === "video" && "VEO 1.0 FAST PREVIEW"}
                                    </span>
                                    <button type="button" onClick={() => setActiveChatTag(null)}
                                      className="p-1 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all cursor-pointer active:scale-90" title="Deselect Mode">
                                      <X size={12} />
                                    </button>
                                  </div>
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
                                      className="flex-shrink-0 w-[145px] hover:w-[155px] p-2.5 rounded-xl text-left bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 transition-all duration-300 relative overflow-hidden group cursor-pointer"
                                    >
                                      {/* Color background accent inside style cards */}
                                      <div className="absolute top-0 left-0 w-1 h-full bg-zinc-500" />
                                      <div className="text-[17px] mb-1 group-hover:scale-125 transition-transform duration-300">{style.icon}</div>
                                      <div className="text-[9.5px] font-bold text-zinc-100 block truncate mb-0.5">{style.name}</div>
                                      <div className="text-[7.5px] text-zinc-400 leading-tight block break-words h-6 overflow-hidden line-clamp-2">{style.desc}</div>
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
                                      className="flex-shrink-0 w-[145px] hover:w-[155px] p-2.5 rounded-xl text-left bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 transition-all duration-300 relative overflow-hidden group cursor-pointer"
                                    >
                                      <div className="absolute top-0 left-0 w-1 h-full bg-zinc-500" />
                                      <div className="text-[17px] mb-1 group-hover:scale-125 transition-transform duration-300">{style.icon}</div>
                                      <div className="text-[9.5px] font-bold text-zinc-100 block truncate mb-0.5">{style.name}</div>
                                      <div className="text-[7.5px] text-zinc-400 leading-tight block break-words h-6 overflow-hidden line-clamp-2">{style.desc}</div>
                                    </button>
                                  ))}
                                </div>
                              </motion.div>
                            )}

                            {/* === THINKING MODE MENU === */}
                            <AnimatePresence>
                              {isThinkingMenuOpen && (
                                <>
                                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
                                    className="fixed inset-0 z-[90] bg-black/40 backdrop-blur-[2px] cursor-pointer"
                                    onClick={() => setIsThinkingMenuOpen(false)} onTouchStart={() => setIsThinkingMenuOpen(false)} />
                                  <motion.div initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.95 }}
                                    transition={{ type: "spring", damping: 25, stiffness: 350 }}
                                    className="fixed bottom-[90px] sm:bottom-[95px] left-3 sm:left-14 z-[100] w-[250px] sm:w-[270px] bg-zinc-900 border border-zinc-700/80 rounded-2xl p-2.5 backdrop-blur-md select-none font-sans shadow-xl text-zinc-100">
                                    <div className="flex items-center justify-between px-2 py-1 mb-1.5 border-b border-zinc-800">
                                      <div className="flex items-center gap-1.5"><Brain size={14} className="text-zinc-300" />
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-200">Thinking Mode</span></div>
                                      <span className="text-[9px] font-mono text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded capitalize">{currentModeKey} Mode</span>
                                    </div>
                                    <div className="flex flex-col gap-1">
                                      {[
                                        { id: "low", name: "Low Thinking", desc: "Quick, concise reasoning for lighter logic", badge: "Speed", badgeColor: "text-zinc-300 bg-zinc-800 border-zinc-700" },
                                        { id: "medium", name: "Medium Thinking", desc: "Balanced depth & reasoning steps", badge: "Balanced", badgeColor: "text-zinc-200 bg-zinc-800 border-zinc-700" },
                                        { id: "high", name: "High Thinking", desc: "Deepest cognitive reasoning & architecture", badge: "Deep", badgeColor: "text-zinc-100 bg-zinc-800 border-zinc-700" },
                                      ].map((item) => {
                                        const isSelected = currentThinkingLevel === item.id;
                                        return (
                                          <button key={item.id} type="button"
                                            onClick={() => { updateThinkingForMode(currentModeKey, item.id as ThinkingLevelChoice); setIsThinkingMenuOpen(false); }}
                                            className={`flex items-start gap-2.5 w-full p-2 rounded-xl transition-all text-left cursor-pointer group active:scale-[0.98] ${isSelected ? "bg-zinc-800 border border-zinc-600 shadow-sm" : "hover:bg-zinc-800/60 border border-transparent"}`}>
                                            <div className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${isSelected ? "border-zinc-300 bg-zinc-300" : "border-zinc-600 group-hover:border-zinc-400"}`}>
                                              {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-zinc-950" />}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                              <div className="flex items-center justify-between gap-1">
                                                <span className={`text-xs font-semibold font-sans ${isSelected ? "text-white" : "text-zinc-300 group-hover:text-white"}`}>{item.name}</span>
                                                <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-mono border ${item.badgeColor}`}>{item.badge}</span>
                                              </div>
                                              <p className="text-[10px] text-zinc-400 leading-tight mt-0.5">{item.desc}</p>
                                            </div>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </motion.div>
                                </>
                              )}
                            </AnimatePresence>

                            {/* === SELECTED CHAT OPTION TAG === */}
                            <motion.div
                              layoutId="live-mode-morph-container"
                              key="standard-composer"
                              onDragEnter={handleDragEnter}
                              onDragOver={handleDragOver}
                              onDragLeave={handleDragLeave}
                              onDrop={handleDrop}
                              className="flex items-center justify-between mx-0.5 mb-2 px-2.5 py-1 bg-gradient-to-b from-zinc-900/70 via-zinc-900/80 to-zinc-900/90 backdrop-blur-xl border border-zinc-800/80 rounded-2xl transition-all duration-300 animate-in fade-in slide-in-from-left-3 relative"
                            >
                              {transcribeStatus !== "idle" ? (
                                 <div className="flex items-center gap-2 w-full">
                                   {/* Left Cancel (✕) Button replacing upload / plus button */}
                                   <button
                                     type="button"
                                     onClick={() => cancelTranscribeRecord()}
                                     className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 transition-all shrink-0 cursor-pointer active:scale-95"
                                     title="Cancel recording"
                                   >
                                     <X size={20} strokeWidth={2.5} />
                                   </button>

                                   {/* Center Wavebars or Status */}
                                   <div
                                     className="flex-1 flex items-center justify-end overflow-hidden h-10 px-2 select-none"
                                     style={{
                                       WebkitMaskImage: "linear-gradient(to right, transparent 0%, black 28px, black 100%)",
                                       maskImage: "linear-gradient(to right, transparent 0%, black 28px, black 100%)"
                                     }}
                                   >
                                     {transcribeStatus === "recording" ? (
                                       <div className="flex items-center gap-[3px] justify-end w-full overflow-hidden">
                                         {transcribeAudioLevels.map((level, i) => {
                                           const isSpeaking = level > 5;
                                           return (
                                             <div
                                               key={i}
                                               className={`rounded-full shrink-0 transition-all duration-75 ${
                                                 isSpeaking ? "bg-white w-[3.5px]" : "bg-zinc-500 w-[3px]"
                                               }`}
                                               style={{
                                                 height: `${level}px`,
                                                 minHeight: "3px"
                                               }}
                                             />
                                           );
                                         })}
                                       </div>
                                     ) : (
                                       <div className="flex items-center gap-2.5 text-zinc-300 font-sans text-sm tracking-wide animate-pulse">
                                         <Loader2 size={16} className="animate-spin text-zinc-400" />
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
                                       disabled={transcribeStatus === "transcribing"}
                                       className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-zinc-800 hover:bg-zinc-700 flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                                         transcribeStatus === "transcribing" ? "opacity-30 pointer-events-none" : ""
                                       }`}
                                       title="Stop recording"
                                     >
                                       <div className="w-3.5 h-3.5 bg-zinc-200 rounded-[2.5px]" />
                                     </button>

                                     {/* Send Button */}
                                     <button
                                       type="button"
                                       onClick={() => stopTranscribeRecord(true)}
                                       disabled={transcribeStatus === "transcribing"}
                                       className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-zinc-100 hover:bg-white text-zinc-900 flex items-center justify-center transition-all cursor-pointer shadow-sm active:scale-95 ${
                                         transcribeStatus === "transcribing" ? "opacity-40 pointer-events-none" : ""
                                       }`}
                                       title="Stop & Send"
                                     >
                                       <ArrowUp size={20} strokeWidth={2.5} />
                                     </button>
                                   </div>
                                 </div>
                               ) : (
                                 /* REAL TWO-LAYER STRUCTURE FOR IDLE STATE */
                                 <div className="flex flex-col w-full">
                                   {/* Attachment preview chips */}
                                   {attachmentItems.length > 0 && (
                                     <div className="flex flex-wrap gap-3 px-2 pt-1 pb-2 border-b border-zinc-800 mb-2 max-h-[110px] overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-700">
                                       {attachmentItems.map((item) => {
                                         const isImg = item.type.startsWith("image/") || item.url.startsWith("data:image/");
                                         const isPdf = item.type.includes("pdf") || item.name.toLowerCase().endsWith(".pdf");
                                         const progress = driveUploadProgress[item.id];
                                         return (
                                           <div key={item.id} className="relative group animate-in fade-in zoom-in-95">
                                             <div className="w-14 h-14 rounded-2xl bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center relative">
                                               {isImg ? (
                                                 <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                                               ) : isPdf ? (
                                                 <div className="text-red-400 font-bold text-xs">PDF</div>
                                               ) : (
                                                 <div className="text-zinc-300"><Paperclip size={18} /></div>
                                               )}
                                               {progress !== undefined && (
                                                 <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center">
                                                   <span className="text-[9px] font-bold text-zinc-200 mb-1">{progress}%</span>
                                                   <div className="w-8 h-1 bg-zinc-700 rounded-full overflow-hidden">
                                                     <div className="h-full bg-zinc-200 transition-all duration-300" style={{ width: `${progress}%` }}></div>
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
                                               className="absolute -top-2 -right-2 w-[22px] h-[22px] bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 rounded-full flex items-center justify-center text-zinc-300 hover:text-white transition-all cursor-pointer"
                                             >
                                               <X size={12} />
                                             </button>
                                           </div>
                                         );
                                       })}
                                     </div>
                                   )}

                                   {attachedFile && attachmentItems.length === 0 && (
                                     <div className="flex items-center gap-2 px-3 py-1.5 border-b border-zinc-800 mb-2">
                                       <div className="w-12 h-12 rounded-xl bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center relative">
                                         {attachedFileType.startsWith("image/") || attachedFile.startsWith("data:image/") ? (
                                           <img src={attachedFile} alt="Attached" className="w-full h-full object-cover" />
                                         ) : (
                                           <div className="text-zinc-300"><Paperclip size={18} /></div>
                                         )}
                                       </div>
                                       <button
                                         type="button"
                                         onClick={clearAttachment}
                                         className="w-[22px] h-[22px] bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 rounded-full flex items-center justify-center text-zinc-300 hover:text-white transition-all cursor-pointer"
                                       >
                                         <X size={12} />
                                       </button>
                                     </div>
                                   )}

                                   {/* Layer 1 (top): Text area ONLY */}
                                   <div className="w-full px-3 pt-1.5 pb-0.5">
                                     <TextareaAutosize
                                       ref={textareaRef as any}
                                       placeholder={t("askJarvis")}
                                       value={inputText}
                                       onChange={(e) => setInputText(e.target.value)}
                                       onKeyDown={(e) => {
                                         if (e.key === "Enter" && !e.shiftKey) {
                                           e.preventDefault();
                                           if (isPending) return;
                                           handleSendMessage();
                                         }
                                       }}
                                       minRows={1}
                                       maxRows={8}
                                       className="w-full bg-transparent border-none outline-none resize-none text-zinc-100 placeholder-zinc-500 text-sm font-sans min-h-[28px] max-h-[40vh] overflow-y-auto leading-5 scrollbar-thin scrollbar-thumb-zinc-700 transition-[height] duration-200 ease-out pt-1.5"
                                     />
                                   </div>

                                   {/* Layer 2 (bottom): Button pin row */}
                                   <div className="flex items-center justify-between w-full mt-0.5 px-1 pb-1">
                                     {/* Left group */}
                                     <div className="flex items-center gap-2 shrink-0">
                                       {/* Circular Plus Button */}
                                       <button
                                         type="button"
                                         onClick={() => {
                                           setIsAttachmentSheetOpen(!isAttachmentSheetOpen);
                                           setIsThinkingMenuOpen(false);
                                           setIsChatModeSheetOpen(false);
                                         }}
                                         className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center border transition-all shrink-0 cursor-pointer active:scale-95 ${
                                           isAttachmentSheetOpen
                                             ? "text-white bg-zinc-700 border-zinc-600 shadow-sm"
                                             : "text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 border border-zinc-700/80"
                                         }`}
                                         title={isAttachmentSheetOpen ? "Close attachment menu" : "Add attachment"}
                                       >
                                         <Plus size={20} strokeWidth={2.5} className={`transition-transform duration-200 ease-out ${isAttachmentSheetOpen ? "rotate-45" : ""}`} />
                                       </button>

                                       {/* Web Search Mode Toggle */}
                                       <button
                                         type="button"
                                         onClick={() => setWebSearchEnabled(!webSearchEnabled)}
                                         aria-pressed={webSearchEnabled}
                                         title={`Web Search: ${webSearchEnabled ? "ON" : "OFF"}`}
                                         className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer select-none active:scale-95 relative ${
                                           webSearchEnabled
                                             ? "bg-zinc-200 text-zinc-950"
                                             : "bg-zinc-800 border border-zinc-700 text-zinc-400 hover:text-zinc-200"
                                         }`}
                                       >
                                         <Globe size={16} strokeWidth={2.2} className="shrink-0" />
                                         <span
                                           className={`absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full border border-zinc-950 ${
                                             webSearchEnabled ? "bg-emerald-400" : "bg-zinc-600"
                                           }`}
                                         />
                                       </button>

                                       {/* Thinking level button (Brain icon + FULL label) */}
                                       <button
                                           type="button"
                                           onClick={() => {
                                             setIsThinkingMenuOpen(!isThinkingMenuOpen);
                                             setIsAttachmentSheetOpen(false);
                                             setIsChatModeSheetOpen(false);
                                           }}
                                           className={`h-9 sm:h-10 px-2.5 rounded-full flex items-center gap-1.5 text-xs font-medium font-sans border transition-all shrink-0 cursor-pointer active:scale-95 animate-in fade-in zoom-in-95 duration-200 ${
                                             isThinkingMenuOpen
                                               ? "text-white bg-zinc-700 border-zinc-500 shadow-sm"
                                               : "text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 border-zinc-700"
                                           }`}
                                           title={`Thinking Level for ${currentModeKey}: ${currentThinkingLevel.toUpperCase()} (Low, Medium, High)`}
                                         >
                                           <Brain size={16} className="text-zinc-300 shrink-0" />
                                           <span className="capitalize font-semibold text-[11px] sm:text-xs">
                                             {currentThinkingLevel}
                                           </span>
                                         </button>
                                     </div>

                                     {/* Right group */}
                                     <div className="flex items-center gap-1.5 shrink-0">
                                       {/* Mic Button */}
                                       <motion.button
                                         key="mic-btn"
                                         initial={{ scale: 0.8, opacity: 0 }}
                                         animate={{ scale: 1, opacity: 1 }}
                                         transition={{ type: "spring", stiffness: 400, damping: 25 }}
                                         whileHover={{ scale: 1.05 }}
                                         whileTap={{ scale: 0.94 }}
                                         onClick={() => startTranscribeRecord()}
                                         className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center cursor-pointer will-change-transform relative text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 border border-zinc-700/80"
                                         title="Tap to speak"
                                       >
                                         <Mic size={20} strokeWidth={2} />
                                       </motion.button>

                                       {/* Live vs Send Swap with swap transition */}
                                       <AnimatePresence mode="wait">
                                         {isPending ? (
                                           <motion.button
                                             key="stop-btn"
                                             initial={{ scale: 0.8, opacity: 0 }}
                                             animate={{ scale: 1, opacity: 1 }}
                                             exit={{ scale: 0.8, opacity: 0 }}
                                             transition={{ duration: 0.15, ease: "easeOut" }}
                                             whileHover={{ scale: 1.05 }}
                                             whileTap={{ scale: 0.94 }}
                                             onClick={() => stopActiveRequest()}
                                             className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-zinc-100 text-zinc-950 hover:bg-white flex items-center justify-center cursor-pointer will-change-transform shadow-sm"
                                             title="Stop"
                                             aria-label="Stop generating"
                                           >
                                             <Square size={14} className="fill-zinc-950 text-zinc-950" />
                                           </motion.button>
                                         ) : (inputText.trim() !== "" || attachmentItems.length > 0 || ! !attachedFile) ? (
                                           <motion.button
                                             key="send-btn"
                                             initial={{ scale: 0.8, opacity: 0 }}
                                             animate={{ scale: 1, opacity: 1 }}
                                             exit={{ scale: 0.8, opacity: 0 }}
                                             transition={{ duration: 0.15, ease: "easeOut" }}
                                             whileHover={{ scale: 1.05 }}
                                             whileTap={{ scale: 0.94 }}
                                             onClick={() => handleSendMessage()}
                                             className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-zinc-100 text-zinc-950 hover:bg-white flex items-center justify-center cursor-pointer will-change-transform shadow-sm"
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
                                             transition={{ duration: 0.15, ease: "easeOut" }}
                                             whileHover={{ scale: 1.05 }}
                                             whileTap={{ scale: 0.94 }}
                                             onClick={() => {
                                               setCurrentScreen("live");
                                             }}
                                             className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 border border-zinc-700/80 shrink-0 cursor-pointer will-change-transform"
                                             title="Engage Live Mode"
                                           >
                                             <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-current" strokeWidth="2.5" strokeLinecap="round">
                                               <path d="M4 12v0M8 9v6M12 5v14M16 8v8M20 12v0" />
                                             </svg>
                                           </motion.button>
                                         )}
                                       </AnimatePresence>
                                     </div>
                                   </div>
                                 </div>
                               )}

                               {isDraggingFile && (
                                 <div className="absolute inset-0 z-50 rounded-2xl border-2 border-dashed border-zinc-400 pointer-events-none" />
                               )}

                               <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} accept="*/*" />
                               <input type="file" ref={imageInputRef} className="hidden" onChange={handleFileUpload} accept="image/*" />
                               <input type="file" ref={docInputRef} className="hidden" onChange={handleFileUpload} accept="application/pdf,.doc,.docx,.txt,.csv,.json" />
                               <input type="file" ref={cameraInputRef} className="hidden" onChange={handleFileUpload} accept="image/*" capture="environment" />

                               <AttachmentSheet
                                 isAttachmentSheetOpen={isAttachmentSheetOpen}
                                 setIsAttachmentSheetOpen={setIsAttachmentSheetOpen}
                                 cameraInputRef={cameraInputRef as React.RefObject<HTMLInputElement>}
                                 imageInputRef={imageInputRef as React.RefObject<HTMLInputElement>}
                                 docInputRef={docInputRef as React.RefObject<HTMLInputElement>}
                               />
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
                       className="absolute inset-0 flex flex-col pt-1.5 px-3 sm:px-6 md:px-8 max-w-4xl mx-auto w-full pb-4 overflow-hidden transform-gpu"
                       style={{ willChange: "transform, opacity, filter" }}
                     >
                       {/* Sub-header inside glass container */}
                       {menuSubpage !== "index" && menuSubpage !== "admin-console" && (
                         <div className="flex justify-between items-center pb-2.5 shrink-0 select-none">
                          <motion.div layoutId="left-action-button-container" className="flex items-center gap-2">
                            <motion.button
                              type="button"
                              whileHover={{ scale: 1.08, y: -0.5 }}
                              whileTap={{ scale: 0.92 }}
                              onClick={() => {
                                if (menuSubpage === "memories" && memoriesSubView === "saved") {
                                  setMemoriesSubView("main");
                                } else if (menuSubpage === "history" || menuReturnTarget === "homepage") {
                                  setCurrentScreen("homepage");
                                  setMenuSubpage("index");
                                  setMenuReturnTarget("index");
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
                               menuSubpage === "behavior-rules" ? "BEHAVIOR RULES" :
                               menuSubpage === "scheduled-tasks" ? "SCHEDULED TASKS" :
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

                                  // 1. Clean up legacy / user-scoped keys in localStorage (do NOT save plaintext activeKey here)
                                  try {
                                    const uid = auth?.currentUser?.uid || 'guest';
                                    localStorage.removeItem(`jarvis_gemini_key_${uid}`);
                                    localStorage.removeItem("jarvis_gemini_key");
                                  } catch (_) {}
                                  
                                  // 2. Encrypt and save to server-only Firestore collection (user_secrets/{uid})
                                  try {
                                    const idToken = auth.currentUser 
                                      ? await Promise.race([
                                          auth.currentUser.getIdToken(),
                                          new Promise<string>((_, reject) => setTimeout(() => reject(new Error("Token timeout")), 4000))
                                        ]).catch(() => "")
                                      : "";
                                    
                                    if (!idToken) {
                                      throw new Error("Missing authentication token. Please log in again.");
                                    }
                                    
                                    const controller = new AbortController();
                                    const timeoutId = setTimeout(() => controller.abort(), 6000);
                                    try {
                                      const res = await fetch("/api/user-secret/gemini-key", {
                                        method: "POST",
                                        headers: {
                                          "Content-Type": "application/json",
                                          "Authorization": `Bearer ${idToken}`
                                        },
                                        body: JSON.stringify({ geminiKey: activeKey }),
                                        signal: controller.signal
                                      });
                                      if (!res.ok) {
                                        const errJson = await res.json().catch(() => ({}));
                                        throw new Error(errJson.message || `Server error: ${res.status}`);
                                      }
                                      const data = await res.json().catch(() => ({}));
                                      if (data.success !== true) {
                                        throw new Error(data.message || "Server save failed.");
                                      }
                                      setHasServerSavedKey(!!activeKey);
                                    } finally {
                                      clearTimeout(timeoutId);
                                    }
                                  } catch (secErr: any) {
                                    console.warn("Failed to encrypt and save key to server:", secErr);
                                    setApiKeySaveStatus("idle");
                                    showToast(`Error: ${secErr.message || "Failed to save API key securely."}`);
                                    return; // STOP! Do not navigate away or show success state.
                                  }

                                  // 3. Sync to Cloud Firestore profile without plaintext keys
                                  const bKey = (gmail || "").trim() || username || auth?.currentUser?.email || auth?.currentUser?.uid || "user";
                                  try {
                                    await Promise.race([
                                      syncUserProfileToCloud(bKey, {
                                        explicitClearGeminiKey: activeKey === ""
                                      }),
                                      new Promise((_, reject) => setTimeout(() => reject(new Error("Cloud sync timeout")), 4000))
                                    ]);
                                  } catch (err: any) {
                                    console.warn("Firebase API Key update notice:", err);
                                  }

                                  setApiKeySaveStatus("saved");
                                  showToast(activeKey ? "✓ API Key encrypted & saved securely!" : "✓ API Key cleared");
                                  setTimeout(() => {
                                    setApiKeySaveStatus("idle");
                                    navigateMenu("index");
                                  }, 400);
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
                                className="w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer outline-none shadow-sm bg-zinc-200 text-zinc-950 hover:bg-white hover:scale-105 active:scale-95"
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
                                className="w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer outline-none shadow-sm bg-zinc-200 text-zinc-950 hover:bg-white hover:scale-105 active:scale-95"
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
                                    className="w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer outline-none shadow-sm bg-zinc-800 text-zinc-200 hover:bg-zinc-700 border border-zinc-700"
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
                                    className="w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer outline-none shadow-sm bg-zinc-200 text-zinc-950 hover:bg-white hover:scale-105 active:scale-95"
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
                                      { id: "behavior-rules", label: "Behavior Rules", sub: "View, add and remove the rules JARVIS follows in every chat", icon: ShieldCheck, action: () => navigateMenu("behavior-rules") },
                                      { id: "scheduled-tasks", label: "Scheduled Tasks", sub: "View and manage upcoming reminders, study times, and tasks", icon: CalendarClock, action: () => navigateMenu("scheduled-tasks") },
                                      { id: "connectivity", label: t("connectivityLabel"), sub: "Manage Google Drive, GitHub, Notion, webhooks and tools", icon: Plug, action: () => navigateMenu("connectivity") },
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
                                            <div className="text-zinc-400 group-hover:text-zinc-200 group-hover:scale-105 transition-all shrink-0 flex items-center justify-center w-6 ml-0.5">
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
                                      { id: "api", label: t("jarvisHeartLabel"), sub: "Secure Gemini API key, runtime parameters", icon: Lock, action: () => navigateMenu("api") },
                                      { id: "storage", label: t("storageLabel"), sub: "Manage active file backups and view database storage quota", icon: HardDrive, action: () => navigateMenu("storage") },
                                      { id: "about", label: t("aboutLabel"), sub: "Technical specifications, version logs and credits", icon: Info, action: () => navigateMenu("about") },
                                      ...(isMasterAdmin ? [
                                        { id: "admin-console", label: "Admin Console", sub: "User access approval, whitelist management & revoke controls", icon: ShieldCheck, action: () => navigateMenu("admin-console") }
                                      ] : []),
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
                                            <div className="text-zinc-400 group-hover:text-zinc-200 group-hover:scale-105 transition-all shrink-0 flex items-center justify-center w-6 ml-0.5">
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
                                  <div className="bg-[#18191c] border border-red-500/20 rounded-2xl overflow-hidden shadow-sm">
                                    <motion.button
                                      type="button"
                                      whileTap={{ scale: 0.98 }}
                                      onClick={() => setIsLogoutModalOpen(true)}
                                      className="w-full text-left p-3.5 hover:bg-red-500/5 text-zinc-100 hover:text-white transition-all cursor-pointer flex items-center justify-between group active:bg-red-500/10"
                                    >
                                      <div className="flex items-center gap-3">
                                        <div className="text-red-400 group-hover:text-red-300 group-hover:scale-110 transition-all shrink-0 flex items-center justify-center w-6 ml-0.5">
                                          <LogOut size={18} />
                                        </div>
                                        <div>
                                          <div className="text-xs font-bold font-mono tracking-wide">{t("logoutLabel")}</div>
                                        </div>
                                      </div>
                                      <ChevronRight size={14} className="text-zinc-500 group-hover:text-red-500 group-hover:translate-x-0.5 transition-all" />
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
        <div className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] space-y-4 transition-all shadow-sm">
          <div className="flex items-center justify-between">
            <div className="text-[14px] font-bold tracking-wider font-mono text-zinc-100 uppercase block">
              <span className="flex items-center gap-2">
                <Lock size={14} className="text-zinc-400" />
                Gemini API Key
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-zinc-300 font-mono font-bold bg-zinc-800/80 px-2.5 py-1 rounded-md border border-zinc-700/60">
              <Cloud size={12} className="text-zinc-400" />
              <span>Cloud Synced</span>
            </div>
            {hasServerSavedKey && (
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-mono font-bold bg-emerald-950/40 px-2.5 py-1 rounded-md border border-emerald-800/60">
                <ShieldCheck size={12} className="text-emerald-400" />
                <span>Encrypted at Rest</span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-[11px] text-zinc-300 font-mono font-bold uppercase tracking-wider block">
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
                    const uid = auth?.currentUser?.uid || 'guest';
                    localStorage.removeItem(`jarvis_gemini_key_${uid}`);
                    localStorage.removeItem("jarvis_gemini_key");
                  } catch (_) {}
                }}
                placeholder={hasServerSavedKey ? "Key encrypted & active on server (enter new key to replace)" : "AIzaSy..."}
                className="w-full bg-[#121316] border border-zinc-700/60 focus:border-zinc-500 rounded-xl py-3 pl-4 pr-24 text-[13px] text-zinc-100 font-mono outline-none transition-all placeholder:text-zinc-500"
              />
              <div className="absolute right-2 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowApiKeyText(!showApiKeyText)}
                  className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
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
                    className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                    title="Copy Key"
                  >
                    <Copy size={15} />
                  </button>
                )}
              </div>
            </div>
            <p className="text-[10px] text-zinc-400 font-mono flex items-center gap-1 mt-1">
              <ShieldCheck size={12} className="text-zinc-400 shrink-0" />
              Secure Persistence: Encrypted at rest using AES-256-GCM in server user_secrets.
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
                  const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : "";
                  const res = await fetch("/api/analyze-token", {
                    method: "POST",
                    headers: { 
                      "Content-Type": "application/json",
                      ...(idToken ? { "Authorization": `Bearer ${idToken}` } : {})
                    },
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
              className="px-4 py-2.5 text-[11px] font-bold font-mono tracking-wider uppercase bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 rounded-xl cursor-pointer flex items-center gap-2 transition-all active:scale-98 disabled:opacity-50"
            >
              <Activity size={14} className={isTestingKey ? "animate-spin text-zinc-400" : "text-zinc-300"} />
              {isTestingKey ? "Testing..." : "Test Connection"}
            </button>
          </div>

          {/* Key Test Feedback Banner */}
          {keyTestResult && (
            <div className={`p-3 rounded-xl border text-xs font-mono flex items-start gap-2.5 animate-in fade-in duration-300 ${
              keyTestResult.success 
                ? "bg-zinc-800/80 border-zinc-700 text-zinc-200" 
                : "bg-red-500/10 border-red-500/30 text-red-300"
            }`}>
              {keyTestResult.success ? (
                <CheckCircle2 size={16} className="text-zinc-300 shrink-0 mt-0.5" />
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
        <div className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] space-y-4 relative overflow-hidden group shadow-sm">
          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-2 text-[14px] font-bold tracking-wider font-mono text-zinc-100 uppercase">
              <Activity size={18} className="text-zinc-400" />
              Live Analytics Dashboard
            </div>
            <div className="flex items-center gap-1 text-[9px] font-mono text-zinc-300 bg-zinc-800/80 px-2 py-0.5 rounded border border-zinc-700/60">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-pulse" />
              <span>LIVE CLOUD TELEMETRY</span>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono relative z-10 pt-1">
            <div className="bg-[#121316] border border-zinc-800 rounded-xl p-4 flex flex-col items-center justify-center hover:border-zinc-700 transition-colors">
              <span className="text-zinc-400 text-[9px] font-extrabold uppercase tracking-widest">Total Requests</span>
              <span className="text-zinc-100 text-2xl font-black mt-1.5">{totalRequests || 0}</span>
            </div>
            <div className="bg-[#121316] border border-zinc-800 rounded-xl p-4 flex flex-col items-center justify-center hover:border-zinc-700 transition-colors">
              <span className="text-zinc-400 text-[9px] font-extrabold uppercase tracking-widest">Success Rate</span>
              <span className="text-zinc-200 text-2xl font-black mt-1.5">{totalRequests > 0 ? Math.round((successRequests / totalRequests) * 100) : 100}%</span>
            </div>
            <div className="bg-[#121316] border border-zinc-800 rounded-xl p-4 flex flex-col items-center justify-center hover:border-zinc-700 transition-colors">
              <span className="text-zinc-400 text-[9px] font-extrabold uppercase tracking-widest">Total Tokens</span>
              <span className="text-zinc-300 text-2xl font-black mt-1.5">{totalTokens > 1000 ? (totalTokens/1000).toFixed(1)+'k' : totalTokens || 0}</span>
            </div>
            <div className="bg-[#121316] border border-zinc-800 rounded-xl p-4 flex flex-col items-center justify-center hover:border-zinc-700 transition-colors">
              <span className="text-zinc-400 text-[9px] font-extrabold uppercase tracking-widest">Avg Latency</span>
              <span className="text-zinc-300 text-2xl font-black mt-1.5">{averageResponseTime || 0}ms</span>
            </div>
          </div>

          {/* Real-time Latency Histogram Chart */}
          <div className="pt-2 relative z-10">
            <div className="flex items-center justify-between text-[9px] text-zinc-400 font-mono mb-2">
              <span>RESPONSE TIME TELEMETRY (RECENT CALLS)</span>
              <span>{latencyHistory[latencyHistory.length - 1] || 0}ms latest</span>
            </div>
            <div className="h-16 flex items-end justify-between gap-1.5 pt-1 px-1 bg-[#121316] border border-zinc-800/80 rounded-xl">
              {latencyHistory.slice(-16).map((val, i) => {
                const maxVal = Math.max(...latencyHistory, 500);
                const heightPercent = Math.min(100, Math.max(15, Math.round((val / maxVal) * 100)));
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1 group/bar h-full justify-end">
                    <div 
                      className="w-full rounded-t-sm transition-all duration-500 bg-gradient-to-t from-zinc-700 to-zinc-400 hover:from-zinc-500 hover:to-zinc-200" 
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
                            <ConnectorsAndToolsDashboard
                              workspaceToken={workspaceToken}
                              onWorkspaceTokenChange={(token) => {
                                setWorkspaceToken(token);
                                setAccessToken(token);
                              }}
                              userEmail={gmail}
                              username={username}
                            />
                          </motion.div>
                        )}

                        {/* SUB-PAGE 3: SYSTEM RESPONSE PERSONALIZATION */}
                        {menuSubpage === "personalization" && (
                          <motion.div
                            key="personalization"
                            className="flex-1 overflow-y-auto mt-4 pr-1 scrollbar-none pb-4 transform-gpu flex flex-col space-y-4 font-sans text-zinc-200"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <div className="flex-1 flex flex-col space-y-4 pb-6">
                              
                              {/* 1. Core Identity & User Context */}
                              <div className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] transition-all space-y-4 shadow-sm">
                                <div className="flex items-center gap-3 mb-2">
                                  <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center shrink-0">
                                    <User size={17} />
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-xs font-black font-mono tracking-wider text-zinc-100 uppercase">Core Identity</span>
                                    <span className="text-[11px] font-mono text-zinc-400 mt-0.5">How Jarvis knows and addresses you</span>
                                  </div>
                                </div>

                                <div className="space-y-3">
                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Preferred Call Sign / Nickname</label>
                                    <input
                                      type="text"
                                      maxLength={40}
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
                                      className="w-full bg-[#121316] border border-zinc-700/60 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 focus:bg-[#151619] transition-colors"
                                    />
                                  </div>
                                  
                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono">My Profession / Role</label>
                                    <input
                                      type="text"
                                      maxLength={80}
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
                                      className="w-full bg-[#121316] border border-zinc-700/60 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 focus:bg-[#151619] transition-colors"
                                    />
                                  </div>
                                  
                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono">User Context (About Me)</label>
                                    <textarea
                                      maxLength={1000}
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
                                      className="w-full h-24 resize-none bg-[#121316] border border-zinc-700/60 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 focus:bg-[#151619] transition-colors scrollbar-none"
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* 2. Base style and tone Matrix */}
                              <div className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] transition-all space-y-3 shadow-sm">
                                <div 
                                  onClick={() => setIsStyleToneDropdownOpen(!isStyleToneDropdownOpen)}
                                  className="flex justify-between items-center cursor-pointer select-none group"
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center shrink-0 group-hover:scale-105 transition-all">
                                      <Sliders size={17} />
                                    </div>
                                    <div className="flex flex-col">
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs font-black font-mono tracking-wider text-zinc-100 uppercase">Base style & tone</span>
                                        <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase bg-zinc-800 text-zinc-200 border border-zinc-700">
                                          {[
                                            { id: "Friendly", title: "Friendly" },
                                            { id: "Professional", title: "Professional" },
                                            { id: "Mentor", title: "Mentor" },
                                            { id: "Sarcastic", title: "Sarcastic" },
                                            { id: "Custom", title: "Custom" },
                                          ].find(opt => opt.id.toLowerCase() === (baseStyleTone || "friendly").toLowerCase())?.title || baseStyleTone}
                                        </span>
                                      </div>
                                      <span className="text-[11px] font-mono text-zinc-400 mt-0.5">
                                        How JARVIS sounds and responds
                                      </span>
                                    </div>
                                  </div>
                                  <motion.div animate={{ rotate: isStyleToneDropdownOpen ? 180 : 0 }}>
                                    <ChevronDown size={18} className="text-zinc-400 group-hover:text-zinc-200 transition-colors" />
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
                                                  ? "bg-zinc-800 border border-zinc-600" 
                                                  : "bg-[#121316] border border-zinc-800 hover:bg-zinc-800/80"
                                              }`}
                                            >
                                              <span className={`text-xs font-bold font-mono tracking-wide ${isSelected ? "text-zinc-100" : "text-zinc-300"}`}>
                                                {opt.title}
                                              </span>
                                              <span className="text-[10px] text-zinc-400 mt-1 leading-snug">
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
                              <div className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] transition-all space-y-4 shadow-sm">
                                <div className="flex items-center gap-3 mb-2">
                                  <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center shrink-0">
                                    <Brain size={17} />
                                  </div>
                                  <div className="flex flex-col">
                                    <span className="text-xs font-black font-mono tracking-wider text-zinc-100 uppercase">System Instructions</span>
                                    <span className="text-[11px] font-mono text-zinc-400 mt-0.5">Personal Style & Preferences</span>
                                  </div>
                                </div>
                                <div className="text-[10px] text-zinc-400 font-mono italic px-1">
                                  Define preferred tone, language, formatting, or persona styles for Jarvis to follow.
                                </div>
                                <textarea
                                  maxLength={2000}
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
                                  className="w-full h-32 resize-none bg-[#121316] border border-zinc-700/60 rounded-xl px-4 py-3 text-sm text-zinc-200 font-mono placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 focus:bg-[#151619] transition-colors"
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
                              <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-none py-4 font-sans text-zinc-200">
                                
                                {/* Row 1: Manage memories */}
                                <button
                                  type="button"
                                  onClick={() => setMemoriesSubView("saved")}
                                  className="w-full p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] flex items-center justify-between transition-all select-none text-left cursor-pointer hover:bg-[#202226] group shadow-sm"
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center shrink-0 group-hover:scale-105 transition-all">
                                      <Brain size={17} />
                                    </div>
                                    <div>
                                      <span className="text-xs font-black font-mono tracking-wider text-zinc-100 uppercase block">Manage Core Memories</span>
                                      <span className="text-[11px] font-sans text-zinc-400 mt-0.5">View and edit synchronized neural facts</span>
                                    </div>
                                  </div>
                                  <ChevronRight size={18} className="text-zinc-400 group-hover:text-zinc-200 transition-all" />
                                </button>

                                {/* System Settings Wrapper */}
                                <div className="rounded-2xl border border-zinc-800 bg-[#18191c] overflow-hidden divide-y divide-zinc-800/80 shadow-sm">
                                  {/* Row 2: Reference saved memories switch */}
                                  <div className="p-4 sm:p-5 flex items-center justify-between group hover:bg-[#202226]/50 transition-all cursor-pointer" onClick={() => setIsReferenceMemories(!isReferenceMemories)}>
                                    <div className="flex flex-col pr-3">
                                      <span className="text-xs font-bold font-mono tracking-wide text-zinc-200 group-hover:text-zinc-100 uppercase">Reference saved memories</span>
                                      <span className="text-[11px] font-sans text-zinc-400 mt-0.5">Allows Jarvis to fetch stored personal facts during synthesis</span>
                                    </div>
                                    <button
                                      type="button"
                                      className={`relative shrink-0 w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                                        isReferenceMemories ? "bg-zinc-200" : "bg-zinc-800 border border-zinc-700"
                                      }`}
                                    >
                                      <motion.div 
                                        animate={{ x: isReferenceMemories ? 20 : 0 }}
                                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                        className={`w-5 h-5 rounded-full shadow-md ${isReferenceMemories ? "bg-zinc-950" : "bg-zinc-400"}`} 
                                      />
                                    </button>
                                  </div>

                                  {/* Row 3: Reference chats and files switch */}
                                  <div className="p-4 sm:p-5 flex items-center justify-between group hover:bg-[#202226]/50 transition-all cursor-pointer" onClick={() => setIsReferenceHistory(!isReferenceHistory)}>
                                    <div className="flex flex-col pr-3">
                                      <span className="text-xs font-bold font-mono tracking-wide text-zinc-200 group-hover:text-zinc-100 uppercase">Reference chat history</span>
                                      <span className="text-[11px] font-sans text-zinc-400 mt-0.5">Contextual awareness from previous conversations</span>
                                    </div>
                                    <button
                                      type="button"
                                      className={`relative shrink-0 w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                                        isReferenceHistory ? "bg-zinc-200" : "bg-zinc-800 border border-zinc-700"
                                      }`}
                                    >
                                      <motion.div 
                                        animate={{ x: isReferenceHistory ? 20 : 0 }}
                                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                        className={`w-5 h-5 rounded-full shadow-md ${isReferenceHistory ? "bg-zinc-950" : "bg-zinc-400"}`} 
                                      />
                                    </button>
                                  </div>
                                </div>

                                {/* Persona Context Fields */}
                                <div className="space-y-3">
                                  <div className="text-xs font-black text-zinc-100 uppercase tracking-wider font-mono flex items-center gap-2 ml-1">
                                    <User size={14} className="text-zinc-400" />
                                    <span>Identity Context Parameters</span>
                                  </div>
                                  
                                  <div className="rounded-2xl border border-zinc-800 bg-[#18191c] p-4 sm:p-5 space-y-4 shadow-sm">
                                    {/* Row 4: Your nickname input */}
                                    <div className="space-y-1.5">
                                      <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">Preferred Designation</span>
                                      <div className="rounded-xl border border-zinc-700/60 bg-[#121316] focus-within:border-zinc-500 transition-all">
                                        <input
                                          type="text"
                                          value={nicknameMemory}
                                          onChange={(e) => setNicknameMemory(e.target.value)}
                                          placeholder="e.g. Commander, Sir"
                                          className="w-full p-3 bg-transparent border-none outline-none font-sans text-sm text-zinc-100 placeholder:text-zinc-500 rounded-xl"
                                        />
                                      </div>
                                    </div>

                                    {/* Row 5: Your occupation input */}
                                    <div className="space-y-1.5">
                                      <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">Current Objective / Occupation</span>
                                      <div className="rounded-xl border border-zinc-700/60 bg-[#121316] focus-within:border-zinc-500 transition-all">
                                        <input
                                          type="text"
                                          value={occupationMemory}
                                          onChange={(e) => setOccupationMemory(e.target.value)}
                                          placeholder="e.g. Software Engineer"
                                          className="w-full p-3 bg-transparent border-none outline-none font-sans text-sm text-zinc-100 placeholder:text-zinc-500 rounded-xl"
                                        />
                                      </div>
                                    </div>

                                    {/* Row 6: More about you textarea */}
                                    <div className="space-y-1.5">
                                      <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">Neural Overrides (Interests/Values)</span>
                                      <div className="rounded-xl border border-zinc-700/60 bg-[#121316] focus-within:border-zinc-500 transition-all">
                                        <textarea
                                          rows={4}
                                          value={moreAboutUser}
                                          onChange={(e) => setMoreAboutUser(e.target.value)}
                                          placeholder="Specific formatting or personal traits..."
                                          className="w-full p-3 bg-transparent border-none outline-none font-sans text-sm text-zinc-100 placeholder:text-zinc-500 rounded-xl resize-none"
                                        />
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              /* SAVED MEMORIES VIEW WITH INTEGRATED LIST & SEARCH */
                              <div className="flex-1 flex flex-col py-4 overflow-hidden relative font-sans text-zinc-200">
                                
                                {/* Info Box Popup */}
                                <AnimatePresence>
                                  {isMemoryInfoOpen && (
                                    <motion.div
                                      initial={{ opacity: 0, y: -8 }}
                                      animate={{ opacity: 1, y: 0, scale: 1 }}
                                      exit={{ opacity: 0, y: -10, scale: 0.98 }}
                                      className="p-4 rounded-xl border border-zinc-800 bg-[#18191c] mb-4 select-none text-xs leading-relaxed transition-all text-zinc-300 shadow-sm"
                                    >
                                      <div className="flex items-center gap-2 mb-1.5 text-zinc-200 font-mono font-bold uppercase tracking-wider">
                                        <Info size={14} className="text-zinc-400" />
                                        <span>Neural Database Logistics</span>
                                      </div>
                                      <p className="text-zinc-300/80">
                                        Jarvis accumulates memories based on explicit statements, questions, or configurations you designate. You can query, review, or erase specific memory nodes at any time.
                                      </p>
                                    </motion.div>
                                  )}
                                </AnimatePresence>

                                {/* Search Capsule */}
                                <div className="mb-4 relative select-none">
                                  <Search size={14} className="absolute left-4 top-3.5 text-zinc-400" />
                                  <input
                                    type="text"
                                    value={memoriesSearchQuery}
                                    onChange={(e) => setMemoriesSearchQuery(e.target.value)}
                                    placeholder="Search memory grid..."
                                    className="w-full pl-10 pr-12 py-3 rounded-xl text-xs font-mono outline-none transition-all bg-[#121316] border border-zinc-700/60 text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500"
                                  />
                                  {memoriesSearchQuery && (
                                    <button
                                      type="button"
                                      onClick={() => setMemoriesSearchQuery("")}
                                      className="absolute right-3 top-2.5 px-2 py-1 text-[10px] uppercase font-bold font-mono rounded bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-all cursor-pointer"
                                    >
                                      CLR
                                    </button>
                                  )}
                                </div>

                                {/* Custom Inline Add Memory to test immediately */}
                                <div className="mb-4 flex gap-2 select-none bg-[#18191c] p-1.5 rounded-xl border border-zinc-800 shadow-sm">
                                  <input
                                    type="text"
                                    placeholder="Add new manual memory node..."
                                    value={newMemoryInputText}
                                    onChange={(e) => setNewMemoryInputText(e.target.value)}
                                    className="flex-1 px-3 py-2 bg-transparent text-xs font-sans outline-none text-zinc-100 placeholder:text-zinc-500"
                                    onKeyDown={(e) => { if (e.key === "Enter" && newMemoryInputText.trim()) {
                                        const bKey = (gmail || "").trim() || username || auth?.currentUser?.email || auth?.currentUser?.uid || "user";
                                        const now = new Date();
                                        const newMem = {
                                          id: `mem-${now.getTime()}`,
                                          text: newMemoryInputText.trim(),
                                          createdAt: now.getTime(),
                                          timestamp: formatCurrentMemoryTimestamp(now)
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
                                        const now = new Date();
                                        const newMem = {
                                          id: `mem-${now.getTime()}`,
                                          text: newMemoryInputText.trim(),
                                          createdAt: now.getTime(),
                                          timestamp: formatCurrentMemoryTimestamp(now)
                                        };
                                        setJarvisMemories(prev => [newMem, ...prev]);
                                        syncJarvisMemoryToCloud(bKey, newMem).catch((err) => console.warn("Memory cloud sync:", err));
                                        setNewMemoryInputText("");
                                      }
                                    }}
                                    className="px-4 py-2 text-[10px] font-black font-mono tracking-widest uppercase rounded-lg transition-all cursor-pointer bg-zinc-800 border border-zinc-700 text-zinc-200 hover:bg-zinc-700"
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
                                        <div className="p-8 text-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 select-none mt-2">
                                          <Brain size={28} className="text-zinc-500 mx-auto mb-3" />
                                          <p className="text-[11px] font-mono text-zinc-400 uppercase tracking-wide">No active memory nodes detected</p>
                                        </div>
                                      );
                                    }
                                    return filtered.map((mem) => {
                                      const { date, time, full } = formatMemoryTimestamp(mem);
                                      return (
                                        <div
                                          key={mem.id}
                                          className="p-3.5 sm:p-4 rounded-xl border border-zinc-800 bg-[#18191c] transition-all text-left flex justify-between items-start gap-4 group/mem-item hover:border-zinc-700 hover:bg-[#202226]"
                                        >
                                          <div className="flex-1 min-w-0">
                                            <span className="text-xs leading-relaxed font-sans text-zinc-200 block mb-2 break-words selection:bg-zinc-700">{mem.text}</span>
                                            <div className="flex flex-wrap items-center gap-1.5 text-[9px] font-mono font-normal">
                                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800/60 border border-zinc-700/50 text-zinc-400 font-normal">
                                                <Calendar size={9.5} className="text-zinc-400 shrink-0" />
                                                <span>{date}</span>
                                              </span>
                                              {time ? (
                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800/60 border border-zinc-700/50 text-zinc-400 font-normal">
                                                  <Clock size={9.5} className="text-zinc-400 shrink-0" />
                                                  <span>{time}</span>
                                                </span>
                                              ) : (
                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800/60 border border-zinc-700/50 text-zinc-400 font-normal">
                                                  <Clock size={9.5} className="text-zinc-500 shrink-0" />
                                                  <span>{full}</span>
                                                </span>
                                              )}
                                            </div>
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
                                      );
                                    });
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
                                    className="w-full py-3.5 font-bold font-mono text-[11px] tracking-widest uppercase rounded-full transition-all cursor-pointer flex items-center justify-center gap-2 border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20"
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
                                  className="w-28 h-28 rounded-full border-2 border-zinc-700 bg-zinc-900 hover:border-zinc-500 overflow-hidden flex items-center justify-center font-black text-zinc-100 text-3xl uppercase cursor-pointer group transition-all"
                                >
                                  {avatarImage ? (
                                    <img src={avatarImage} alt="Profile Avatar" className="w-full h-full object-cover group-hover:scale-105 transition-transform" referrerPolicy="no-referrer" />
                                  ) : (
                                    avatarInitials || tempProfileName.charAt(0) || "M"
                                  )}
                                </div>

                                {/* Dark-themed overlapping Camera button overlay */}
                                <button
                                  type="button"
                                  onClick={() => document.getElementById("profile-manage-avatar-input")?.click()}
                                  className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center cursor-pointer hover:bg-zinc-700 hover:text-white active:scale-90 transition-all focus:outline-none"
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
                                  <div className="border border-zinc-700/70 focus-within:border-zinc-500 rounded-2xl px-4 py-3.5 bg-[#121316] transition-all relative">
                                    <label className="absolute -top-2 left-4 bg-[#18191c] px-1.5 text-[10px] font-bold text-zinc-400 font-sans uppercase tracking-wider">
                                      Name
                                    </label>
                                    <input
                                      type="text"
                                      value={tempProfileName}
                                      onChange={(e) => setTempProfileName(e.target.value)}
                                      className="w-full bg-transparent text-sm text-zinc-100 outline-none font-sans font-medium placeholder:text-zinc-500"
                                      placeholder="Enter professional name"
                                    />
                                  </div>
                                </div>

                                {/* Input field 2: Email */}
                                <div className="relative">
                                  <div className="border border-zinc-800 rounded-2xl px-4 py-3.5 bg-[#121316]/60 transition-all relative">
                                    <label className="absolute -top-2 left-4 bg-[#18191c] px-1.5 text-[10px] font-bold text-zinc-500 font-sans uppercase tracking-wider">
                                      Email
                                    </label>
                                    <input
                                      type="email"
                                      value={auth.currentUser?.email || gmail || ""}
                                      readOnly
                                      className="w-full bg-transparent text-sm text-zinc-400 outline-none font-sans font-medium cursor-not-allowed placeholder:text-zinc-600"
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Explanatory description helper */}
                              <p className="text-xs text-zinc-400 font-sans text-center px-4 mb-8 leading-relaxed">
                                Your profile helps people recognize you.
                              </p>


                            </div>
                          </motion.div>
                        )}


                        {/* SUB-PAGE 2: APPEARANCE AND THEME */}
                        {menuSubpage === "appearance-theme" && (
                          <motion.div
                            key="appearance-theme"
                            className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 font-sans text-zinc-200 transform-gpu flex flex-col"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <div className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] space-y-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center shrink-0">
                                  <Palette size={17} />
                                </div>
                                <div>
                                  <div className="text-xs font-black font-mono tracking-wider text-white uppercase block">System Skin & Aesthetics</div>
                                  <div className="text-[11px] font-sans text-zinc-400 mt-0.5">Select the OS environment skin and styling</div>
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
                                          ? "bg-zinc-800/90 border-zinc-600 text-zinc-100 shadow-sm" 
                                          : "bg-zinc-900/60 border-zinc-800 hover:bg-zinc-800/60 hover:border-zinc-700 text-zinc-300"
                                      }`}
                                    >
                                      <div className="flex gap-3">
                                        <div className="w-10 h-10 rounded-lg flex items-center justify-center border border-zinc-700 bg-zinc-950/60 relative overflow-hidden shrink-0 shadow-inner">
                                          <div className={`absolute top-0 left-0 w-1/2 h-full ${t.colors[0]}`} />
                                          <div className={`absolute top-0 right-0 w-1/2 h-full ${t.colors[1]}`} />
                                        </div>
                                        <div>
                                          <div className="text-xs font-bold uppercase tracking-wider font-mono text-white group-hover:text-zinc-200 transition-colors">{t.name}</div>
                                          <div className={`text-[10px] leading-normal mt-0.5 ${isActive ? "text-zinc-300" : "text-zinc-400"}`}>{t.desc}</div>
                                        </div>
                                      </div>
                                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ml-2 ${
                                        isActive ? "border-transparent bg-zinc-200 text-zinc-950" : "border-zinc-700 bg-transparent"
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
                            className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 font-sans text-zinc-200 transform-gpu flex flex-col"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <div className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] space-y-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center shrink-0">
                                  <Sparkles size={17} />
                                </div>
                                <div>
                                  <div className="text-xs font-black font-mono tracking-wider text-white uppercase block">Interface Accent Color</div>
                                  <div className="text-[11px] font-sans text-zinc-400 mt-0.5">Customize UI accents</div>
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
                                          ? "bg-zinc-800/80 border-zinc-500" 
                                          : "bg-zinc-900/60 border-zinc-800 hover:bg-zinc-800/60 hover:border-zinc-700"
                                      }`}
                                      style={{
                                        borderColor: isSelected ? color.colorHex : undefined,
                                        boxShadow: isSelected ? `0 0 12px ${color.colorHex}22` : undefined,
                                        backgroundColor: isSelected ? `${color.colorHex}15` : undefined
                                      }}
                                    >
                                      <div 
                                        className="w-8 h-8 rounded-full relative flex items-center justify-center shadow-md group-hover:scale-110 transition-transform duration-300"
                                        style={{ backgroundColor: color.colorHex }}
                                      >
                                        {isSelected && <Check size={14} style={{ color: appTheme === "slate" ? '#ffffff' : '#000000' }} className="font-black relative z-10" strokeWidth={4} />}
                                      </div>
                                      <div 
                                        className="text-[10px] font-bold uppercase tracking-wider font-mono"
                                        style={{ color: isSelected ? color.colorHex : '#a1a1aa' }}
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
                            className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 text-zinc-200 transform-gpu flex flex-col font-sans"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <div className="flex flex-col gap-4 font-sans px-1">
                              {/* Language Settings Card */}
                              <div className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] transition-all">
                                <button
                                  type="button"
                                  onClick={() => setIsGeneralLangExpanded(!isGeneralLangExpanded)}
                                  className="w-full text-left flex justify-between items-center outline-none cursor-pointer group"
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center shrink-0 group-hover:scale-105 transition-all">
                                      <Globe size={17} />
                                    </div>
                                    <div className="space-y-0.5">
                                      <span className="text-xs font-black text-white uppercase tracking-wider font-mono group-hover:text-zinc-200 transition-colors">{t("languageLabel")}</span>
                                      <span className="text-[11px] text-zinc-400 font-sans block">{textLanguage}</span>
                                    </div>
                                  </div>
                                  <ChevronRight 
                                    size={16} 
                                    className={`text-zinc-500 transition-transform duration-200 ${isGeneralLangExpanded ? "rotate-90 text-zinc-200" : "group-hover:text-white group-hover:translate-x-0.5"}`} 
                                  />
                                </button>
                                
                                <AnimatePresence>
                                  {isGeneralLangExpanded && (
                                    <motion.div 
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: "auto" }}
                                      exit={{ opacity: 0, height: 0 }}
                                      className="mt-4 pt-3 border-t border-zinc-800 space-y-1.5 overflow-hidden"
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
                                                ? "bg-zinc-800 text-zinc-100 border border-zinc-600 shadow-sm" 
                                                : "hover:bg-zinc-800/50 hover:border-zinc-700 text-zinc-300 border border-transparent"
                                            }`}
                                          >
                                            <span className="text-xs font-bold font-mono tracking-wide uppercase">{lang}</span>
                                            {isSelected && (
                                              <div className="w-5 h-5 rounded-full bg-zinc-200 text-zinc-950 flex items-center justify-center">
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
                            </div>
                          </motion.div>
                        )}


                        {/* SUB-PAGE 5: VOICE */}
                        {menuSubpage === "voice" && (
                          <motion.div
                            key="voice"
                            className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 text-zinc-200 transform-gpu flex flex-col"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <div className="flex flex-col gap-4 font-sans px-1">
                              {/* 1. Live AI Voice Persona */}
                              <div className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] space-y-4 transition-all">
                                <div>
                                  <span className="text-[14px] font-bold tracking-wider font-mono text-white uppercase block mb-1">Live Voice Persona</span>
                                  <span className="text-xs text-zinc-400 block font-sans">Select the vocal identity JARVIS uses during real-time Live Voice conversation.</span>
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
                                          isSelected ? "bg-zinc-800 text-zinc-100 border-zinc-600 shadow-sm" : "hover:bg-zinc-800/50 text-zinc-300 border-transparent hover:border-zinc-700"
                                        }`}
                                      >
                                        <div className="space-y-0.5 max-w-[75%]">
                                          <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold uppercase tracking-wider font-mono">{v.label}</span>
                                            <span className="text-[10px] text-zinc-400 font-mono">({v.tag})</span>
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
                                                ? "bg-zinc-700 border-zinc-500 text-zinc-100"
                                                : "bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-600 hover:bg-zinc-800"
                                            }`}
                                            title={previewVoiceId === v.id ? "Stop preview" : "Listen to preview"}
                                          >
                                            {previewVoiceId === v.id ? (
                                              <Pause size={12} className="text-zinc-200 animate-pulse" />
                                            ) : (
                                              <Play size={12} fill="currentColor" className="opacity-80" />
                                            )}
                                          </button>
                                          {isSelected && <Check size={14} className="text-zinc-200" />}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* 2. Live Vocal Language Profile */}
                              <div className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] space-y-4 transition-all">
                                <div className="flex justify-between items-center">
                                  <div>
                                    <span className="text-[14px] font-bold tracking-wider font-mono text-white uppercase block mb-1">Live Vocal Language Profile</span>
                                    <span className="text-xs text-zinc-400 block font-sans">Configure regional speech interpretation and response language for Live Voice.</span>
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
                                    className="w-full bg-zinc-900 border border-zinc-700 hover:border-zinc-600 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-zinc-500 cursor-pointer transition-all appearance-none font-sans font-medium"
                                  >
                                    <option value="English" className="bg-zinc-900 text-white">English (UK/US Global Standard)</option>
                                    <option value="Bengali" className="bg-zinc-900 text-white">Bengali (বাংলা - India/Bangladesh)</option>
                                    <option value="Hindi" className="bg-zinc-900 text-white">Hindi (हिन्दी - India)</option>
                                    <option value="Benglish" className="bg-zinc-900 text-white">Benglish (Bangla script written in English alphabet)</option>
                                    <option value="Mix" className="bg-zinc-900 text-white">Multilingual Auto-Match (Dynamic Script)</option>
                                  </select>
                                  <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-zinc-400">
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
                            className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 font-mono text-zinc-200 transform-gpu flex flex-col"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <div className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] space-y-5">
                              <div>
                                <h3 className="text-sm font-black text-white uppercase tracking-wider mb-2 font-mono flex items-center gap-2">
                                  <div className="w-8 h-8 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center shrink-0">
                                    <HardDrive size={16} />
                                  </div>
                                  Database Storage Overview
                                </h3>
                                <p className="text-zinc-400 text-[11px] leading-relaxed font-sans">
                                  Manage active client caching layers, view Firestore cloud storage limits, and manage manual synchronizations.
                                </p>
                              </div>

                              {/* Cloud Storage quota visual */}
                              <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl space-y-3.5 shadow-inner">
                                <div className="flex justify-between items-center">
                                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Cloud Data Usage</span>
                                  <span className="text-zinc-200 font-bold text-[10px] font-mono">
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
                                <div className="w-full bg-zinc-900 rounded-full h-2.5 overflow-hidden border border-zinc-800 shadow-inner">
                                  <div className="bg-gradient-to-r from-zinc-400 to-zinc-200 h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0.1, ((JSON.stringify(chatHistoryItems).length + JSON.stringify(jarvisMemories).length + 1500) / (5120 * 1024 * 1024)) * 100))}%` }} />
                                </div>
                                <div className="flex justify-between text-[9px] text-zinc-500 font-semibold uppercase font-mono">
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
                              <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl divide-y divide-zinc-800 space-y-2 text-[10.5px] shadow-inner font-sans">
                                <div className="flex justify-between pb-2 items-center">
                                  <span className="text-zinc-400 uppercase font-bold text-[9px] tracking-wider font-mono">Active Database:</span>
                                  <span className="text-zinc-200 font-bold bg-zinc-800 px-2 py-0.5 rounded-md border border-zinc-700">Cloud Firestore DB</span>
                                </div>
                                <div className="flex justify-between py-2 items-center">
                                  <span className="text-zinc-400 uppercase font-bold text-[9px] tracking-wider font-mono">Offline Cache:</span>
                                  <span className="text-emerald-400 font-bold uppercase flex items-center gap-1.5 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Active (Local)
                                  </span>
                                </div>
                                <div className="flex justify-between py-2 items-center">
                                  <span className="text-zinc-400 uppercase font-bold text-[9px] tracking-wider font-mono">Last Backup Sync:</span>
                                  <span className="text-zinc-200 font-bold text-[10px]">Just now</span>
                                </div>
                              </div>


                              {/* Cloud Storage File Explorer */}
                              <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl space-y-3.5 shadow-inner">
                                <h4 className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-2 flex items-center justify-between font-mono">
                                  <span>Cloud Uploads & Generated Media</span>
                                  <span className="text-zinc-200 flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live DB</span>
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
                                        <div className="py-6 text-center text-zinc-500 text-[10px] uppercase font-bold font-mono border border-dashed border-zinc-800 rounded-xl">
                                          No files uploaded yet
                                        </div>
                                      );
                                    }

                                    return (
                                      <div className="space-y-4 font-sans">
                                        {/* Images Section */}
                                        {allImages.length > 0 && (
                                          <div>
                                            <h5 className="text-[9px] text-zinc-400 uppercase font-bold mb-2 tracking-wider font-mono">Photos & Images ({allImages.length})</h5>
                                            <div className="grid grid-cols-3 gap-2">
                                              {allImages.reverse().map((file, i) => (
                                                <div key={`img-${file.id}-${i}`} className="relative group cursor-pointer aspect-square rounded-lg overflow-hidden border border-zinc-800 hover:border-zinc-600 transition-all bg-zinc-900" onClick={() => window.open(file.url, '_blank')}>
                                                  <img src={file.url} alt="upload" className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all duration-300" />
                                                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2">
                                                    <span className="text-[8px] text-zinc-200 font-bold uppercase truncate tracking-wider font-mono">{file.sender === 'jarvis' ? 'Generated' : 'Uploaded'}</span>
                                                    <span className="text-[7.5px] text-zinc-400 font-mono">{((file.url?.length || 0) / 1024).toFixed(1)} KB</span>
                                                  </div>
                                                </div>
                                              ))}
                                            </div>
                                          </div>
                                        )}
                                        
                                        {/* Documents Section */}
                                        {allDocs.length > 0 && (
                                          <div className="pt-3 border-t border-zinc-800">
                                            <h5 className="text-[9px] text-zinc-400 uppercase font-bold mb-2 tracking-wider font-mono">Documents & Files ({allDocs.length})</h5>
                                            <div className="space-y-2">
                                              {allDocs.reverse().map((file, i) => (
                                                <div key={`doc-${file.id}-${i}`} className="flex items-center gap-3 p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/40 transition-all cursor-pointer group shadow-sm" onClick={() => window.open(file.url, '_blank')}>
                                                  <div className="w-9 h-9 shrink-0 rounded-lg bg-zinc-800 flex items-center justify-center border border-zinc-700 group-hover:bg-zinc-750 group-hover:border-zinc-600 transition-colors">
                                                    <FileText className="w-4 h-4 text-zinc-400 group-hover:text-zinc-200 transition-colors" />
                                                  </div>
                                                  <div className="flex-1 min-w-0">
                                                    <div className="text-[11px] text-zinc-200 font-bold truncate group-hover:text-white transition-colors">
                                                      Document File
                                                    </div>
                                                    <div className="text-[9.5px] text-zinc-500 flex gap-2 font-mono mt-0.5">
                                                      <span className="uppercase text-zinc-400 font-bold">{file.type.split('/')[1] || 'FILE'}</span>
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
                                  className="w-full py-3 bg-zinc-800 border border-zinc-700 text-zinc-200 text-[10px] uppercase tracking-widest font-black font-mono rounded-xl hover:bg-zinc-700 hover:border-zinc-600 transition-all cursor-pointer text-center"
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
                                  className="w-full py-3 bg-red-500/10 border border-red-500/30 text-red-400 text-[10px] uppercase tracking-widest font-black font-mono rounded-xl hover:bg-red-500/20 hover:border-red-400 transition-all cursor-pointer text-center"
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
                            className="flex-1 overflow-y-auto mt-4 space-y-4 pr-1 scrollbar-none pb-4 font-mono text-zinc-200 transform-gpu"
                            style={{ willChange: "transform, opacity" }}
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                          <div className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] space-y-5 text-[11px] leading-relaxed font-sans">
                            <div className="flex items-start gap-3">
                              <div className="w-10 h-10 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-200 flex items-center justify-center shrink-0">
                                <Sparkles size={20} />
                              </div>
                              <p className="text-zinc-200 font-medium">
                                <span className="text-zinc-400 font-extrabold mr-1 font-mono">▶</span>
                                JARVIS OS is a futuristic AI assistant system designed with a vision to create a next-generation intelligent operating experience directly from mobile devices.
                              </p>
                            </div>

                            <p className="text-zinc-300">
                              Built using advanced web technologies like HTML, CSS, React, and Gemini, JARVIS combines modern artificial intelligence with a sleek cyber-inspired glassmorphism interface.
                            </p>

                            <div className="border-t border-zinc-800 pt-4">
                              <h3 className="text-xs font-black text-white uppercase tracking-wider mb-3.5 flex items-center gap-2 font-mono">
                                <div className="w-6 h-6 rounded-md bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center">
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
                                  <div key={fIdx} className="flex gap-3 bg-zinc-900/60 border border-zinc-800 p-3 rounded-xl hover:border-zinc-700 hover:bg-zinc-800/40 transition-all shadow-inner group">
                                    <span className="text-zinc-400 font-extrabold text-[12px] select-none leading-none mt-0.5 opacity-70 group-hover:opacity-100 transition-opacity">•</span>
                                    <div>
                                      <div className="text-white font-bold text-[10px] uppercase tracking-wide leading-normal font-mono group-hover:text-zinc-200 transition-colors">
                                        {feature.title}
                                      </div>
                                      <div className="text-zinc-400 text-[9.5px] mt-1.5 leading-normal">
                                        {feature.desc}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <p className="border-t border-zinc-800 pt-4 text-zinc-300 italic text-[10.5px] leading-relaxed relative">
                              <span className="absolute -top-3 left-4 bg-[#18191c] px-2 text-zinc-500 text-2xl font-serif">"</span>
                              Every part of JARVIS OS was crafted with creativity, experimentation, and passion for innovation. This is not just a project — it is a dream built with imagination, determination, countless late-night coding sessions, and the belief that even a single person with a smartphone can create something futuristic and extraordinary. JARVIS reflects the idea that powerful AI systems can be built from pure passion and vision.
                            </p>

                            <div className="border-t border-zinc-800 pt-4 space-y-2 text-[10px] font-mono bg-zinc-950/60 p-4 rounded-xl border border-zinc-800 shadow-inner mt-2">
                              <div className="flex justify-between border-b border-zinc-800/60 pb-2">
                                <span className="text-zinc-400 font-semibold uppercase">Version:</span>
                                <span className="text-zinc-200 font-bold tracking-wider">Jarvis 1.00</span>
                              </div>
                              <div className="flex justify-between border-b border-zinc-800/60 pb-2">
                                <span className="text-zinc-400 font-semibold uppercase">Developer:</span>
                                <span className="text-white font-bold">Mohit Khan (Original Creator)</span>
                              </div>
                              <div className="flex justify-between border-b border-zinc-800/60 pb-2">
                                <span className="text-zinc-400 font-semibold uppercase">Status:</span>
                                <span className="text-emerald-400 font-bold uppercase animate-pulse flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Online & Evolving</span>
                              </div>
                              <div className="flex flex-col gap-1.5 pt-1">
                                <span className="text-zinc-400 font-semibold uppercase">Mission:</span>
                                <span className="text-zinc-300 italic font-medium">"Building the future, one line of code at a time."</span>
                              </div>
                            </div>
                          </div>
                          </motion.div>
                        )}

                        {/* SUB-PAGE: SCHEDULED TASKS FULL-SCREEN VIEW */}
                        {menuSubpage === "scheduled-tasks" && (
                          <motion.div
                            key="scheduled-tasks"
                            className="flex-1 flex flex-col overflow-hidden transform-gpu h-full"
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <ScheduledTasksView
                              tasks={scheduledTasks}
                              onAddTask={handleAddScheduledTask}
                              onDeleteTask={handleDeleteScheduledTask}
                              onToggleTaskStatus={handleToggleScheduledTaskStatus}
                              onClearExpiredTasks={handleClearExpiredTasks}
                              onBack={() => navigateMenu("index")}
                            />
                          </motion.div>
                        )}

                        {/* SUB-PAGE: BEHAVIOR RULES VIEW */}
                        {menuSubpage === "behavior-rules" && (
                          <motion.div
                            key="behavior-rules"
                            className="flex-1 flex flex-col overflow-hidden transform-gpu h-full text-zinc-200"
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <div className="flex-1 flex flex-col py-4 overflow-hidden relative font-sans text-zinc-200">
                              {/* Short helper text */}
                              <p className="text-[11px] leading-relaxed text-zinc-400 mb-4 select-none px-0.5">
                                These are the tone, language and format preferences JARVIS follows in every chat. They can never override safety, privacy, identity or tool rules. Rules apply to new chats immediately; in Live voice they apply from your next Live session.
                              </p>

                              {/* Add-rule row */}
                              <div className="mb-3 flex flex-col gap-1 select-none">
                                <div className="flex items-center gap-2 bg-[#18191c] p-1.5 rounded-xl border border-zinc-800 shadow-sm">
                                  <input
                                    type="text"
                                    placeholder="Add a rule, e.g. Reply briefly"
                                    maxLength={500}
                                    value={newBehaviorRuleInputText}
                                    onChange={(e) => setNewBehaviorRuleInputText(e.target.value)}
                                    className="flex-1 px-3 py-2 bg-transparent text-xs font-sans outline-none text-zinc-100 placeholder:text-zinc-500 min-w-0"
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleManualAddBehaviorRule();
                                      }
                                    }}
                                  />
                                  <span className="text-[10px] font-mono text-zinc-500 shrink-0 px-1 select-none">
                                    {newBehaviorRuleInputText.length}/500
                                  </span>
                                  <button
                                    type="button"
                                    disabled={newBehaviorRuleInputText.trim().length < 3 || newBehaviorRuleInputText.trim().length > 500}
                                    onClick={handleManualAddBehaviorRule}
                                    className="px-4 py-2 text-[10px] font-black font-mono tracking-widest uppercase rounded-lg transition-all shrink-0 cursor-pointer bg-zinc-800 border border-zinc-700 text-zinc-200 hover:bg-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-zinc-800"
                                  >
                                    Add
                                  </button>
                                </div>
                              </div>

                              {/* Amber notice if rules > 20 */}
                              {jarvisBehaviorRules.length > 20 && (
                                <div className="mb-3 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400/90 text-[11px] leading-relaxed select-none">
                                  Only your 20 newest rules are used in chats. Delete older ones to keep them active.
                                </div>
                              )}

                              {/* Rule list */}
                              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-none">
                                {jarvisBehaviorRules.length === 0 ? (
                                  <div className="p-8 text-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 select-none mt-2">
                                    <ShieldCheck size={28} className="text-zinc-500 mx-auto mb-3" />
                                    <p className="text-[11px] font-mono text-zinc-400 uppercase tracking-wide">
                                      No saved behavior rules
                                    </p>
                                  </div>
                                ) : (
                                  jarvisBehaviorRules.map((ruleItem, idx) => (
                                    <div
                                      key={ruleItem.id}
                                      className="p-3.5 rounded-xl border border-zinc-800 bg-[#18191c] transition-all text-left flex justify-between items-start gap-3 hover:border-zinc-700"
                                    >
                                      <div className="flex-1 min-w-0">
                                        <span className="text-xs leading-relaxed font-sans text-zinc-200 block mb-2 break-words">
                                          {ruleItem.rule}
                                        </span>
                                        <div className="flex flex-wrap items-center gap-1.5 text-[9px] font-mono">
                                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-800/60 border border-zinc-700/50 text-zinc-400">
                                            <Calendar size={9.5} className="text-zinc-400 shrink-0" />
                                            <span>{ruleItem.timestamp || "Active"}</span>
                                          </span>
                                          {idx >= 20 && (
                                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-400 uppercase tracking-wider text-[9px]">
                                              Not used
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setJarvisBehaviorRules((prev) => prev.filter((r) => r.id !== ruleItem.id));
                                        }}
                                        className="shrink-0 min-w-[36px] min-h-[36px] flex items-center justify-center p-1.5 rounded-lg border border-rose-500/30 text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 transition-all cursor-pointer"
                                        title="Delete rule"
                                        aria-label="Delete rule"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  ))
                                )}
                              </div>

                              {/* Bottom Delete All Button */}
                              {jarvisBehaviorRules.length > 0 && (
                                <div className="pt-4 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (window.confirm("Delete all saved behavior rules? This cannot be undone.")) {
                                        setJarvisBehaviorRules([]);
                                      }
                                    }}
                                    className="w-full py-3.5 font-bold font-mono text-[11px] tracking-widest uppercase rounded-full transition-all cursor-pointer flex items-center justify-center gap-2 border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                                  >
                                    <Trash2 size={14} />
                                    Delete all rules
                                  </button>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}

                        {/* SUB-PAGE: OPERATOR ADMIN CONSOLE (Exclusive to Master Operator) */}
                        {menuSubpage === "admin-console" && isMasterAdmin && (
                          <motion.div
                            key="admin-console"
                            className="flex-1 flex flex-col overflow-hidden transform-gpu h-full"
                            variants={pageVariants}
                            custom={pageDirection}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <AdminConsoleView
                              onBack={() => navigateMenu("index")}
                              showToast={showToast}
                            />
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
                      
                      className="absolute inset-0 flex flex-col gap-1.5 sm:gap-2.5 p-2 sm:p-4 pb-2 sm:pb-4 max-w-4xl mx-auto w-full overflow-hidden select-none touch-none border border-zinc-800 bg-[#121316] text-zinc-100 transition-colors duration-500 transform-gpu"
                    >
                      <div className="flex justify-end items-center pb-1 sm:pb-2 shrink-0 relative z-10 pr-2 gap-2">
                        {/* Live Model Indicator Badge */}
                        <div
                          id="live-mode-model-indicator"
                          className={`px-2.5 py-1.5 rounded-xl border text-[10px] sm:text-[11px] font-mono font-medium tracking-wider flex items-center gap-1.5 shadow-sm backdrop-blur-md select-none transition-all ${
                            isLiveFallbackActive
                              ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                              : "bg-zinc-800 border-zinc-700 text-zinc-300"
                          }`}
                          title={isLiveFallbackActive ? "Live Model: Gemini 3.1 Live Preview (Fallback Active)" : "Live Model: Gemini 3.8 Live (Primary)"}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isLiveFallbackActive ? "bg-amber-400 animate-ping" : "bg-emerald-400"}`} />
                          <span className="font-semibold text-[10px] sm:text-[11px]">
                            {isLiveFallbackActive ? "3.1 LIVE" : "3.8 LIVE"}
                          </span>
                        </div>
                        {/* Top-Right Real-time Web Search Sources Badge (Active ONLY when real search was executed) */}
                        {liveSearchSources && liveSearchSources.length > 0 && (
                          <button
                            id="live-mode-sources-indicator-btn"
                            type="button"
                            onClick={() => {
                              handleOpenSourcesDrawer(
                                liveSearchSources,
                                undefined,
                                new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                              );
                            }}
                            className="px-2.5 py-1.5 rounded-xl border text-[10px] sm:text-[11px] font-mono font-medium tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-sm backdrop-blur-md select-none bg-zinc-800 border-zinc-700 text-zinc-300 hover:text-white"
                            title="View web search sources"
                          >
                            <Globe className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="font-sans font-bold text-[11px]">{liveSearchSources.length} SOURCES</span>
                          </button>
                        )}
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
                          className={`px-3 py-1.5 rounded-xl border text-[10px] sm:text-[11px] font-mono font-medium tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-sm backdrop-blur-md select-none ${
                            showLiveCaption
                              ? "bg-zinc-800 border-zinc-600 text-zinc-100"
                              : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                          }`}
                          title={showLiveCaption ? "Turn Captions Off" : "Turn Captions On"}
                        >
                          <span className="font-sans font-bold text-[11px]">CC</span>
                          <span className="text-[8px] uppercase tracking-widest font-semibold">
                            {showLiveCaption ? "ON" : "OFF"}
                          </span>
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            showLiveCaption ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"
                          }`} />
                        </button>
                      </div>

                      {/* Animated Center Stage: Either Robotic Face OR Live Camera/Screen Video */}
                      <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 sm:gap-2.5 w-full relative z-10 my-0.5">
                        {isCameraActive || isScreenSharing ? (
                          /* Camera / Screen Share Video Feed taking center stage */
                          <div className="relative w-full h-full min-h-0 flex-1 rounded-xl sm:rounded-2xl overflow-hidden border border-zinc-700/80 bg-black flex items-center justify-center">
                            <video
                              ref={videoRef}
                              autoPlay
                              playsInline
                              muted
                              className={`w-full h-full object-cover transition-transform duration-500 ${isCameraActive && cameraFacingMode === "user" ? "scale-x-[-1]" : ""}`}
                            />

                            {/* Minimal HUD Viewport Framing Reticles */}
                            <div className="absolute inset-3 pointer-events-none z-10">
                              <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-zinc-400/70" />
                              <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-zinc-400/70" />
                              <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-zinc-400/70" />
                              <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-zinc-400/70" />
                            </div>
                            
                            <div className="absolute bottom-2 left-2 right-2 flex justify-between items-center z-10 gap-2">
                              <span className="text-[7.5px] sm:text-[8.5px] font-mono bg-zinc-900/90 text-zinc-300 border border-zinc-700 px-2.5 py-0.5 rounded-full uppercase tracking-widest font-medium flex items-center gap-1.5 backdrop-blur-md shadow-sm">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                                {isScreenSharing ? "DISPLAY SHARE ACTIVE" : `LIVE VISION • ${cameraFacingMode === "user" ? "FRONT" : "REAR"}`}
                              </span>
                              
                              <div className="flex items-center gap-1.5">
                                {isCameraActive && (
                                  <button
                                    type="button"
                                    onClick={switchCameraFacingMode}
                                    className="px-2.5 py-1 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white font-medium font-mono text-[8.5px] sm:text-[9px] uppercase tracking-wider rounded-md transition-all cursor-pointer flex items-center gap-1.5 backdrop-blur-md active:scale-95"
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
                              className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-[8.5px] sm:text-[9.5px] font-mono tracking-widest uppercase shadow-sm transition-all shrink-0 ${
                                faceEmotion === "happy" || faceEmotion === "laughing"
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                  : faceEmotion === "surprised"
                                  ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
                                  : faceEmotion === "angry"
                                  ? "border-red-500/30 bg-red-500/10 text-red-400"
                                  : faceEmotion === "love"
                                  ? "border-pink-500/30 bg-pink-500/10 text-pink-400"
                                  : "border-zinc-700 bg-zinc-800/80 text-zinc-300"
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
                                  : "text-zinc-400"
                              }`} />
                              <span className="font-medium leading-none">
                                {faceStatus === "off"
                                  ? "SWITCHING TO 3.1 LIVE..."
                                  : faceStatus === "thinking" 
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
                        {/* PURE REAL-TIME LIVE CAPTION BOX */}
                        <AnimatePresence>
                          {showLiveCaption && (
                            <motion.div
                              initial={{ opacity: 0, height: 0, y: 10, scale: 0.98 }}
                              animate={{ opacity: 1, height: "auto", y: 0, scale: 1 }}
                              exit={{ opacity: 0, height: 0, y: 10, scale: 0.98 }}
                              transition={{ duration: 0.22, ease: "easeOut" }}
                              ref={(el: HTMLDivElement | null) => { if (el) { el.scrollTop = el.scrollHeight; } }}
                              className="w-full rounded-2xl p-3 sm:p-3.5 flex flex-col justify-start shrink-0 min-h-[64px] max-h-[140px] relative overflow-y-auto scrollbar-hide border border-zinc-700/80 bg-zinc-900/90 backdrop-blur-xl shadow-md"
                            >
                              {/* Subtle Ambient Accent */}
                              <div className="absolute top-0 left-0 right-0 h-[1px] pointer-events-none bg-gradient-to-r from-transparent via-zinc-600/30 to-transparent" />

                              {/* Real-Time Live Captions Body */}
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
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                        <span className="text-[8px] sm:text-[8.5px] font-mono tracking-widest text-emerald-400 font-bold uppercase">
                                          YOU
                                        </span>
                                      </div>
                                      <p className="text-[11.5px] sm:text-[12.5px] font-sans font-medium leading-snug text-zinc-200">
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
                                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                                        <span className="text-[8px] sm:text-[8.5px] font-mono tracking-widest text-zinc-400 font-bold uppercase">
                                          JARVIS
                                        </span>
                                      </div>
                                      <p className="text-[11.5px] sm:text-[12.5px] font-sans font-medium leading-snug text-zinc-100">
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
                                      <p className="text-[10.5px] sm:text-[11.5px] font-sans tracking-wide text-zinc-400 font-normal">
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
                          <div className="flex flex-col items-center gap-1 text-[8.5px] sm:text-[9px] font-mono text-zinc-400 shrink-0">
                            <button
                              onClick={toggleScreenSharing}
                              className={`w-9 h-9 sm:w-10 sm:h-10 border rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                isScreenSharing ? "bg-zinc-700 border-zinc-500 text-white" : "bg-zinc-800/80 border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-700"
                              }`}
                            >
                              <Monitor size={14} />
                            </button>
                            <span className="font-medium tracking-wider uppercase text-[7.5px] sm:text-[8px]">SHARE</span>
                          </div>

                          {/* Camera Control */}
                          <div className="flex flex-col items-center gap-1 text-[8.5px] sm:text-[9px] font-mono text-zinc-400 shrink-0">
                            <button
                              onClick={toggleVisionActive}
                              className={`w-9 h-9 sm:w-10 sm:h-10 border rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                isCameraActive ? "bg-zinc-700 border-zinc-500 text-white" : "bg-zinc-800/80 border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-700"
                              }`}
                            >
                              <Camera size={14} />
                            </button>
                            <span className="font-medium tracking-wider uppercase text-[7.5px] sm:text-[8px]">CAMERA</span>
                          </div>

                          {/* Mute Control */}
                          <div className="flex flex-col items-center gap-1 text-[8.5px] sm:text-[9px] font-mono text-zinc-400 shrink-0">
                            <button
                              onClick={() => {
                                const newMuted = !isMuted;
                                setIsMuted(newMuted);
                                if (liveMicStreamRef.current) {
                                  liveMicStreamRef.current.getAudioTracks().forEach(t => t.enabled = !newMuted);
                                }
                              }}
                              className={`w-11 h-11 sm:w-12 sm:h-12 border rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                isMuted ? "bg-red-600 border-red-500 text-white" : "bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700"
                              }`}
                            >
                              {isMuted ? <MicOff size={16} /> : <Mic size={16} />}
                            </button>
                            <span className="font-medium tracking-wider uppercase text-[7.5px] sm:text-[8px]">{isMuted ? "MUTED" : "MIC"}</span>
                          </div>

                          {/* End Session Control */}
                          <div className="flex flex-col items-center gap-1 text-[8.5px] sm:text-[9px] font-mono text-zinc-400 shrink-0">
                            <button
                              onClick={() => {
                                stopLiveVoiceSession();
                                setCurrentScreen("homepage");
                              }}
                              className="w-9 h-9 sm:w-10 sm:h-10 border rounded-full flex items-center justify-center transition-all cursor-pointer bg-red-600/20 hover:bg-red-600/30 border-red-500/40 text-red-300"
                            >
                              <PhoneOff size={14} />
                            </button>
                            <span className="font-medium tracking-wider uppercase text-[7.5px] sm:text-[8px]">END</span>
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
              className="absolute bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/80 rounded-xl shadow-2xl py-1 w-44 overflow-hidden z-[10000]"
              style={{
                top: Math.min(actionMenuCoords.y, window.innerHeight - 150),
                left: Math.min(actionMenuCoords.x, window.innerWidth - 180),
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 flex items-center gap-2.5 transition-colors cursor-pointer font-sans"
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
                <Edit3 size={14} className="text-zinc-400" />
                <span>Edit Message</span>
              </button>
              <button
                className="w-full text-left px-3.5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 flex items-center gap-2.5 transition-colors cursor-pointer font-sans"
                onClick={() => {
                  copyMessageText(activeActionMenuMessage.id, activeActionMenuMessage.text);
                  setActiveActionMenuMessage(null);
                }}
              >
                <Copy size={14} className="text-zinc-400" />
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
        onOpenScheduledTasks={() => {
          setIsHistoryDrawerOpen(false);
          setCurrentScreen("menu");
          navigateMenu("scheduled-tasks", "homepage");
        }}
        onOpenConnectors={() => {
          setIsHistoryDrawerOpen(false);
          setCurrentScreen("menu");
          navigateMenu("connectivity", "homepage");
        }}
        scheduledTasksCount={scheduledTasks.filter(t => t.status !== "completed").length}
      />

      {/* CHATGPT-STYLE SOURCES BOTTOM DRAWER */}
      <SourcesDrawer
        isOpen={sourcesDrawerData.isOpen}
        onClose={handleCloseSourcesDrawer}
        sources={sourcesDrawerData.sources}
        searchQueries={sourcesDrawerData.searchQueries}
        messageTimestamp={sourcesDrawerData.timestamp}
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
            <div className="liquid-glass border border-white/15 shadow-2xl rounded-2xl p-3.5 sm:p-4 flex items-start gap-3 text-white backdrop-blur-md">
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
