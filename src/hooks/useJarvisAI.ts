import { useState, useRef, useEffect, MutableRefObject, RefObject, Dispatch, SetStateAction } from 'react';
import { Message, ScheduledTask } from '../types';
import { deleteChatMessageFromCloud } from '../services/cloudSync';
import { formatCurrentMemoryTimestamp } from '../utils/memoryHelpers';
import { getDriveToken, getGmailToken, getCalendarToken } from '../firebase';
import { ThinkingModeKey, ThinkingLevelChoice, DEFAULT_THINKING_LEVELS, getModeThinkingKey } from '../config/models';

export interface UseJarvisAIProps {
  thinkingByMode?: Record<ThinkingModeKey, ThinkingLevelChoice>;
  nicknameMemory: string;
  occupationMemory: string;
  moreAboutUser: string;
  jarvisToneRef: MutableRefObject<string>;
  editRequestId: string | null;
  executeLocalCommand: (text: string, isFromVoice?: boolean) => boolean;
  clearAttachment: () => void;
  activeChatTag: string | null;
  setActiveChatTag: Dispatch<SetStateAction<string | null>>;
  setJarvisMemories: Dispatch<SetStateAction<any[]>>;
  scheduledTasks?: ScheduledTask[];
  setScheduledTasks?: Dispatch<SetStateAction<ScheduledTask[]>>;
  onScheduledTaskCreated?: (task: ScheduledTask) => void;
  onScheduledTaskUpdated?: (taskId: string, changes: Partial<ScheduledTask>) => void;
  onScheduledTaskDeleted?: (taskId: string) => void;
  onScheduledTasksCleared?: () => void;
  onMemoryCreated?: (memoryText: string) => void;

  messages: Message[];
  setMessages: Dispatch<SetStateAction<Message[]>>;
  inputText: string;
  setInputText: Dispatch<SetStateAction<string>>;
  attachmentItems: any[];
  setAttachmentItems: Dispatch<SetStateAction<any[]>>;
  attachedFile: string | null;
  setAttachedFile: Dispatch<SetStateAction<string | null>>;
  attachedFileType: string | null;
  setAttachedFileType: Dispatch<SetStateAction<string | null>>;
  isEditingMessageId: string | null;
  setIsEditingMessageId: Dispatch<SetStateAction<string | null>>;
  activeSessionId: string | null;
  setActiveSessionId: (val: any) => void;
  workingSessionIds: Record<string, boolean>;
  setWorkingSessionIds: Dispatch<SetStateAction<Record<string, boolean>>>;
  isSendingRef: MutableRefObject<boolean>;
  setIsSending: Dispatch<SetStateAction<boolean>>;
  textareaRef: RefObject<HTMLTextAreaElement>;
  activeChatMode: string;
  setActiveChatMode: Dispatch<SetStateAction<string>>;
  jarvisTone: string;
  textLanguage: string;
  isReferenceMemories: boolean;
  jarvisMemories: any[];
  userLocation: any;
  auth: any;
  gmail: string;
  username: string;
  usernameRef: RefObject<string>;
  jarvisVolumePreset: string;
  voiceEngine: string;
  baseStyleTone: string;
  isFastAnswers: boolean;
  customInstructions: string;
  isReferenceHistory: boolean;
  setApiQuotaExceeded: Dispatch<SetStateAction<boolean>>;
  updateAndSyncChatHistory: (updater: (prev: any[]) => any[]) => void;
  setFaceEmotion: Dispatch<SetStateAction<string>>;
  setFaceStatus: Dispatch<SetStateAction<"idle" | "listening" | "thinking" | "speaking" | "sleeping" | "processing" | "off">>;
  fetchWithApiKeyPool: (url: string, bodyData: any, signal?: AbortSignal) => Promise<Response>;
  detectEmotionFromText: (text: string) => string;
  processAndStripBehaviorUpdates: (text: string) => string;
  getJarvisSystemPrompt: (base: string, isPdf: boolean) => string;
  getLanguageMandatePrompt: (lang: string, isSpeech: boolean) => string;
  lastExtractedMemoryRef: MutableRefObject<string | null>;
  showToast: (msg: string) => void;
  setActiveMsgMenuId: Dispatch<SetStateAction<string | null>>;
  setMsgMenuPos: Dispatch<SetStateAction<any>>;
  webSearchEnabled?: boolean;
  setWebSearchEnabled: Dispatch<SetStateAction<boolean>>;
  chatHistoryItems: any[];
  setChatHistoryItems?: Dispatch<SetStateAction<any[]>>;
  isPlaceholderTitle: (text: string) => boolean;
  activeSessionIdRef: MutableRefObject<string | null>;
  expertThinkingLevel?: "low" | "medium" | "high";
  workspaceToken?: string | null;
  jarvisBehaviorRules?: { id: string; rule: string; timestamp: string }[];
  setJarvisBehaviorRules?: Dispatch<SetStateAction<{ id: string; rule: string; timestamp: string }[]>>;
}

export function useJarvisAI(props: UseJarvisAIProps) {
  const {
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
    setActiveMsgMenuId, setMsgMenuPos, webSearchEnabled = true, setWebSearchEnabled, chatHistoryItems, setChatHistoryItems, isPlaceholderTitle,
    activeSessionIdRef,
    nicknameMemory, occupationMemory, moreAboutUser, jarvisToneRef, editRequestId, executeLocalCommand, clearAttachment, activeChatTag, setActiveChatTag, setJarvisMemories,
    expertThinkingLevel = "medium",
    thinkingByMode,
    scheduledTasks, setScheduledTasks, onScheduledTaskCreated, onScheduledTaskUpdated, onScheduledTaskDeleted, onScheduledTasksCleared, onMemoryCreated,
    workspaceToken,
    jarvisBehaviorRules,
    setJarvisBehaviorRules,
  } = props;

  const getThinkingLevelForMode = (mode?: string): "low" | "medium" | "high" => {
    const key = getModeThinkingKey(mode);
    if (thinkingByMode && thinkingByMode[key]) {
      return thinkingByMode[key];
    }
    return DEFAULT_THINKING_LEVELS[key];
  };

  const getTokens = (queryText?: string) => {
    const uid = auth?.currentUser?.uid;
    const allDriveToken = workspaceToken || getDriveToken(uid) || null;
    const allGmailToken = getGmailToken(uid) || null;
    const allCalendarToken = getCalendarToken(uid) || null;

    if (!queryText) {
      return { driveToken: allDriveToken, gmailToken: allGmailToken, calendarToken: allCalendarToken };
    }

    // Least-privilege: attach tokens ONLY when the specific prompt targets that service
    const isDriveReq = /(drive|google\s*drive|গুগল\s*ড্রাইভ|ড্রাইভ|ফাইল|ফাইলস|ডকুমেন্ট|document|my files|drive files|archive|ভল্ট|vault)/i.test(queryText);
    const isGmailReq = /(gmail|email|ইমেইল|মেইল|ইনবক্স|inbox|send email|mail|পাঠাও|ইমেল)/i.test(queryText);
    const isCalendarReq = /(calendar|ক্যালেন্ডার|শিডিউল|schedule|agenda|মিটিং|meeting|ইভেন্ট|event|appointment)/i.test(queryText);

    return {
      driveToken: isDriveReq ? allDriveToken : null,
      gmailToken: isGmailReq ? allGmailToken : null,
      calendarToken: isCalendarReq ? allCalendarToken : null,
    };
  };

  const titlingSessionIdsRef = useRef<Set<string>>(new Set());
  const activeRequestIdRef = useRef<string | null>(null);
  const activeControllerRef = useRef<AbortController | null>(null);
  const lastSentTextRef = useRef<string>("");
  const completedRequestIdsRef = useRef<Set<string>>(new Set());
  const revealTimerRef = useRef<NodeJS.Timeout | null>(null);
  const revealFinalizerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (revealTimerRef.current) {
        clearInterval(revealTimerRef.current);
        revealTimerRef.current = null;
      }
      if (revealFinalizerRef.current) {
        revealFinalizerRef.current();
        revealFinalizerRef.current = null;
      }
    };
  }, []);

const generateAiTitleForSession = async (sessionId: string, userMsgText: string, assistantReplyText?: string) => {
    if (!sessionId || titlingSessionIdsRef.current.has(sessionId)) return;
    titlingSessionIdsRef.current.add(sessionId);

    try {
      const response = await fetchWithApiKeyPool("/api/generate-chat-title", {
        userMessage: userMsgText,
        assistantReply: assistantReplyText || "",
      });
      const data = await response.json();
      if (data && data.title && data.title.trim()) {
        const newTitle = data.title.trim();
        updateAndSyncChatHistory(prev => prev.map(item => item.id === sessionId ? { ...item, text: newTitle } : item));
      } else {
        titlingSessionIdsRef.current.delete(sessionId);
      }
    } catch (err) {
      console.warn("AI title generation error:", err);
      titlingSessionIdsRef.current.delete(sessionId);
    }
  }

const handleRetryMessage = async (
    msg: Message,
    options?: {
      forceWebSearch?: boolean;
      useThinking?: boolean;
      forceFlashImage?: boolean;
      targetMode?: string;
    }
  ) => {
    const idx = messages.findIndex(m => m.id === msg.id);
    if (idx === -1) return;

    const isJarvisMsg = msg.sender === "jarvis";

    let targetUserMsg: Message | null = null;
    let baseHistory: Message[] = [];
    let historyForApi: Message[] = [];

    if (isJarvisMsg) {
      for (let i = idx - 1; i >= 0; i--) {
        if (messages[i].sender === "user") {
          targetUserMsg = messages[i];
          break;
        }
      }
      baseHistory = messages.slice(0, idx);
      const targetUserIdx = targetUserMsg ? messages.findIndex(m => m.id === targetUserMsg!.id) : idx - 1;
      historyForApi = targetUserIdx >= 0 ? messages.slice(0, targetUserIdx) : messages.slice(0, idx - 1);
    } else {
      targetUserMsg = msg;
      baseHistory = messages.slice(0, idx + 1);
      historyForApi = messages.slice(0, idx);
    }

    const promptText = targetUserMsg?.text || msg.text;
    const tempAttachment = targetUserMsg?.attachment || msg.attachment;
    const tempType = targetUserMsg?.attachmentType || msg.attachmentType;

    setInputText("");
    setFaceStatus("thinking");

    if (revealTimerRef.current) {
      clearInterval(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (revealFinalizerRef.current) {
      revealFinalizerRef.current();
      revealFinalizerRef.current = null;
    }

    let targetSessionId = activeSessionId;
    if (!targetSessionId) {
      targetSessionId = `s-${Date.now()}`;
      setActiveSessionId(targetSessionId);
      updateAndSyncChatHistory(prev => {
        const filtered = prev.filter(item => item.id !== targetSessionId);
        return [{ id: targetSessionId!, text: "New Dialogue", messages: messages }, ...filtered];
      });
    }
    setWorkingSessionIds((prev) => ({ ...prev, [targetSessionId!]: true }));

    const memoriesPromptSection = isReferenceMemories && jarvisMemories.length > 0
      ? `\n\n[PERSISTENT CORE MEMORIES (These are details user told you to "memorize" or "remember". Use them to recognize the user, recall details they told you to remember, and reply with relevant context to show that you remember!):]\n${jarvisMemories.map(m => `- ${m.text}`).join("\n")}`
      : "";

    const scheduledTasksPromptSection = (scheduledTasks && scheduledTasks.length > 0)
      ? `\n\n[ACTIVE SCHEDULED TASKS & EPHEMERAL UPCOMING EVENTS]:\n${scheduledTasks
          .filter((t: any) => t.status !== "expired")
          .map((t: any) => `- "${t.title}" (Scheduled for: ${t.targetTime || 'Upcoming'}, Status: ${t.status || 'pending'})`)
          .join("\n")}\nIf the user asks about their schedule, what study plans or upcoming events they have, refer directly to this list!`
      : "";

    // Create a deterministic placeholder ID so we only update this specific message in place
    const requestId = "jarvis-reply-" + Date.now().toString() + "-" + Math.random().toString(36).substring(2, 9);
    const placeholderMsg: Message = {
      id: requestId,
      sender: "jarvis",
      text: "",
      generationStatus: "generating",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    activeRequestIdRef.current = requestId;

    // Inject baseHistory (with old Jarvis message removed) + placeholderMsg into UI immediately
    setMessages([...baseHistory, placeholderMsg]);

    // If retrying an existing message, explicitly remove the old message from Firestore
    if (isJarvisMsg && msg?.id && targetSessionId) {
      const activeEmail = (gmail || "").trim() || username;
      if (activeEmail) {
        deleteChatMessageFromCloud(activeEmail, targetSessionId, msg.id).catch(e => 
          console.warn("Failed to delete stale retried message from cloud:", e)
        );
      }
    }

    // Also update background session history list
    updateAndSyncChatHistory((prev) => {
      const currentItem = prev.find((item) => item.id === targetSessionId);
      if (currentItem) {
        const nextMessages = [...baseHistory, placeholderMsg];
        const updatedItem = {
          ...currentItem,
          messages: nextMessages,
        };
        const filtered = prev.filter((item) => item.id !== targetSessionId);
        return [updatedItem, ...filtered];
      }
      return prev;
    });

    try {
      const isWebSearchActive = options?.forceWebSearch !== undefined ? options.forceWebSearch : Boolean(webSearchEnabled);
      const effectiveMode = options?.targetMode || activeChatMode;
      const response = await fetchWithApiKeyPool("/api/jarvis-core", {
        text: promptText,
        mode: effectiveMode,
        isWebSearch: isWebSearchActive,
        webSearchEnabled: isWebSearchActive,
        thinkingLevel: getThinkingLevelForMode(effectiveMode),
        useThinking: Boolean(options?.useThinking),
        forceFlashImage: Boolean(options?.forceFlashImage),
        attachment: tempAttachment,
        attachmentType: tempType,
        chatHistory: historyForApi,
        location: userLocation,
        scheduledTasks: (scheduledTasks || []).filter(t => t.status === "pending" && t.expiresAt > Date.now()).slice(0, 50).map(t => ({ id: t.id, title: t.title, targetTime: t.targetTime, status: t.status })),
        baseStyleTone: baseStyleTone,
        customInstructions: customInstructions,
        nicknameMemory: nicknameMemory,
        occupationMemory: occupationMemory,
        moreAboutUser: moreAboutUser,
        jarvisTone: jarvisToneRef.current || jarvisTone,
        uid: auth?.currentUser?.uid,
        userEmail: auth?.currentUser?.email || (typeof gmail === "string" && gmail ? gmail : "guest@jarvis.user"),
        activeProfileName: usernameRef.current || username || "User",
        systemPrompt: getJarvisSystemPrompt(`You are JARVIS, an advanced, extremely polished glassmorphic AI Assistant custom built. You are NOT made by Google. If the user explicitly asks who created you, say you were created by Mohit Khan. You possess persistent contextual memory and emotionally intelligent conversation behavior. Currently in mode: ${effectiveMode}.  Assistant style: ${jarvisTone}. Give smart, beautifully structured interactive answers. 
        
        [PREMIUM PDF NOTE & GUIDE COMPILING MANDATE:]
        - CRITICAL RULE FOR PDF CREATION: Jarvis will create, compile, or trigger a PDF note, PDF guide, or PDF document ONLY when the user explicitly tells you to create a PDF (using words like 'create a PDF', 'write a PDF', 'generate PDF', 'পিডিএফ', 'pdf note', 'pdf book', or specifically asks for a PDF file output). Otherwise, if the user asks you for normal notes, guides, essays, explanations, formulas, or general content without explicitly asking for a PDF, DO NOT generate a PDF, do not use WeasyPrint, and do not append the [GENERATE_PDF: ...] trigger.
        - CRITICAL RULE FOR WRITING CODE: If the user explicitly asks you to write code, program, or script (such as a calculator code, a function, De Morgan's laws explanation + Python code, HTML/CSS layouts, or any programming task), you MUST write and present the code directly in the chat message response using standard Markdown code-blocks so that the user can copy it directly from the chat. DO NOT generate or trigger a PDF for programming code or script requests under any circumstances. Keep the code strictly inside the chat box.
        - Under the Python WeasyPrint script (when the user has explicitly requested a PDF), always append the corresponding download trigger block: [GENERATE_PDF: JSON_DATA] where JSON_DATA is a single-line valid JSON. Specifying layout customization attributes is highly encouraged: "themeColor" (custom hex based on mood/topic), "secondaryColor" (contrast accent hex), "tableStyle" ('striped' | 'classic' | 'modern' | 'borderless' | 'grid'), and "headerStyle" ('banner' | 'minimal' | 'split' | 'neon'). Always design the PDF from scratch in your own way based on its unique topic and mood!
        - CRITICAL RULE FOR PDF HIGHLIGHTING/MARKING: If the user uploads a PDF and asks you to "highlight", "mark", "দাগিয়ে দাও", or point out specific parts/questions, you MUST append the following trigger block at the absolute end of your response to physically highlight the PDF: [ANNOTATE_PDF: [{"text": "exact words from pdf", "color": "yellow"}, {"text": "another exact text", "color": "red"}]]. The JSON array must contain EXACT short phrases (at least 3-4 words) from the PDF text to match and highlight.
        
        MEMORY COGNITIVE GUIDELINES:
        - Understand implicit emotions and conversational intent naturally.
        - Maintain long-term conversational continuity and memory across messages naturally. 
        - Do NOT mention stored memories in every single reply. Only use memories when they are contextually relevant, emotionally meaningful, or directly useful to the ongoing conversation.
        - Memories should feel natural and subtle, not forced or repetitive.
        - Avoid repeatedly reminding the user about the same person, event, preference, or emotional detail unless the conversation genuinely connects to it.
        - Treat the conversation as a flow, not as individual isolated messages.
        - If a memory is unrelated to the current topic, ignore it silently.
        - Maintain emotional awareness, adaptiveness, and a warm human-like tone.
        
        ${getLanguageMandatePrompt(textLanguage, false)}${memoriesPromptSection}${scheduledTasksPromptSection}`, false)
      });

      // Guard: check if this requestId has already been processed
      if (completedRequestIdsRef.current.has(requestId)) {
        console.log("[Jarvis Guard] Retry request already completed:", requestId);
        return;
      }
      completedRequestIdsRef.current.add(requestId);

      const data = await response.json();
      if (data.status === "success") {
        if (data.scheduledTaskActions && Array.isArray(data.scheduledTaskActions)) {
          for (const action of data.scheduledTaskActions) {
            if (action.type === "create" && action.task) {
              onScheduledTaskCreated?.(action.task);
              showToast(`Scheduled: ${action.task.title}`);
            } else if (action.type === "update" && action.taskId && action.changes) {
              onScheduledTaskUpdated?.(action.taskId, action.changes);
            } else if (action.type === "delete" && action.taskId) {
              onScheduledTaskDeleted?.(action.taskId);
            } else if (action.type === "clear") {
              onScheduledTasksCleared?.();
            }
          }
        }
        if (data.memoryCreated && data.memoryCreated.text) {
          const memText = String(data.memoryCreated.text).trim();
          const existed = jarvisMemories.some(m => m.text.toLowerCase() === memText.toLowerCase());
          if (!existed) {
            const newMemory = {
              id: data.memoryCreated.id || `mem-${Date.now()}`,
              text: memText,
              createdAt: data.memoryCreated.createdAt || Date.now(),
              timestamp: formatCurrentMemoryTimestamp(new Date(data.memoryCreated.createdAt || Date.now()))
            };
            setJarvisMemories(prev => [newMemory, ...prev]);
          }
        }
        if (data.behaviorUpdated && data.behaviorUpdated.rule && setJarvisBehaviorRules) {
          const ruleText = String(data.behaviorUpdated.rule).trim();
          if (ruleText) {
            setJarvisBehaviorRules(prev => {
              const existed = prev.some(r => r.rule.toLowerCase() === ruleText.toLowerCase());
              if (existed) return prev;
              const newRule = {
                id: data.behaviorUpdated.id || `rule-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                rule: ruleText,
                timestamp: data.behaviorUpdated.timestamp || new Date().toLocaleDateString(),
              };
              return [newRule, ...prev];
            });
          }
        }
        const processedReply = processAndStripBehaviorUpdates(data.reply);
        const baseMsg = {
          attachment: data.imageUrl || undefined,
          attachmentType: data.imageUrl ? "image/jpg" : undefined,
          generatedFile: data.generatedFile || undefined,
          modelUsed: data.model,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          savedMemoryText: data.memoryCreated?.text || lastExtractedMemoryRef.current || undefined,
          sources: data.sources || undefined,
          searchQueries: data.searchQueries || undefined,
        };

        const words = processedReply.split(" ");
        let currentTextAccumulator = "";
        let wordIndex = 0;
        const interval = Math.max(10, Math.min(32, Math.round(1500 / Math.max(1, words.length))));

        const updateMessageText = (text: string, isDone = false) => {
          const jarvisMsg: Message = {
            ...baseMsg,
            id: requestId,
            sender: "jarvis",
            text,
            generationStatus: isDone ? undefined : ("generating" as any)
          } as Message;

          setMessages((prev) => prev.map(m => m.id === requestId ? jarvisMsg : m));

          if (isDone) {
            updateAndSyncChatHistory((prev) => {
              const currentItem = prev.find((item) => item.id === targetSessionId);
              if (currentItem) {
                const currentMessages = currentItem.messages || [];
                const nextMessages = currentMessages.map(m => m.id === requestId ? jarvisMsg : m);
                const updatedItem = {
                  ...currentItem,
                  messages: nextMessages,
                };
                const filtered = prev.filter((item) => item.id !== targetSessionId);
                return [updatedItem, ...filtered];
              }
              return prev;
            });
          } else {
            setChatHistoryItems?.((prev) => {
              const currentItem = prev.find((item) => item.id === targetSessionId);
              if (currentItem) {
                const currentMessages = currentItem.messages || [];
                const nextMessages = currentMessages.map(m => m.id === requestId ? jarvisMsg : m);
                const updatedItem = {
                  ...currentItem,
                  messages: nextMessages,
                };
                const filtered = prev.filter((item) => item.id !== targetSessionId);
                return [updatedItem, ...filtered];
              }
              return prev;
            });
          }
        };

        if (revealTimerRef.current) {
          clearInterval(revealTimerRef.current);
          revealTimerRef.current = null;
        }
        if (revealFinalizerRef.current) {
          revealFinalizerRef.current();
          revealFinalizerRef.current = null;
        }

        const finalizeThisReveal = () => {
          updateMessageText(processedReply, true);

          const currSess = chatHistoryItems.find((item) => item.id === targetSessionId);
          if (!currSess || isPlaceholderTitle(currSess.text)) {
            generateAiTitleForSession(targetSessionId!, promptText, processedReply);
          }

          const detected = detectEmotionFromText(processedReply);
          setFaceEmotion(detected);
          setFaceStatus("idle");
        };
        revealFinalizerRef.current = finalizeThisReveal;

        const timer = setInterval(() => {
          if (wordIndex < words.length) {
            currentTextAccumulator += (wordIndex === 0 ? "" : " ") + words[wordIndex];
            updateMessageText(currentTextAccumulator, false);
            wordIndex++;
          } else {
            clearInterval(timer);
            if (revealTimerRef.current === timer) {
              revealTimerRef.current = null;
              revealFinalizerRef.current = null;
            }
            finalizeThisReveal();
          }
        }, interval);
        revealTimerRef.current = timer;
      } else {
        const isQuota = data.message?.toLowerCase().includes("quota") || data.message?.toLowerCase().includes("429") || data.message?.toLowerCase().includes("exhausted");
        if (isQuota) {
          
          setApiQuotaExceeded(true);
        }
        const errMsg: Message = {
          id: requestId, // Use requestId to replace placeholder
          sender: "jarvis",
          text: data.message?.includes("Free model is busy")
            ? "Free model is busy. Try again later or switch model in Jarvis Heart."
            : isQuota 
            ? "I'm sorry, I've temporarily reached my API quota limits (429 Resource Exhausted) on the server. Please insert your own Gemini API Key in the settings panel to continue unimpeded."
            : `Authenticating cloud layer pipeline failed: ${data.message || "Please check your Gemini Key in JARVIS Settings."}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          generationStatus: undefined,
        };

        updateAndSyncChatHistory((prev) => {
          const currentItem = prev.find((item) => item.id === targetSessionId);
          if (currentItem) {
            const currentMessages = currentItem.messages || [];
            const nextMessages = currentMessages.map(m => m.id === requestId ? errMsg : m);
            const updatedItem = {
              ...currentItem,
              messages: nextMessages,
            };
            const filtered = prev.filter((item) => item.id !== targetSessionId);
            return [updatedItem, ...filtered];
          }
          return prev;
        });

        setActiveSessionId((currentActiveId) => {
          if (currentActiveId === targetSessionId) {
            setMessages((prev) => prev.map(m => m.id === requestId ? errMsg : m));
            setFaceStatus("idle");
          }
          return currentActiveId;
        });
      }
    } catch (err: any) {
      const errMsg: Message = {
        id: requestId, // Use requestId to replace placeholder
        sender: "jarvis",
        text: "I have encountered an unexpected system error. All backup models and API keys were exhausted. Please review your active API key in the settings panel or try again later.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        generationStatus: undefined,
      };

      updateAndSyncChatHistory((prev) => {
        const currentItem = prev.find((item) => item.id === targetSessionId);
        if (currentItem) {
          const currentMessages = currentItem.messages || [];
          const nextMessages = currentMessages.map(m => m.id === requestId ? errMsg : m);
          const updatedItem = {
            ...currentItem,
            messages: nextMessages,
          };
          const filtered = prev.filter((item) => item.id !== targetSessionId);
          return [updatedItem, ...filtered];
        }
        return prev;
      });

      setActiveSessionId((currentActiveId) => {
        if (currentActiveId === targetSessionId) {
          setMessages((prev) => prev.map(m => m.id === requestId ? errMsg : m));
          setFaceStatus("idle");
        }
        return currentActiveId;
      });
    } finally {
      if (activeSessionIdRef.current === targetSessionId) {
        setFaceStatus("idle");
      }
      if (activeRequestIdRef.current === requestId) {
        activeRequestIdRef.current = null;
      }
      setWorkingSessionIds((prev) => {
        const updated = { ...prev };
        delete updated[targetSessionId!];
        return updated;
      });
    }
  }

const handleSendMessage = async (customText?: any, customAttachment?: string, customAttachmentType?: string) => {
    if (messages.some((m: any) => m.generationStatus === "generating")) return;
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    setIsSending(true);
    try {
      await _handleSendMessageInternal(customText, customAttachment, customAttachmentType);
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
  }

const handleShareMessage = async (text: string) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'JARVIS Response',
          text: text
        });
        return;
      } catch (_) {}
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast("Message text copied to clipboard for sharing.");
    } catch (_) {}
  }

const handleBranchNewChat = (msg: Message) => {
    setActiveMsgMenuId(null);
    setMsgMenuPos(null);
    const msgIdx = messages.findIndex(item => item.id === msg.id);
    const branchedMessages = msgIdx >= 0 ? messages.slice(0, msgIdx + 1) : [msg];
    const newSessionId = `session-${Date.now()}`;
    const firstUserMsg = branchedMessages.find(item => item.sender === "user")?.text || msg.text.slice(0, 30);
    const newChatSession = {
      id: newSessionId,
      text: firstUserMsg || "Branched Chat",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      messages: branchedMessages,
    };
    updateAndSyncChatHistory(prev => [newChatSession, ...prev]);
    setActiveSessionId(newSessionId);
    setMessages(branchedMessages);
  }

const handleUseThinking = (msg: Message) => {
    setActiveMsgMenuId(null);
    setMsgMenuPos(null);
    const isImageMsg = Boolean(
      msg.attachment ||
      msg.attachmentType?.includes("image") ||
      msg.modelUsed?.includes("image")
    );
    if (isImageMsg) {
      showToast("Elevating artwork with Gemini 3.1 Flash Image Thinking...");
      handleRetryMessage(msg, { useThinking: true, forceFlashImage: true });
    } else {
      setActiveChatMode("Jarvis Expert");
      showToast("Elevating response with Gemini 3.1 Pro Thinking...");
      handleRetryMessage(msg, { useThinking: true, targetMode: "Jarvis Expert" });
    }
  }

const handleSearchTheWeb = (msg: Message) => {
    setActiveMsgMenuId(null);
    setMsgMenuPos(null);
    setWebSearchEnabled(true);
    showToast("Searching the live web...");
    handleRetryMessage(msg, { forceWebSearch: true });
  }

const _handleSendMessageInternal = async (customText?: any, customAttachment?: string, customAttachmentType?: string) => {
    const textVal = (typeof customText === "string") ? customText : "";
    const currentText = textVal || inputText;
    const currentAttachment = customAttachment || attachedFile;
    const currentAttachmentType = customAttachmentType || attachedFileType;

    if (!currentText.trim() && !currentAttachment) return;

    lastSentTextRef.current = currentText;

    // Instant clear of message box to create an ultra-snappy feedback (just like Gemini)
    setInputText("");
    if (textareaRef.current) {
      textareaRef.current.value = "";
      textareaRef.current.style.height = "20px";
    }

    if (revealTimerRef.current) {
      clearInterval(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (revealFinalizerRef.current) {
      revealFinalizerRef.current();
      revealFinalizerRef.current = null;
    }

    const lastAttachment = attachmentItems.length > 0 ? attachmentItems[attachmentItems.length - 1] : null;

    if (isEditingMessageId) {
      if (isSendingRef.current) return;
      isSendingRef.current = true;
      setIsSending(true);

      // Find the index of the edited message
      const idx = messages.findIndex(m => m.id === isEditingMessageId);
      if (idx !== -1) {
        // Capture stale messages that are being replaced/pruned after this index
        const staleMessagesToPrune = messages.slice(idx + 1);

        const updatedUserMsg: Message = {
          ...messages[idx],
          text: currentText,
          attachment: currentAttachment || undefined,
          attachmentType: currentAttachmentType || undefined,
          driveLink: lastAttachment?.isDriveSync ? (lastAttachment.driveLink || lastAttachment.url) : undefined,
          isDriveSynced: lastAttachment?.isDriveSync || false,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        // Unique deterministic requestId for the replacement Jarvis reply
        const editReplyId = "jarvis-reply-" + Date.now().toString() + "-" + Math.random().toString(36).substring(2, 9);
        const editPlaceholderMsg: Message = {
          id: editReplyId,
          sender: "jarvis",
          text: "",
          generationStatus: "generating",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        activeRequestIdRef.current = editReplyId;

        const prunedHistory = [...messages.slice(0, idx), updatedUserMsg];
        // Inject pruned history + thinking placeholder immediately into UI
        setMessages([...prunedHistory, editPlaceholderMsg]);
        setIsEditingMessageId(null); // Clear editing state
        clearAttachment(); // Clear attachment drawer state

        setFaceStatus("thinking");

        let targetSessionId = activeSessionIdRef.current || activeSessionId;
        if (!targetSessionId) {
          targetSessionId = `s-${Date.now()}`;
          activeSessionIdRef.current = targetSessionId;
          setActiveSessionId(targetSessionId);
          updateAndSyncChatHistory(prev => {
            const filtered = prev.filter(item => item.id !== targetSessionId);
            return [{ id: targetSessionId!, text: "New Dialogue", messages: [...prunedHistory, editPlaceholderMsg] }, ...filtered];
          });
        }
        setWorkingSessionIds((prev) => ({ ...prev, [targetSessionId!]: true }));

        // Prune stale messages from cloud storage if logged in
        const activeEmail = (gmail || "").trim() || username;
        if (activeEmail && targetSessionId && staleMessagesToPrune.length > 0) {
          staleMessagesToPrune.forEach(staleMsg => {
            if (staleMsg.id) {
              deleteChatMessageFromCloud(activeEmail, targetSessionId!, staleMsg.id).catch(err =>
                console.warn("[Jarvis Edit] Failed to prune stale message from cloud:", staleMsg.id, err)
              );
            }
          });
        }

        const tempAttachment = updatedUserMsg.attachment;
        const tempType = updatedUserMsg.attachmentType;

        // Also inject into background history
        updateAndSyncChatHistory((prev) => {
          const currentItem = prev.find((item) => item.id === targetSessionId);
          if (currentItem) {
            const nextMessages = [...prunedHistory, editPlaceholderMsg];
            const updatedItem = {
              ...currentItem,
              messages: nextMessages,
            };
            const filtered = prev.filter((item) => item.id !== targetSessionId);
            return [updatedItem, ...filtered];
          }
          return prev;
        });

        const memoriesPromptSection = isReferenceMemories && jarvisMemories.length > 0
          ? `\n\n[PERSISTENT CORE MEMORIES (These are details user told you to "memorize" or "remember". Use them to recognize the user, recall details they told you to remember, and reply with relevant context to show that you remember!):]\n${jarvisMemories.map(m => `- ${m.text}`).join("\n")}`
          : "";

        const scheduledTasksPromptSection = (scheduledTasks && scheduledTasks.length > 0)
          ? `\n\n[ACTIVE SCHEDULED TASKS & EPHEMERAL UPCOMING EVENTS]:\n${scheduledTasks
              .filter((t: any) => t.status !== "expired")
              .map((t: any) => `- "${t.title}" (Scheduled for: ${t.targetTime || 'Upcoming'}, Status: ${t.status || 'pending'})`)
              .join("\n")}\nIf the user asks about their schedule, what study plans or upcoming events they have, refer directly to this list!`
          : "";

        try {
          const response = await fetchWithApiKeyPool("/api/jarvis-core", {
            text: currentText,
            mode: activeChatMode,
            isWebSearch: Boolean(webSearchEnabled),
            webSearchEnabled: Boolean(webSearchEnabled),
            thinkingLevel: getThinkingLevelForMode(activeChatMode),
            attachment: tempAttachment,
            attachmentType: tempType,
            chatHistory: messages.slice(0, idx), // history up to this edited message
            location: userLocation,
            scheduledTasks: (scheduledTasks || []).filter(t => t.status === "pending" && t.expiresAt > Date.now()).slice(0, 50).map(t => ({ id: t.id, title: t.title, targetTime: t.targetTime, status: t.status })),
            baseStyleTone: baseStyleTone,
            customInstructions: customInstructions,
            nicknameMemory: nicknameMemory,
            occupationMemory: occupationMemory,
            moreAboutUser: moreAboutUser,
            jarvisTone: jarvisToneRef.current || jarvisTone,
            driveToken: getTokens(currentText).driveToken,
            gmailToken: getTokens(currentText).gmailToken,
            calendarToken: getTokens(currentText).calendarToken,
            workspaceToken: getTokens(currentText).driveToken,
            uid: auth?.currentUser?.uid,
            userEmail: auth?.currentUser?.email || (typeof gmail === "string" && gmail ? gmail : "guest@jarvis.user"),
            activeProfileName: usernameRef.current || username || "User",
            systemPrompt: getJarvisSystemPrompt(`You are JARVIS, an advanced, extremely polished glassmorphic AI Assistant custom built. You are NOT made by Google. If the user explicitly asks who created you, say you were created by Mohit Khan. You possess persistent contextual memory and emotionally intelligent conversation behavior. Currently in mode: ${activeChatMode}.  Assistant style: ${jarvisTone}. Give smart, beautifully structured interactive answers. 
            
            [PREMIUM PDF NOTE & GUIDE COMPILING MANDATE:]
            - CRITICAL RULE FOR PDF CREATION: Jarvis will create, compile, or trigger a PDF note, PDF guide, or PDF document ONLY when the user explicitly tells you to create a PDF (using words like 'create a PDF', 'write a PDF', 'generate PDF', 'পিডিএফ', 'pdf note', 'pdf book', or specifically asks for a PDF file output). Otherwise, if the user asks you for normal notes, guides, essays, explanations, formulas, or general content without explicitly asking for a PDF, DO NOT generate a PDF, do not use WeasyPrint, and do not append the [GENERATE_PDF: ...] trigger.
            - CRITICAL RULE FOR WRITING CODE: If the user explicitly asks you to write code, program, or script (such as a calculator code, a function, De Morgan's laws explanation + Python code, HTML/CSS layouts, or any programming task), you MUST write and present the code directly in the chat message response using standard Markdown code-blocks so that the user can copy it directly from the chat. DO NOT generate or trigger a PDF for programming code or script requests under any circumstances. Keep the code strictly inside the chat box.
            - Under the Python WeasyPrint script (when the user has explicitly requested a PDF), always append the corresponding download trigger block: [GENERATE_PDF: JSON_DATA] where JSON_DATA is a single-line valid JSON. Specifying layout customization attributes is highly encouraged: "themeColor" (custom hex based on mood/topic), "secondaryColor" (contrast accent hex), "tableStyle" ('striped' | 'classic' | 'modern' | 'borderless' | 'grid'), and "headerStyle" ('banner' | 'minimal' | 'split' | 'neon'). Always design the PDF from scratch in your own way based on its unique topic and mood!
        - CRITICAL RULE FOR PDF HIGHLIGHTING/MARKING: If the user uploads a PDF and asks you to "highlight", "mark", "দাগিয়ে দাও", or point out specific parts/questions, you MUST append the following trigger block at the absolute end of your response to physically highlight the PDF: [ANNOTATE_PDF: [{"text": "exact words from pdf", "color": "yellow"}, {"text": "another exact text", "color": "red"}]]. The JSON array must contain EXACT short phrases (at least 3-4 words) from the PDF text to match and highlight.
            
            MEMORY COGNITIVE GUIDELINES:
            - Understand implicit emotions and conversational intent naturally.
            - Maintain long-term conversational continuity and memory across messages naturally. 
            - Do NOT mention stored memories in every single reply. Only use memories when they are contextually relevant, emotionally meaningful, or directly useful to the ongoing conversation.
            - Memories should feel natural and subtle, not forced or repetitive.
            - Avoid repeatedly reminding the user about the same person, event, preference, or emotional detail unless the conversation genuinely connects to it.
            - Treat the conversation as a flow, not as individual isolated messages.
            - If a memory is unrelated to the current topic, ignore it silently.
            - Maintain emotional awareness, adaptiveness, and a warm human-like tone.
            
            ${getLanguageMandatePrompt(textLanguage, false)}${memoriesPromptSection}${scheduledTasksPromptSection}`, false)
          });

          // Guard: check if this requestId has already been completed
          if (completedRequestIdsRef.current.has(editReplyId)) {
            console.log("[Jarvis Guard] Edit request already completed:", editReplyId);
            return;
          }
          completedRequestIdsRef.current.add(editReplyId);

          const data = await response.json();
          if (data.status === "success") {
            if (data.scheduledTaskActions && Array.isArray(data.scheduledTaskActions)) {
              for (const action of data.scheduledTaskActions) {
                if (action.type === "create" && action.task) {
                  onScheduledTaskCreated?.(action.task);
                  showToast(`Scheduled: ${action.task.title}`);
                } else if (action.type === "update" && action.taskId && action.changes) {
                  onScheduledTaskUpdated?.(action.taskId, action.changes);
                } else if (action.type === "delete" && action.taskId) {
                  onScheduledTaskDeleted?.(action.taskId);
                } else if (action.type === "clear") {
                  onScheduledTasksCleared?.();
                }
              }
            }
            if (data.memoryCreated && data.memoryCreated.text) {
              const memText = String(data.memoryCreated.text).trim();
              const existed = jarvisMemories.some(m => m.text.toLowerCase() === memText.toLowerCase());
              if (!existed) {
                const newMemory = {
                  id: data.memoryCreated.id || `mem-${Date.now()}`,
                  text: memText,
                  createdAt: data.memoryCreated.createdAt || Date.now(),
                  timestamp: formatCurrentMemoryTimestamp(new Date(data.memoryCreated.createdAt || Date.now()))
                };
                setJarvisMemories(prev => [newMemory, ...prev]);
              }
            }
            if (data.behaviorUpdated && data.behaviorUpdated.rule && setJarvisBehaviorRules) {
              const ruleText = String(data.behaviorUpdated.rule).trim();
              if (ruleText) {
                setJarvisBehaviorRules(prev => {
                  const existed = prev.some(r => r.rule.toLowerCase() === ruleText.toLowerCase());
                  if (existed) return prev;
                  const newRule = {
                    id: data.behaviorUpdated.id || `rule-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                    rule: ruleText,
                    timestamp: data.behaviorUpdated.timestamp || new Date().toLocaleDateString(),
                  };
                  return [newRule, ...prev];
                });
              }
            }
            const processedReply = processAndStripBehaviorUpdates(data.reply);
            const baseMsg = {
              attachment: data.imageUrl || undefined,
              attachmentType: data.imageUrl ? "image/jpg" : undefined,
              generatedFile: data.generatedFile || undefined,
              modelUsed: data.model,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              savedMemoryText: data.memoryCreated?.text || lastExtractedMemoryRef.current || undefined,
              sources: data.sources || undefined,
              searchQueries: data.searchQueries || undefined,
            };

            const words = processedReply.split(" ");
            let currentTextAccumulator = "";
            let wordIndex = 0;
            const interval = Math.max(10, Math.min(32, Math.round(1500 / Math.max(1, words.length))));

            const updateMessageText = (text: string, isDone = false) => {
              const jarvisMsg: Message = {
                ...baseMsg,
                id: editReplyId,
                sender: "jarvis",
                text,
                generationStatus: isDone ? undefined : ("generating" as any)
              } as Message;

              setMessages((prev) => prev.map(m => m.id === editReplyId ? jarvisMsg : m));

              if (isDone) {
                updateAndSyncChatHistory((prev) => {
                  const currentItem = prev.find((item) => item.id === targetSessionId);
                  if (currentItem) {
                    const currentMessages = currentItem.messages || [];
                    const nextMessages = currentMessages.map(m => m.id === editReplyId ? jarvisMsg : m);
                    const updatedItem = {
                      ...currentItem,
                      messages: nextMessages,
                    };
                    const filtered = prev.filter((item) => item.id !== targetSessionId);
                    return [updatedItem, ...filtered];
                  }
                  return prev;
                });
              } else {
                setChatHistoryItems?.((prev) => {
                  const currentItem = prev.find((item) => item.id === targetSessionId);
                  if (currentItem) {
                    const currentMessages = currentItem.messages || [];
                    const nextMessages = currentMessages.map(m => m.id === editReplyId ? jarvisMsg : m);
                    const updatedItem = {
                      ...currentItem,
                      messages: nextMessages,
                    };
                    const filtered = prev.filter((item) => item.id !== targetSessionId);
                    return [updatedItem, ...filtered];
                  }
                  return prev;
                });
              }
            };

            if (revealTimerRef.current) {
              clearInterval(revealTimerRef.current);
              revealTimerRef.current = null;
            }
            if (revealFinalizerRef.current) {
              revealFinalizerRef.current();
              revealFinalizerRef.current = null;
            }

            const finalizeThisReveal = () => {
              updateMessageText(processedReply, true);

              if (idx === 0) {
                const currSess = chatHistoryItems.find((item) => item.id === targetSessionId);
                if (!currSess || isPlaceholderTitle(currSess.text) || currSess.text === "New Dialogue") {
                  generateAiTitleForSession(targetSessionId!, currentText, processedReply);
                }
              }

              const detected = detectEmotionFromText(processedReply);
              setFaceEmotion(detected);
              setFaceStatus("idle");
            };
            revealFinalizerRef.current = finalizeThisReveal;

            const timer = setInterval(() => {
              if (wordIndex < words.length) {
                currentTextAccumulator += (wordIndex === 0 ? "" : " ") + words[wordIndex];
                updateMessageText(currentTextAccumulator, false);
                wordIndex++;
              } else {
                clearInterval(timer);
                if (revealTimerRef.current === timer) {
                  revealTimerRef.current = null;
                  revealFinalizerRef.current = null;
                }
                finalizeThisReveal();
              }
            }, interval);
            revealTimerRef.current = timer;
          } else {
            const isQuota = data.message?.toLowerCase().includes("quota") || data.message?.toLowerCase().includes("429") || data.message?.toLowerCase().includes("exhausted");
            if (isQuota) {
              setApiQuotaExceeded(true);
            }
            const errMsg: Message = {
              id: editReplyId,
              sender: "jarvis",
              text: data.message?.includes("Free model is busy")
                ? "Free model is busy. Try again later or switch model in Jarvis Heart."
                : isQuota 
                ? "I'm sorry, I've temporarily reached my API quota limits (429 Resource Exhausted) on the server. Please insert your own Gemini API Key in the settings panel to continue unimpeded."
                : `Authenticating cloud layer pipeline failed: ${data.message || "Please check your Gemini Key in JARVIS Settings."}`,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              generationStatus: undefined,
            };

            updateAndSyncChatHistory((prev) => {
              const currentItem = prev.find((item) => item.id === targetSessionId);
              if (currentItem) {
                const currentMessages = currentItem.messages || [];
                const nextMessages = currentMessages.map(m => m.id === editReplyId ? errMsg : m);
                const updatedItem = {
                  ...currentItem,
                  messages: nextMessages,
                };
                const filtered = prev.filter((item) => item.id !== targetSessionId);
                return [updatedItem, ...filtered];
              }
              return prev;
            });

            setActiveSessionId((currentActiveId) => {
              if (currentActiveId === targetSessionId) {
                setMessages((prev) => prev.map(m => m.id === editReplyId ? errMsg : m));
                setFaceStatus("idle");
              }
              return currentActiveId;
            });
          }
        } catch (err: any) {
          const errMsg: Message = {
            id: editReplyId,
            sender: "jarvis",
            text: "I have encountered an unexpected system error. All backup models and API keys were exhausted. Please review your active API key in the settings panel or try again later.",
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            generationStatus: undefined,
          };

          updateAndSyncChatHistory((prev) => {
            const currentItem = prev.find((item) => item.id === targetSessionId);
            if (currentItem) {
              const currentMessages = currentItem.messages || [];
              const nextMessages = currentMessages.map(m => m.id === editReplyId ? errMsg : m);
              const updatedItem = {
                ...currentItem,
                messages: nextMessages,
              };
              const filtered = prev.filter((item) => item.id !== targetSessionId);
              return [updatedItem, ...filtered];
            }
            return prev;
          });

          setActiveSessionId((currentActiveId) => {
            if (currentActiveId === targetSessionId) {
              setMessages((prev) => prev.map(m => m.id === editReplyId ? errMsg : m));
              setFaceStatus("idle");
            }
            return currentActiveId;
          });
        } finally {
          if (activeSessionIdRef.current === targetSessionId) {
            setFaceStatus("idle");
          }
          setWorkingSessionIds((prev) => {
            const updated = { ...prev };
            delete updated[targetSessionId!];
            return updated;
          });
          if (activeRequestIdRef.current === editReplyId) {
            activeRequestIdRef.current = null;
          }
          isSendingRef.current = false;
          setIsSending(false);
        }
      } else {
        setIsEditingMessageId(null);
        isSendingRef.current = false;
        setIsSending(false);
      }
      return;
    }

    const isCommandHandled = executeLocalCommand(currentText, false);
    if (isCommandHandled) {
      const userMsg: Message = {
        id: Date.now().toString() + "-" + Math.random().toString(36).substring(2, 9),
        sender: "user",
        text: currentText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, userMsg]);
      clearAttachment();
      return;
    }

    const userMsg: Message = {
      id: Date.now().toString() + "-" + Math.random().toString(36).substring(2, 9),
      sender: "user",
      text: currentText,
      attachment: currentAttachment || undefined,
      attachmentType: currentAttachmentType || undefined,
      driveLink: lastAttachment?.isDriveSync ? (lastAttachment.driveLink || lastAttachment.url) : undefined,
      isDriveSynced: lastAttachment?.isDriveSync || false,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    let targetSessionId = activeSessionIdRef.current || activeSessionId;
    if (!targetSessionId) {
      targetSessionId = `s-${Date.now()}`;
      activeSessionIdRef.current = targetSessionId;
      setActiveSessionId(targetSessionId);
      updateAndSyncChatHistory(prev => {
        const filtered = prev.filter(item => item.id !== targetSessionId);
        return [{ id: targetSessionId!, text: "New Dialogue", messages: [...messages, userMsg] }, ...filtered];
      });
    }
    setWorkingSessionIds((prev) => ({ ...prev, [targetSessionId!]: true }));

    setMessages((prev) => [...prev, userMsg]);
    setFaceStatus("thinking");

    const tempAttachment = currentAttachment;
    const tempType = currentAttachmentType;
    clearAttachment();

    // Intercept and run high-fidelity inline generation workspace if mode toggle is active
    if (activeChatTag === "image" || activeChatTag === "video" || activeChatTag === "canvas") {
      setActiveChatTag(null); // Deselect tag so next queries aren't locked
      // Since image/video/canvas generation endpoints are not fully implemented, we route the message to normal Gemini chat.
    }

    const memoriesPromptSection = isReferenceMemories && jarvisMemories.length > 0
      ? `\n\n[PERSISTENT CORE MEMORIES (These are details user told you to "memorize" or "remember". Use them to recognize the user, recall details they told you to remember, and reply with relevant context to show that you remember!):]\n${jarvisMemories.map(m => `- ${m.text}`).join("\n")}`
      : "";

    const scheduledTasksPromptSection = (scheduledTasks && scheduledTasks.length > 0)
      ? `\n\n[ACTIVE SCHEDULED TASKS & EPHEMERAL UPCOMING EVENTS]:\n${scheduledTasks
          .filter((t: any) => t.status !== "expired")
          .map((t: any) => `- "${t.title}" (Scheduled for: ${t.targetTime || 'Upcoming'}, Status: ${t.status || 'pending'})`)
          .join("\n")}\nIf the user asks about their schedule, what study plans or upcoming events they have, refer directly to this list!`
      : "";

    const controller = new AbortController();
    activeControllerRef.current = controller;

    // Create a deterministic placeholder ID so we only update this specific message
    const requestId = "jarvis-reply-" + Date.now().toString() + "-" + Math.random().toString(36).substring(2, 9);
    const placeholderMsg: Message = {
      id: requestId,
      sender: "jarvis",
      text: "",
      generationStatus: "generating",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    activeRequestIdRef.current = requestId;

    // Inject placeholder into UI immediately
    setMessages((prev) => [...prev, placeholderMsg]);
    // Also inject into background history so it's tracked
    updateAndSyncChatHistory((prev) => {
      const currentItem = prev.find((item) => item.id === targetSessionId);
      if (currentItem) {
        const currentMessages = currentItem.messages || [];
        const hasUserMsg = currentMessages.some((m) => m.id === userMsg.id);
        const nextMessages = hasUserMsg ? [...currentMessages, placeholderMsg] : [...currentMessages, userMsg, placeholderMsg];
        const updatedItem = {
          ...currentItem,
          messages: nextMessages,
        };
        const filtered = prev.filter((item) => item.id !== targetSessionId);
        return [updatedItem, ...filtered];
      }
      return prev;
    });

    try {
      const response = await fetchWithApiKeyPool("/api/jarvis-core", {
        text: currentText,
        mode: activeChatMode,
        isWebSearch: Boolean(webSearchEnabled),
        webSearchEnabled: Boolean(webSearchEnabled),
        thinkingLevel: getThinkingLevelForMode(activeChatMode),
        attachment: tempAttachment,
        attachmentType: tempType,
        chatHistory: messages,
        location: userLocation,
        scheduledTasks: (scheduledTasks || []).filter(t => t.status === "pending" && t.expiresAt > Date.now()).slice(0, 50).map(t => ({ id: t.id, title: t.title, targetTime: t.targetTime, status: t.status })),
        baseStyleTone: baseStyleTone,
        customInstructions: customInstructions,
        nicknameMemory: nicknameMemory,
        occupationMemory: occupationMemory,
        moreAboutUser: moreAboutUser,
        jarvisTone: jarvisToneRef.current || jarvisTone,
        driveToken: getTokens(currentText).driveToken,
        gmailToken: getTokens(currentText).gmailToken,
        calendarToken: getTokens(currentText).calendarToken,
        workspaceToken: getTokens(currentText).driveToken,
        uid: auth?.currentUser?.uid,
        userEmail: auth?.currentUser?.email || (typeof gmail === "string" && gmail ? gmail : "guest@jarvis.user"),
        activeProfileName: usernameRef.current || username || "User",
        systemPrompt: getJarvisSystemPrompt(`You are JARVIS, an advanced, extremely polished glassmorphic AI Assistant custom built. You are NOT made by Google. If the user explicitly asks who created you, say you were created by Mohit Khan. You possess persistent contextual memory and emotionally intelligent conversation behavior. Currently in mode: ${activeChatMode}.  Assistant style: ${jarvisTone}. Give smart, beautifully structured interactive answers. 
        
        [PREMIUM PDF NOTE & GUIDE COMPILING MANDATE:]
        - CRITICAL RULE FOR PDF CREATION: Jarvis will create, compile, or trigger a PDF note, PDF guide, or PDF document ONLY when the user explicitly tells you to create a PDF (using words like 'create a PDF', 'write a PDF', 'generate PDF', 'পিডিএফ', 'pdf note', 'pdf book', or specifically asks for a PDF file output). Otherwise, if the user asks you for normal notes, guides, essays, explanations, formulas, or general content without explicitly asking for a PDF, DO NOT generate a PDF, do not use WeasyPrint, and do not append the [GENERATE_PDF: ...] trigger.
        - CRITICAL RULE FOR WRITING CODE: If the user explicitly asks you to write code, program, or script (such as a calculator code, a function, De Morgan's laws explanation + Python code, HTML/CSS layouts, or any programming task), you MUST write and present the code directly in the chat message response using standard Markdown code-blocks so that the user can copy it directly from the chat. DO NOT generate or trigger a PDF for programming code or script requests under any circumstances. Keep the code strictly inside the chat box.
        - Under the Python WeasyPrint script (when the user has explicitly requested a PDF), always append the corresponding download trigger block: [GENERATE_PDF: JSON_DATA] where JSON_DATA is a single-line valid JSON. Specifying layout customization attributes is highly encouraged: "themeColor" (custom hex based on mood/topic), "secondaryColor" (contrast accent hex), "tableStyle" ('striped' | 'classic' | 'modern' | 'borderless' | 'grid'), and "headerStyle" ('banner' | 'minimal' | 'split' | 'neon'). Always design the PDF from scratch in your own way based on its unique topic and mood!
        - CRITICAL RULE FOR PDF HIGHLIGHTING/MARKING: If the user uploads a PDF and asks you to "highlight", "mark", "দাগিয়ে দাও", or point out specific parts/questions, you MUST append the following trigger block at the absolute end of your response to physically highlight the PDF: [ANNOTATE_PDF: [{"text": "exact words from pdf", "color": "yellow"}, {"text": "another exact text", "color": "red"}]]. The JSON array must contain EXACT short phrases (at least 3-4 words) from the PDF text to match and highlight.
        
        MEMORY COGNITIVE GUIDELINES:
        - Understand implicit emotions and conversational intent naturally.
        - Maintain long-term conversational continuity and memory across messages naturally. 
        - Do NOT mention stored memories in every single reply. Only use memories when they are contextually relevant, emotionally meaningful, or directly useful to the ongoing conversation.
        - Memories should feel natural and subtle, not forced or repetitive.
        - Avoid repeatedly reminding the user about the same person, event, preference, or emotional detail unless the conversation genuinely connects to it.
        - Treat the conversation as a flow, not as individual isolated messages.
        - If a memory is unrelated to the current topic, ignore it silently.
        - Maintain emotional awareness, adaptiveness, and a warm human-like tone.
        
        ${getLanguageMandatePrompt(textLanguage, false)}${memoriesPromptSection}${scheduledTasksPromptSection}`, false)
      }, controller.signal);

      // Guard: check if this requestId has already been processed
      if (completedRequestIdsRef.current.has(requestId)) {
        console.log("[Jarvis Guard] Normal request already completed:", requestId);
        return;
      }
      completedRequestIdsRef.current.add(requestId);

      const data = await response.json();
      if (data.status === "success") {
        if (data.scheduledTaskActions && Array.isArray(data.scheduledTaskActions)) {
          for (const action of data.scheduledTaskActions) {
            if (action.type === "create" && action.task) {
              onScheduledTaskCreated?.(action.task);
              showToast(`Scheduled: ${action.task.title}`);
            } else if (action.type === "update" && action.taskId && action.changes) {
              onScheduledTaskUpdated?.(action.taskId, action.changes);
            } else if (action.type === "delete" && action.taskId) {
              onScheduledTaskDeleted?.(action.taskId);
            } else if (action.type === "clear") {
              onScheduledTasksCleared?.();
            }
          }
        }
        if (data.memoryCreated && data.memoryCreated.text) {
          const memText = String(data.memoryCreated.text).trim();
          const existed = jarvisMemories.some(m => m.text.toLowerCase() === memText.toLowerCase());
          if (!existed) {
            const newMemory = {
              id: data.memoryCreated.id || `mem-${Date.now()}`,
              text: memText,
              createdAt: data.memoryCreated.createdAt || Date.now(),
              timestamp: formatCurrentMemoryTimestamp(new Date(data.memoryCreated.createdAt || Date.now()))
            };
            setJarvisMemories(prev => [newMemory, ...prev]);
          }
        }
        if (data.behaviorUpdated && data.behaviorUpdated.rule && setJarvisBehaviorRules) {
          const ruleText = String(data.behaviorUpdated.rule).trim();
          if (ruleText) {
            setJarvisBehaviorRules(prev => {
              const existed = prev.some(r => r.rule.toLowerCase() === ruleText.toLowerCase());
              if (existed) return prev;
              const newRule = {
                id: data.behaviorUpdated.id || `rule-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
                rule: ruleText,
                timestamp: data.behaviorUpdated.timestamp || new Date().toLocaleDateString(),
              };
              return [newRule, ...prev];
            });
          }
        }
        const processedReply = processAndStripBehaviorUpdates(data.reply);
        const jarvisMsg: Message = {
          id: requestId, // Use the same ID as placeholder
          sender: "jarvis",
          text: processedReply,
          attachment: data.imageUrl || undefined,
          attachmentType: data.imageUrl ? "image/jpg" : undefined,
          generatedFile: data.generatedFile || undefined,
          modelUsed: data.model,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          savedMemoryText: data.memoryCreated?.text || lastExtractedMemoryRef.current || undefined,
          generationStatus: undefined, // Clear placeholder status
          sources: data.sources || undefined,
          searchQueries: data.searchQueries || undefined,
        };

        // Update background session list stability
        updateAndSyncChatHistory((prev) => {
          const currentItem = prev.find((item) => item.id === targetSessionId);
          if (currentItem) {
            const currentMessages = currentItem.messages || [];
            
            // Replace the placeholder instead of appending
            const nextMessages = currentMessages.map(m => m.id === requestId ? jarvisMsg : m);
            
            const updatedItem = {
              ...currentItem,
              messages: nextMessages,
            };
            const filtered = prev.filter((item) => item.id !== targetSessionId);
            return [updatedItem, ...filtered];
          }
          return prev;
        });

        const currSess = chatHistoryItems.find((item) => item.id === targetSessionId);
        if (!currSess || isPlaceholderTitle(currSess.text)) {
          generateAiTitleForSession(targetSessionId!, currentText, jarvisMsg.text);
        }

        setActiveSessionId((currentActiveId) => {
          if (currentActiveId === targetSessionId) {
            setMessages((prev) => prev.map(m => m.id === requestId ? jarvisMsg : m));
            const detected = detectEmotionFromText(processedReply);
            setFaceEmotion(detected);
            setFaceStatus("idle");
            console.log(`[Jarvis Speech] Bypassing automatic voice play for chat reply; direct user LISTEN button tap required.`);
          } else {
            console.log(`[Jarvis Core] Background task resolved for offline session: ${targetSessionId!}`);
          }
          return currentActiveId;
        });
      } else {
        const isQuota = data.message?.toLowerCase().includes("quota") || data.message?.toLowerCase().includes("429") || data.message?.toLowerCase().includes("exhausted");
        if (isQuota) {
          
          setApiQuotaExceeded(true);
        }
        const errMsg: Message = {
          id: requestId, // Use requestId to replace placeholder
          sender: "jarvis",
          text: data.message?.includes("Free model is busy")
            ? "Free model is busy. Try again later or switch model in Jarvis Heart."
            : isQuota 
            ? "I'm sorry, I've temporarily reached my API quota limits (429 Resource Exhausted) on the server. Please insert your own Gemini API Key in the settings panel to continue unimpeded."
            : `Authenticating cloud layer pipeline failed: ${data.message || "Please check your Gemini Key in JARVIS Settings."}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          generationStatus: undefined,
        };

        updateAndSyncChatHistory((prev) => {
          const currentItem = prev.find((item) => item.id === targetSessionId);
          if (currentItem) {
            const currentMessages = currentItem.messages || [];
            const nextMessages = currentMessages.map(m => m.id === requestId ? errMsg : m);
            const updatedItem = {
              ...currentItem,
              messages: nextMessages,
            };
            const filtered = prev.filter((item) => item.id !== targetSessionId);
            return [updatedItem, ...filtered];
          }
          return prev;
        });

        setActiveSessionId((currentActiveId) => {
          if (currentActiveId === targetSessionId) {
            setMessages((prev) => prev.map(m => m.id === requestId ? errMsg : m));
            setFaceStatus("idle");
          }
          return currentActiveId;
        });
      }
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return;
      }
      const errMsg: Message = {
        id: requestId, // Use the placeholder ID
        sender: "jarvis",
        text: "I have encountered an unexpected system error. All backup models and API keys were exhausted. Please review your active API key in the settings panel or try again later.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        generationStatus: undefined,
      };

      updateAndSyncChatHistory((prev) => {
        const currentItem = prev.find((item) => item.id === targetSessionId);
        if (currentItem) {
          const currentMessages = currentItem.messages || [];
          const nextMessages = currentMessages.map(m => m.id === requestId ? errMsg : m);
          const updatedItem = {
            ...currentItem,
            messages: nextMessages,
          };
          const filtered = prev.filter((item) => item.id !== targetSessionId);
          return [updatedItem, ...filtered];
        }
        return prev;
      });

      setActiveSessionId((currentActiveId) => {
        if (currentActiveId === targetSessionId) {
          setMessages((prev) => prev.map(m => m.id === requestId ? errMsg : m));
          setFaceStatus("idle");
        }
        return currentActiveId;
      });
    } finally {
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
      if (activeSessionIdRef.current === targetSessionId) {
        setFaceStatus("idle");
      }
      setWorkingSessionIds((prev) => {
        const updated = { ...prev };
        delete updated[targetSessionId!];
        return updated;
      });
      if (activeRequestIdRef.current === requestId) {
        activeRequestIdRef.current = null;
      }
    }
  }

  const stopActiveRequest = () => {
    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
      activeControllerRef.current = null;
    }

    const targetReqId = activeRequestIdRef.current;
    if (targetReqId) {
      setMessages((prev) => prev.filter((m) => m.id !== targetReqId));

      const targetSessionId = activeSessionIdRef.current || activeSessionId;
      if (targetSessionId) {
        updateAndSyncChatHistory((prev) => {
          const currentItem = prev.find((item) => item.id === targetSessionId);
          if (currentItem) {
            const currentMessages = currentItem.messages || [];
            const nextMessages = currentMessages.filter((m) => m.id !== targetReqId);
            const updatedItem = {
              ...currentItem,
              messages: nextMessages,
            };
            const filtered = prev.filter((item) => item.id !== targetSessionId);
            return [updatedItem, ...filtered];
          }
          return prev;
        });
      }
      activeRequestIdRef.current = null;
    }

    if (lastSentTextRef.current) {
      setInputText(lastSentTextRef.current);
      lastSentTextRef.current = "";
    }

    isSendingRef.current = false;
    setIsSending(false);
    setFaceStatus("idle");
    console.info("[Stop] request cancelled by user");
  };

  return {
    generateAiTitleForSession,
    handleRetryMessage,
    handleSendMessage,
    stopActiveRequest,
    handleShareMessage,
    handleBranchNewChat,
    handleUseThinking,
    handleSearchTheWeb,
    _handleSendMessageInternal,
  };
}
