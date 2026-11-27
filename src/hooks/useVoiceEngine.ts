import React, {
  useState,
  useRef,
  MutableRefObject,
  RefObject,
  Dispatch,
  SetStateAction,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import { Message } from "../types";
import { auth } from "../firebase";

const SpeechRecognition =
  (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

const cleanMarketingAndMarkdown = (text: string): string => {
  let cleaned = text;
  cleaned = cleaned.replace(/^\|?[:\s\-~|]+\|?$/gm, "");
  cleaned = cleaned.replace(/\|/g, " ");
  cleaned = cleaned.replace(/[-=_]{2,}/g, " ");
  cleaned = cleaned.replace(/[*#`_\-~]/g, " ");
  cleaned = cleaned.replace(/\[Status:[^\]]+\]/gi, "");
  cleaned = cleaned.replace(/\[System:[^\]]+\]/gi, "");
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  return cleaned;
};

const replaceEmojisWithWords = (text: string): string => {
  const emojiMap: { [key: string]: string } = {
    "✨": " sparkle ",
    "🔮": " crystal ball ",
    "⚙️": " gear ",
    "⚙": " gear ",
    "🍎": " apple ",
    "🕴️": " hover ",
    "💻": " laptop ",
    "🔋": " battery ",
    "🌐": " network ",
    "🧪": " lab ",
    "🧬": " science ",
    "🎯": " target ",
    "📌": " pin ",
    "🎨": " palette ",
    "🚀": " rocket ",
    "⭐": " star ",
    "🌟": " glowing star ",
    "💖": " sparkling heart ",
    "❤️": " love ",
    "🔥": " fire ",
    "💡": " idea ",
    "🎓": " graduation ",
    "😸": " happy cat ",
    "😊": " smile ",
    "😂": " laughing ",
    "🤣": " laughing ",
    "😭": " crying ",
    "😢": " sad tear ",
    "😡": " angry ",
    "😠": " annoyed ",
    "🔍": " searching ",
    "⚡": " lightning ",
    "🤖": " robot ",
    "😹": " funny cat ",
    "😻": " heart eyes ",
    "👍": " thumbs up ",
    "📚": " reading ",
    "📝": " writing ",
    "🌈": " rainbow ",
    "👾": " alien monster ",
    "👽": " alien ",
    "🎉": " celebration ",
    "🗣️": " speaking ",
    "🎧": " listening ",
    "👥": " group ",
    "⏳": " hourglass ",
    "⏱️": " stopwatch ",
    "📈": " chart ",
    "📅": " calendar ",
  };

  let newText = text;
  Object.entries(emojiMap).forEach(([emoji, word]) => {
    newText = newText.replaceAll(emoji, word);
  });
  return newText;
};

export interface UseVoiceEngineProps {
  setMessages: Dispatch<SetStateAction<Message[]>>;
  inputText: string;
  setInputText: Dispatch<SetStateAction<string>>;
  setIsMuted: Dispatch<SetStateAction<boolean>>;
  cameraStreamRef: React.MutableRefObject<MediaStream | null>;
  screenStreamRef: React.MutableRefObject<MediaStream | null>;
  setIsCameraActive: Dispatch<SetStateAction<boolean>>;
  setIsScreenSharing: Dispatch<SetStateAction<boolean>>;

  messages: Message[];
  activeSessionId: string | null;
  geminiKey: string;
  setApiQuotaExceeded: Dispatch<SetStateAction<boolean>>;
  showToast: (msg: string) => void;
  setFaceEmotion: Dispatch<SetStateAction<string>>;
  setFaceStatus: Dispatch<
    SetStateAction<
      | "idle"
      | "listening"
      | "processing"
      | "speaking"
      | "sleeping"
      | "thinking"
      | "off"
    >
  >;
  handleSendMessage: (
    text: string,
    attachment?: string | null,
    type?: string | null,
  ) => Promise<void>;
  _handleSendMessageInternal: (
    text: string,
    attachment?: string | null,
    type?: string | null,
  ) => Promise<void>;
  updateAndSyncChatHistory: (updater: (prev: any[]) => any[]) => void;
  fetchWithApiKeyPool: (url: string, bodyData: any) => Promise<Response>;

  voiceEngine: "native" | "server";
  googleVoiceName: string;
  selectedVoiceName: string;
  setSelectedVoiceName: Dispatch<SetStateAction<string>>;
  voiceRate: number;
  voicePitch: number;
  jarvisVolumePreset: string;
  voiceLanguage: string;
  textLanguage: string;
  isMuted: boolean;
  voiceMessages: Message[];
  setVoiceMessages: Dispatch<SetStateAction<Message[]>>;
  isVoiceActive: boolean;
  setIsVoiceActive: Dispatch<SetStateAction<boolean>>;
  isLiveVoiceActive: boolean;
  setIsLiveVoiceActive: Dispatch<SetStateAction<boolean>>;
  isChatMicRecording: boolean;
  isTranscribeRecording: boolean;
  setIsTranscribeRecording: (val: boolean) => void;
  setTranscribeAudioLevels: (
    val: number[] | ((prev: number[]) => number[]),
  ) => void;
  transcribeStatus: "idle" | "recording" | "transcribing";
  setTranscribeStatus: (val: "idle" | "recording" | "transcribing") => void;
  transcribeAudioLevels: number[];
  setIsChatMicRecording: Dispatch<SetStateAction<boolean>>;
  showLiveCaption: boolean;
  activeChatMode: string;

  baseStyleTone: string;
  customInstructions: string;
  nicknameMemory: string;
  occupationMemory: string;
  moreAboutUser: string;
  jarvisToneRef: React.MutableRefObject<string>;
  jarvisTone: string;
  auth: any;
  gmail: string;
  usernameRef: React.MutableRefObject<string>;
  username: string;
  userLocation?: any;
  syncGeolocation?: () => Promise<void>;
  getJarvisSystemPrompt: (base?: string, isPdf?: boolean) => string;
  getLanguageMandatePrompt: (lang?: string, isSpeech?: boolean) => string;
  isReferenceMemoriesRef: React.MutableRefObject<boolean>;
  jarvisMemoriesRef: React.MutableRefObject<any[]>;
  processAndStripBehaviorUpdates: (text: string) => string;
  lastExtractedMemoryRef: React.MutableRefObject<string | null>;
  detectEmotionFromText: (text: string) => string;
  executeLocalCommand: (text: string, isFromVoice?: boolean) => boolean;
  onLiveTranscriptsCompleted?: (transcripts: Message[]) => void;
  scheduledTasks?: any[];
  onScheduledTaskCreated?: (task: any) => void;
  onMemoryCreated?: (memoryText: string) => void;
  onBehaviorUpdated?: (behavior: { id: string; rule: string; timestamp: string }) => void;
}

export function useVoiceEngine(props: UseVoiceEngineProps) {
  const {
    messages,
    activeSessionId,
    geminiKey,
    setApiQuotaExceeded,
    showToast,
    setFaceEmotion,
    setFaceStatus,
    handleSendMessage,
    _handleSendMessageInternal,
    updateAndSyncChatHistory,
    fetchWithApiKeyPool,
    voiceEngine,
    googleVoiceName,
    selectedVoiceName,
    setSelectedVoiceName,
    voiceRate,
    voicePitch,
    jarvisVolumePreset,
    voiceLanguage,
    textLanguage,
    isMuted,
    voiceMessages,
    setVoiceMessages,
    isVoiceActive,
    setIsVoiceActive,
    isLiveVoiceActive,
    setIsLiveVoiceActive,
    isChatMicRecording,
    transcribeStatus,
    setTranscribeStatus,
    transcribeAudioLevels,
    setTranscribeAudioLevels,
    isTranscribeRecording,
    setIsTranscribeRecording,
    setIsChatMicRecording,
    showLiveCaption,
    activeChatMode,
    baseStyleTone,
    customInstructions,
    nicknameMemory,
    occupationMemory,
    moreAboutUser,
    jarvisToneRef,
    jarvisTone,
    auth,
    gmail,
    usernameRef,
    username,
    getJarvisSystemPrompt,
    getLanguageMandatePrompt,
    userLocation,
    syncGeolocation,
    setMessages,
    inputText,
    setInputText,
    setIsMuted,
    cameraStreamRef,
    screenStreamRef,
    setIsCameraActive,
    setIsScreenSharing,
    isReferenceMemoriesRef,
    jarvisMemoriesRef,
    processAndStripBehaviorUpdates,
    lastExtractedMemoryRef,
    detectEmotionFromText,
    executeLocalCommand,
    onLiveTranscriptsCompleted,
    scheduledTasks,
    onScheduledTaskCreated,
    onMemoryCreated,
    onBehaviorUpdated,
  } = props;

  const onBehaviorUpdatedRef = useRef(onBehaviorUpdated);
  useEffect(() => {
    onBehaviorUpdatedRef.current = onBehaviorUpdated;
  }, [onBehaviorUpdated]);

  const onMemoryCreatedRef = useRef(onMemoryCreated);
  useEffect(() => {
    onMemoryCreatedRef.current = onMemoryCreated;
  }, [onMemoryCreated]);

  const scheduledTasksRef = useRef(scheduledTasks);
  useEffect(() => {
    scheduledTasksRef.current = scheduledTasks;
  }, [scheduledTasks]);

  const onScheduledTaskCreatedRef = useRef(onScheduledTaskCreated);
  useEffect(() => {
    onScheduledTaskCreatedRef.current = onScheduledTaskCreated;
  }, [onScheduledTaskCreated]);

  const persistentAudioContextRef = useRef<AudioContext | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [systemVoices, setSystemVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [previewVoiceId, setPreviewVoiceId] = useState<string | null>(null);
  const voiceAudioSourceRef = useRef<{
    source: AudioBufferSourceNode;
    context: AudioContext;
  } | null>(null);
  const googleVoiceNameRef = useRef(googleVoiceName);
  const geminiKeyRef = useRef(geminiKey);
  const isSpeechRecognitionRunningRef = useRef(false);
  const chatMicRecognitionRef = useRef<any>(null);
  const isMicTouchActiveRef = useRef(false);
  const isVoiceActiveRef = useRef(false);
  const lastProcessedIndex = useRef<number>(-1);
  const speechSilenceTimerRef = useRef<any>(null);
  const speechAccumulatedTranscriptRef = useRef<string>("");
  const voiceLanguageRef = useRef(voiceLanguage);
  const jarvisVolumePresetRef = useRef(jarvisVolumePreset);
  const faceStatusRef = useRef<any>(null);
  const currentScreenRef = useRef<any>("homepage");
  const userLocationRef = useRef<any>(userLocation);

  useEffect(() => {
    userLocationRef.current = userLocation;
    // Real-time dynamic location broadcast to active Gemini Live session
    if (
      liveVoiceWsRef.current &&
      liveVoiceWsRef.current.readyState === WebSocket.OPEN &&
      userLocation
    ) {
      try {
        console.log(
          "[Live Voice] Broadcasting live GPS location update to active session:",
          userLocation.address || `${userLocation.lat}, ${userLocation.lng}`,
        );
        liveVoiceWsRef.current.send(
          JSON.stringify({
            type: "live_update_location",
            location: userLocation,
          }),
        );
      } catch (_) {}
    }
  }, [userLocation]);
  const recognitionRef = useRef<any>(null);
  const wakeWordRecognitionRef = useRef<any>(null);
  const liveVideoTimerRef = useRef<any>(null);

  const [voiceTranscript, setVoiceTranscript] = useState("");

  const [liveCaption, setLiveCaption] = useState<any>({
    speaker: "idle",
    text: "",
  });
  const [liveActiveModel, setLiveActiveModel] =
    useState<string>("gemini-3.8-live");
  const [isLiveFallbackActive, setIsLiveFallbackActive] =
    useState<boolean>(false);
  const wakeLockRef = useRef<any>(null);
  const [liveSearchSources, setLiveSearchSources] = useState<any[]>([]);

  const liveVoiceWsRef = useRef<WebSocket | null>(null);
  const liveVoiceAudioCtxRef = useRef<AudioContext | null>(null);
  const liveMicContextRef = useRef<AudioContext | null>(null);
  const liveMicSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const liveMicProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const liveMicStreamRef = useRef<MediaStream | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const activeAudioSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const liveAnalyserRef = useRef<AnalyserNode | null>(null);
  const liveAnimFrameRef = useRef<number | null>(null);
  const prevVoiceMessagesRef = useRef<Message[]>(voiceMessages);
  const wsRef = useRef<any>(null);

  // Live session transcript buffering for automatic injection into active chat history
  const liveSessionTurnsRef = useRef<Message[]>([]);
  const currentLiveUserTextRef = useRef<string>("");
  const currentLiveModelTextRef = useRef<string>("");
  const liveActiveModelRef = useRef<string>("gemini-3.8-live");

  useEffect(() => {
    liveActiveModelRef.current = liveActiveModel;
  }, [liveActiveModel]);

  // Global voice cleanup
  useEffect(() => {
    return () => {
      if (speechSilenceTimerRef.current)
        clearTimeout(speechSilenceTimerRef.current);
      if (liveMicStreamRef.current)
        liveMicStreamRef.current.getTracks().forEach((t) => t.stop());
      if (liveVoiceWsRef.current) liveVoiceWsRef.current.close();
    };
  }, []);

  useEffect(() => {
    googleVoiceNameRef.current = googleVoiceName;
  }, [googleVoiceName]);

  useEffect(() => {
    isVoiceActiveRef.current = isVoiceActive;
  }, [isVoiceActive]);

  useEffect(() => {
    prevVoiceMessagesRef.current = voiceMessages;
  }, [voiceMessages]);

  useEffect(() => {
    voiceLanguageRef.current = voiceLanguage;
  }, [voiceLanguage]);

  useEffect(() => {
    jarvisVolumePresetRef.current = jarvisVolumePreset;
  }, [jarvisVolumePreset]);

  const _stopAllSpeechRecognition = () => {
    // 1. Stop general SpeechRecognition if running
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_) {}
    }
    // 2. Stop chat mic recording if active
    if (chatMicRecognitionRef.current) {
      try {
        chatMicRecognitionRef.current.stop();
      } catch (_) {}
    }
    setIsChatMicRecording(false);

    // 3. Stop background wake word scanner
    if (wakeWordRecognitionRef.current) {
      try {
        wakeWordRecognitionRef.current.stop();
      } catch (_) {}
    }
  };

  const float32ToPCM16 = (float32Array: Float32Array): ArrayBuffer => {
    const buffer = new ArrayBuffer(float32Array.length * 2);
    const view = new DataView(buffer);
    for (let i = 0; i < float32Array.length; i++) {
      let s = Math.max(-1, Math.min(1, float32Array[i]));
      const val = s < 0 ? s * 0x8000 : s * 0x7fff;
      view.setInt16(i * 2, val, true);
    }
    return buffer;
  };

  const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
    let binary = "";
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  };

  const base64ToArrayBuffer = (base64: string): ArrayBuffer => {
    const binaryString = window.atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  };

  const playAudioData = (base64String: string) => {
    try {
      if (isMuted) return;
      const bytesBuffer = base64ToArrayBuffer(base64String);
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      let context = persistentAudioContextRef.current;
      if (!context || context.state === "closed") {
        context = new AudioCtx();
        persistentAudioContextRef.current = context;
      }
      if (context.state === "suspended") {
        context.resume().catch(() => {});
      }

      // Live model output is 24kHz raw PCM.
      if (!context) return;
      const bytes = new Uint8Array(bytesBuffer);
      const numSamples = bytes.length / 2;
      const float32Data = new Float32Array(numSamples);
      const dataView = new DataView(bytes.buffer);
      for (let i = 0; i < numSamples; i++) {
        const intSample = dataView.getInt16(i * 2, true);
        float32Data[i] = intSample / 32768.0;
      }
      const audioBuffer = context.createBuffer(1, numSamples, 24000);
      audioBuffer.getChannelData(0).set(float32Data);

      // Create analyser for live robotic mouth lip-sync
      if (
        !liveAnalyserRef.current ||
        liveAnalyserRef.current.context !== context
      ) {
        const analyser = context.createAnalyser();
        analyser.fftSize = 64;
        analyser.connect(context.destination);
        liveAnalyserRef.current = analyser;
      }

      const source = context.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(liveAnalyserRef.current);

      const now = context.currentTime;
      let playTime = nextPlayTimeRef.current;
      if (playTime < now) {
        playTime = now + 0.05;
      }
      source.start(playTime);
      nextPlayTimeRef.current = playTime + audioBuffer.duration;
      activeAudioSourcesRef.current.push(source);

      // Set face status to speaking when audio output is active
      setFaceStatus("speaking");

      // Dispatch volume events to animate robotic face mouth synchronously
      if (!liveAnimFrameRef.current && liveAnalyserRef.current) {
        const analyser = liveAnalyserRef.current;
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        const tickVolume = () => {
          if (activeAudioSourcesRef.current.length === 0) {
            window.dispatchEvent(
              new CustomEvent("jarvis-speech-volume", {
                detail: { volume: 0 },
              }),
            );
            liveAnimFrameRef.current = null;
            return;
          }
          analyser.getByteFrequencyData(dataArray);
          let total = 0;
          for (let i = 0; i < bufferLength; i++) {
            total += dataArray[i];
          }
          const average = total / bufferLength;
          const volume = Math.min(1, average / 110);
          window.dispatchEvent(
            new CustomEvent("jarvis-speech-volume", { detail: { volume } }),
          );
          liveAnimFrameRef.current = requestAnimationFrame(tickVolume);
        };
        liveAnimFrameRef.current = requestAnimationFrame(tickVolume);
      }

      source.onended = () => {
        activeAudioSourcesRef.current = activeAudioSourcesRef.current.filter(
          (s) => s !== source,
        );
        if (activeAudioSourcesRef.current.length === 0) {
          setFaceStatus("listening");
          window.dispatchEvent(
            new CustomEvent("jarvis-speech-volume", { detail: { volume: 0 } }),
          );
          if (liveAnimFrameRef.current) {
            cancelAnimationFrame(liveAnimFrameRef.current);
            liveAnimFrameRef.current = null;
          }
        }
      };
    } catch (e) {
      console.warn("playAudioData error:", e);
    }
  };

  const stopLiveVoiceAudioPlayback = () => {
    activeAudioSourcesRef.current.forEach((source) => {
      try {
        source.stop();
      } catch (_) {}
    });
    activeAudioSourcesRef.current = [];
    nextPlayTimeRef.current = 0;
    if (liveAnimFrameRef.current) {
      cancelAnimationFrame(liveAnimFrameRef.current);
      liveAnimFrameRef.current = null;
    }
    window.dispatchEvent(
      new CustomEvent("jarvis-speech-volume", { detail: { volume: 0 } }),
    );
    setFaceStatus("listening");
  };

  const downsampleTo16k = (
    input: Float32Array,
    inputSampleRate: number,
  ): Float32Array => {
    if (inputSampleRate === 16000) return input;
    const ratio = inputSampleRate / 16000;
    const newLength = Math.round(input.length / ratio);
    const result = new Float32Array(newLength);
    let offsetResult = 0;
    let offsetInput = 0;
    while (offsetResult < result.length) {
      const nextOffsetInput = Math.round((offsetResult + 1) * ratio);
      let accum = 0;
      let count = 0;
      for (let i = offsetInput; i < nextOffsetInput && i < input.length; i++) {
        accum += input[i];
        count++;
      }
      result[offsetResult] = count > 0 ? accum / count : 0;
      offsetResult++;
      offsetInput = nextOffsetInput;
    }
    return result;
  };

  const startLiveMicCapture = async (ws: WebSocket) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      liveMicStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      const inputAudioCtx = new AudioCtx();
      liveMicContextRef.current = inputAudioCtx;
      const actualSampleRate = inputAudioCtx.sampleRate || 44100;
      const source = inputAudioCtx.createMediaStreamSource(stream);
      liveMicSourceRef.current = source;
      const processor = inputAudioCtx.createScriptProcessor(4096, 1, 1);
      liveMicProcessorRef.current = processor;
      source.connect(processor);
      processor.connect(inputAudioCtx.destination);
      processor.onaudioprocess = (e: any) => {
        const float32Data = e.inputBuffer.getChannelData(0);

        // Calculate mic volume for FluidOrb
        let sum = 0;
        for (let i = 0; i < float32Data.length; i++) {
          sum += float32Data[i] * float32Data[i];
        }
        const rms = Math.sqrt(sum / float32Data.length);
        const micVolume = Math.min(rms * 1500, 100); // Scale up RMS
        window.dispatchEvent(
          new CustomEvent("jarvis-mic-volume", {
            detail: { volume: micVolume },
          }),
        );

        if (ws.readyState !== WebSocket.OPEN) return;
        const resampled = downsampleTo16k(float32Data, actualSampleRate);
        const pcm16Buffer = float32ToPCM16(resampled);
        const base64Pcm = arrayBufferToBase64(pcm16Buffer);
        const payload = {
          type: "live_audio_input",
          audio: base64Pcm,
        };
        ws.send(JSON.stringify(payload));
      };

      setIsLiveVoiceActive(true);
      setIsVoiceActive(true);
      setFaceStatus("listening");
    } catch (err) {
      console.error("Live Voice Error:", err);
      setIsLiveVoiceActive(false);
      setIsVoiceActive(false);
      setFaceStatus("idle");
    }
  };

  const startLiveVoiceSession = async () => {
    try {
      // Screen WakeLock for Android prevents device from sleeping during active Live voice sessions
      if ("wakeLock" in navigator && !wakeLockRef.current) {
        try {
          wakeLockRef.current = await (navigator as any).wakeLock.request(
            "screen",
          );
        } catch (_) {}
      }

      // Check and refresh live GPS location if available
      if (
        syncGeolocation &&
        (!userLocationRef.current || !userLocationRef.current.granted)
      ) {
        syncGeolocation().catch(() => {});
      }

      const activeKey = geminiKeyRef.current || "";
      const ws = new WebSocket(
        `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/ws`,
      );
      liveVoiceWsRef.current = ws;

      ws.onopen = async () => {
        setIsLiveVoiceActive(true);
        setIsVoiceActive(true);
        setFaceStatus("listening");
        setLiveCaption({ speaker: "idle", text: "" });
        // Clear previous live session turn buffer
        liveSessionTurnsRef.current = [];
        currentLiveUserTextRef.current = "";
        currentLiveModelTextRef.current = "";
        setLiveSearchSources([]);

        const idToken = auth?.currentUser ? await auth.currentUser.getIdToken() : "";

        ws.send(
          JSON.stringify({
            type: "live_start",
            token: idToken,
            apiKey: activeKey,
            voiceName: googleVoiceNameRef.current || "Zephyr",
            systemPrompt: getJarvisSystemPrompt(undefined, true),
            location: userLocationRef.current || userLocation,
            scheduledTasks: scheduledTasksRef.current || [],
          }),
        );
        startLiveMicCapture(ws);
      };

      ws.onmessage = async (evt) => {
        try {
          const data = JSON.parse(evt.data);
          if (data.type === "live_audio_output" && data.audio) {
            playAudioData(data.audio);
            setFaceStatus("speaking");
          } else if (data.type === "live_user_transcription" && data.text) {
            // If Jarvis was previously speaking, flush Jarvis turn into session buffer
            if (currentLiveModelTextRef.current.trim()) {
              liveSessionTurnsRef.current.push({
                id:
                  "live-jrv-" +
                  Date.now() +
                  "-" +
                  Math.random().toString(36).substring(2, 7),
                sender: "jarvis",
                text: currentLiveModelTextRef.current.trim(),
                timestamp: new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
                createdAt: Date.now(),
                modelUsed: liveActiveModelRef.current || "gemini-3.8-live",
                isLiveTranscript: true,
              });
              currentLiveModelTextRef.current = "";
            }

            currentLiveUserTextRef.current = data.text.trim();
            setLiveCaption({
              speaker: "user",
              text: data.text,
            });
            setFaceEmotion(detectEmotionFromText(data.text));
            setFaceStatus("listening");
          } else if (data.type === "live_model_transcription" && data.text) {
            // If user was previously speaking, flush user turn into session buffer
            if (currentLiveUserTextRef.current.trim()) {
              liveSessionTurnsRef.current.push({
                id:
                  "live-usr-" +
                  Date.now() +
                  "-" +
                  Math.random().toString(36).substring(2, 7),
                sender: "user",
                text: currentLiveUserTextRef.current.trim(),
                timestamp: new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
                createdAt: Date.now(),
                isLiveTranscript: true,
              });
              currentLiveUserTextRef.current = "";
            }

            setLiveCaption((prev) => {
              const newText =
                prev.speaker === "jarvis"
                  ? (prev.text + " " + data.text).trim()
                  : data.text.trim();
              currentLiveModelTextRef.current = newText;
              setFaceEmotion(detectEmotionFromText(newText));
              return { speaker: "jarvis", text: newText };
            });
            setFaceStatus("speaking");
          } else if (data.type === "live_text_output" && data.text) {
            // This is the model's internal thought process before speaking
            setFaceStatus("thinking");
          } else if (data.type === "live_interrupted") {
            stopLiveVoiceAudioPlayback();
            if (currentLiveModelTextRef.current.trim()) {
              liveSessionTurnsRef.current.push({
                id:
                  "live-jrv-" +
                  Date.now() +
                  "-" +
                  Math.random().toString(36).substring(2, 7),
                sender: "jarvis",
                text: currentLiveModelTextRef.current.trim(),
                timestamp: new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
                createdAt: Date.now(),
                modelUsed: liveActiveModelRef.current || "gemini-3.8-live",
                isLiveTranscript: true,
              });
              currentLiveModelTextRef.current = "";
            }
            setLiveCaption({ speaker: "idle", text: "" });
            setFaceEmotion("normal");
            setFaceStatus("listening");
          } else if (data.type === "live_turn_complete") {
            if (currentLiveModelTextRef.current.trim()) {
              liveSessionTurnsRef.current.push({
                id:
                  "live-jrv-" +
                  Date.now() +
                  "-" +
                  Math.random().toString(36).substring(2, 7),
                sender: "jarvis",
                text: currentLiveModelTextRef.current.trim(),
                timestamp: new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
                createdAt: Date.now(),
                modelUsed: liveActiveModelRef.current || "gemini-3.8-live",
                isLiveTranscript: true,
              });
              currentLiveModelTextRef.current = "";
            }
          } else if (data.type === "live_fallback_switching") {
            // Immediately turn the Orb off during model fallback switch
            console.log(
              "[Live Voice] Switching to fallback model:",
              data.toModel,
            );
            setIsLiveFallbackActive(true);
            setFaceStatus("off");
            showToast(
              data.message || "Switching to Gemini 3.1 Flash Live Preview...",
            );
          } else if (data.type === "live_fallback_active") {
            setIsLiveFallbackActive(true);
            if (data.model) setLiveActiveModel(data.model);
            // Turn Orb back on and listen
            setFaceStatus("listening");
            showToast(
              data.message || "Connected to Gemini 3.1 Live Preview fallback.",
            );
          } else if (data.type === "live_search_executing") {
            console.log(
              "[Live Voice] Real-time DuckDuckGo search executing for:",
              data.query,
            );
          } else if (data.type === "live_search_sources") {
            console.log(
              "[Live Voice] Real-time search sources received:",
              data.sources,
            );
            if (Array.isArray(data.sources)) {
              setLiveSearchSources(data.sources);
            }
          } else if (data.type === "live_scheduled_task_created") {
            console.log(
              "[Live Voice] Live task scheduled via tool call:",
              data.task,
            );
            if (onScheduledTaskCreatedRef.current && data.task) {
              onScheduledTaskCreatedRef.current(data.task);
            }
            showToast(`⏰ Scheduled: ${data.task.title || "Task saved"}`);
          } else if (data.type === "live_memory_created") {
            console.log("[Live Voice] Live memory saved via tool call:", data.memoryText);
            if (onMemoryCreatedRef.current && data.memoryText) {
              onMemoryCreatedRef.current(data.memoryText);
            }
            showToast(`🧠 Saved to Memory: ${data.memoryText}`);
          } else if (data.type === "live_behavior_updated") {
            console.log("[Live Voice] Live behavior updated via tool call:", data.behavior);
            if (onBehaviorUpdatedRef.current && data.behavior && typeof data.behavior.rule === "string" && data.behavior.rule.trim()) {
              onBehaviorUpdatedRef.current(data.behavior);
            }
            showToast(`⚙️ Behavior rule updated: ${data.behavior?.rule || "Rule saved"}`);
          } else if (data.type === "live_grounding_metadata") {
            // We can log or store grounding data if needed
            console.log("Live grounding data received:", data.metadata);
          } else if (data.type === "live_error") {
            console.warn(
              "Live session status notice from server:",
              data.message,
            );
            if (!data.isRecoverable) {
              stopLiveVoiceSession();
              let msgStr =
                typeof data.message === "string"
                  ? data.message
                  : JSON.stringify(data.message);
              if (msgStr === "{}" || !msgStr)
                msgStr = "Live connection error. Please try again.";
              const cleanMsg = msgStr.includes("API_KEY_MISSING")
                ? "Please add your Gemini API key in Settings to activate real-time Live Voice."
                : msgStr;
              showToast(cleanMsg);
            }
          } else if (data.type === "live_closed") {
            console.log("[Live Voice] Session closed by server.");
            stopLiveVoiceSession();
          } else if (data.type === "live_connected") {
            if (data.model) {
              setLiveActiveModel(data.model);
            }
            if (data.isFallback) {
              setIsLiveFallbackActive(true);
            } else {
              setIsLiveFallbackActive(false);
            }
            setFaceStatus("listening");
            console.log(
              `[Live Voice] Real-time session linked successfully on model: ${data.model}`,
            );
          }
        } catch (e) {}
      };
      ws.onerror = (err) => {
        console.error("Live Voice WS Error", err);
        stopLiveVoiceSession();
      };
      ws.onclose = () => {
        stopLiveVoiceSession();
      };
    } catch (err) {
      console.error(err);
      stopLiveVoiceSession();
    }
  };

  const stopLiveVoiceSession = (isReconnect: boolean = false) => {
    // Release Android screen wake lock
    if (wakeLockRef.current) {
      try {
        wakeLockRef.current.release();
      } catch (_) {}
      wakeLockRef.current = null;
    }
    setIsLiveFallbackActive(false);
    setLiveActiveModel("gemini-3.8-live");
    setLiveCaption({ speaker: "idle", text: "" });
    setLiveSearchSources([]);
    if (liveMicStreamRef.current) {
      liveMicStreamRef.current.getTracks().forEach((t) => t.stop());
      liveMicStreamRef.current = null;
    }
    if (liveMicSourceRef.current) {
      liveMicSourceRef.current.disconnect();
      liveMicSourceRef.current = null;
    }
    if (liveMicProcessorRef.current) {
      liveMicProcessorRef.current.disconnect();
      liveMicProcessorRef.current = null;
    }
    if (liveMicContextRef.current) {
      liveMicContextRef.current.close().catch(() => {});
      liveMicContextRef.current = null;
    }
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setIsCameraActive(false);
    setIsScreenSharing(false);
    if (liveVideoTimerRef.current) {
      clearInterval(liveVideoTimerRef.current);
      liveVideoTimerRef.current = null;
    }
    if (liveVoiceAudioCtxRef.current) {
      liveVoiceAudioCtxRef.current.close().catch(() => {});
      liveVoiceAudioCtxRef.current = null;
    }
    if (liveVoiceWsRef.current) {
      liveVoiceWsRef.current.onclose = null;
      liveVoiceWsRef.current.onerror = null;
      liveVoiceWsRef.current.onmessage = null;
      liveVoiceWsRef.current.close();
      liveVoiceWsRef.current = null;
    }

    // Flush any pending turn text at session stop
    if (currentLiveUserTextRef.current.trim()) {
      liveSessionTurnsRef.current.push({
        id:
          "live-usr-" +
          Date.now() +
          "-" +
          Math.random().toString(36).substring(2, 7),
        sender: "user",
        text: currentLiveUserTextRef.current.trim(),
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        createdAt: Date.now(),
        isLiveTranscript: true,
      });
      currentLiveUserTextRef.current = "";
    }
    if (currentLiveModelTextRef.current.trim()) {
      liveSessionTurnsRef.current.push({
        id:
          "live-jrv-" +
          Date.now() +
          "-" +
          Math.random().toString(36).substring(2, 7),
        sender: "jarvis",
        text: currentLiveModelTextRef.current.trim(),
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        createdAt: Date.now(),
        modelUsed: liveActiveModelRef.current || "gemini-3.8-live",
        isLiveTranscript: true,
      });
      currentLiveModelTextRef.current = "";
    }

    // Deliver buffered live turns to active chat history and cloud storage
    if (!isReconnect && liveSessionTurnsRef.current.length > 0) {
      const finishedTurns = [...liveSessionTurnsRef.current];
      liveSessionTurnsRef.current = [];

      if (onLiveTranscriptsCompleted) {
        onLiveTranscriptsCompleted(finishedTurns);
      } else {
        setMessages((prev) => [...prev, ...finishedTurns]);
        if (activeSessionId) {
          updateAndSyncChatHistory((prev) => {
            return (prev || []).map((item) => {
              if (item.id === activeSessionId) {
                const existingMsgs = item.messages || [];
                return {
                  ...item,
                  messages: [...existingMsgs, ...finishedTurns],
                  timestamp: Date.now(),
                  actualTs: Date.now(),
                };
              }
              return item;
            });
          });
        }
      }
    }

    if (!isReconnect) {
      setIsLiveVoiceActive(false);
      setIsVoiceActive(false);
      setFaceStatus("idle");
      setIsMuted(false);
    }
  };

  const initializeSpeechRecognition = () => {
    if (!SpeechRecognition) {
      return null;
    }
    try {
      const rec = new SpeechRecognition();
      rec.continuous = false; // continuous=false is significantly more stable and low-latency on mobile/Safari/Chrome
      rec.interimResults = true;
      rec.lang =
        voiceLanguageRef.current === "Bengali" ||
        voiceLanguageRef.current === "Benglish"
          ? "bn-IN"
          : voiceLanguageRef.current === "Hindi"
            ? "hi-IN"
            : voiceLanguageRef.current === "Mix"
              ? navigator.language || "en-US"
              : "en-US";

      rec.onstart = () => {
        setFaceStatus("listening");
        setIsVoiceActive(true);
        isSpeechRecognitionRunningRef.current = true;
        setVoiceTranscript(""); // Clear previous live subtitle transcript
        lastProcessedIndex.current = -1; // Reset processed index on fresh session start
        speechAccumulatedTranscriptRef.current = ""; // Clear accumulated speech buffer
        if (speechSilenceTimerRef.current) {
          clearTimeout(speechSilenceTimerRef.current);
          speechSilenceTimerRef.current = null;
        }
      };

      rec.onresult = (event: any) => {
        // 1. Interruption Check: If JARVIS is speaking and any non-empty speech is detected, stop JARVIS instantly!
        const isJarvisSpeaking =
          voiceAudioSourceRef.current !== null ||
          (typeof window !== "undefined" &&
            window.speechSynthesis &&
            window.speechSynthesis.speaking);
        if (isJarvisSpeaking) {
          let detectedSpeechInInterim = false;
          for (let i = event.resultIndex; i < event.results.length; i++) {
            if (event.results[i][0].transcript.trim().length > 0) {
              detectedSpeechInInterim = true;
              break;
            }
          }
          if (detectedSpeechInInterim) {
            console.log(
              "[Interruption]: Continuous speech detected while JARVIS is speaking. Stopping speaker instantly.",
            );
            stopVoiceSpeech();
          }
        }

        // 2. Clear previous silence timeout tracker as user is actively speaking or sound is being processed
        if (speechSilenceTimerRef.current) {
          clearTimeout(speechSilenceTimerRef.current);
          speechSilenceTimerRef.current = null;
        }

        // 3. Reconstruct full complete transcript from all result segments currently in buffer
        let finalTranscript = "";
        let interimTranscript = "";
        for (let j = 0; j < event.results.length; j++) {
          const trans = event.results[j][0].transcript;
          if (event.results[j].isFinal) {
            finalTranscript += trans + " ";
          } else {
            interimTranscript += trans;
          }
        }

        const fullTranscript = (finalTranscript + interimTranscript).trim();
        if (!fullTranscript) return;

        // Store latest full sentence in ref and update live transcript subtitle state for immersive dynamic captioning
        speechAccumulatedTranscriptRef.current = fullTranscript;
        setVoiceTranscript(fullTranscript);

        // 4. Set debounce silence timeout: user must have stopped speaking completely for 750ms to dispatch final transcript as a single action
        speechSilenceTimerRef.current = setTimeout(() => {
          const finishedText = speechAccumulatedTranscriptRef.current.trim();
          if (finishedText) {
            console.log(
              "[Voice Silence Triggered]: Inputting completed sentence:",
              finishedText,
            );

            // Dispatch a single prompt
            if (currentScreenRef.current === "live") {
              handleVoiceMessage(finishedText);
            } else {
              handleSendMessage(finishedText);
            }

            // Reset trackers
            speechAccumulatedTranscriptRef.current = "";
            lastProcessedIndex.current = -1;

            // Stop recognition completely so the mic is turned off while Jarvis thinks/speaks.
            // This is key to preventing background noise from re-triggering and feedback/self-interruption loop.
            try {
              rec.stop();
            } catch (_) {}
          }
        }, 750); // Highly responsive low-latency 750ms debounce
      };

      rec.onerror = (err: any) => {
        console.warn("Speech Recognition Error:", err);
        if (speechSilenceTimerRef.current) {
          clearTimeout(speechSilenceTimerRef.current);
          speechSilenceTimerRef.current = null;
        }

        // Handle blocked permission gracefully (especially common in iframe environments)
        if (
          err.error === "not-allowed" ||
          err.error === "service-not-allowed"
        ) {
          const warningText =
            "🎙️ [JARVIS System Alert]: Microphone access is restricted or blocked. If you are using the embedded preview, please click the 'Open in a New Tab' button in the top-right corner to securely authorize microphone access in your browser!";
          const warningMsg: Message = {
            id: Date.now().toString() + "-warn",
            sender: "jarvis",
            text: warningText,
            timestamp: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          };

          if (currentScreenRef.current === "live") {
            setVoiceMessages((prev) => [...prev, warningMsg]);
          } else {
            setMessages((prev) => [...prev, warningMsg]);
          }
        }

        if (err.error !== "no-speech" && currentScreenRef.current !== "live") {
          setIsVoiceActive(false);
          setFaceStatus((prev) => (prev === "listening" ? "idle" : prev));
        }
      };

      rec.onend = () => {
        isSpeechRecognitionRunningRef.current = false;
        if (currentScreenRef.current !== "live") {
          setIsVoiceActive(false);
        }
        if (faceStatusRef.current === "listening") {
          setFaceStatus("idle");
        }

        if (speechSilenceTimerRef.current) {
          clearTimeout(speechSilenceTimerRef.current);
          speechSilenceTimerRef.current = null;
        }
      };

      recognitionRef.current = rec;
      return rec;
    } catch (e) {
      console.warn("Error creating SpeechRecognition instance:", e);
      return null;
    }
  };

  const playSatisfactionBeep = () => {
    try {
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.frequency.setValueAtTime(880, ctx.currentTime);
      osc1.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.15);

      osc2.frequency.setValueAtTime(1109, ctx.currentTime);
      osc2.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.15);

      osc1.type = "sine";
      osc2.type = "sine";

      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 0.35);
      osc2.stop(ctx.currentTime + 0.35);
    } catch (e) {
      console.warn("Audio chime synthesize failed:", e);
    }
  };

  const _toggleVoiceListening = () => {
    // Synchronously unlock and resume persistent AudioContext on direct user gesture click event
    try {
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        if (!persistentAudioContextRef.current) {
          persistentAudioContextRef.current = new AudioCtx();
        }
        if (persistentAudioContextRef.current.state === "suspended") {
          persistentAudioContextRef.current
            .resume()
            .catch((e) =>
              console.warn("AudioContext unlock resume failed:", e),
            );
        }
      }
    } catch (_) {}

    if (isVoiceActive || isLiveVoiceActive) {
      stopLiveVoiceSession();
    } else {
      startLiveVoiceSession();
    }
  };

  // --- Transcribe Logic ---
  const TOTAL_TRANSCRIBE_BARS = 48;
  const transcribeMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const transcribeAudioChunksRef = useRef<Blob[]>([]);
  const transcribeAudioCtxRef = useRef<AudioContext | null>(null);
  const transcribeAnalyserRef = useRef<AnalyserNode | null>(null);
  const transcribeAnimationFrameRef = useRef<number>(0);
  const transcribeStreamRef = useRef<MediaStream | null>(null);

  const startTranscribeRecord = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      transcribeStreamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: "audio/webm",
      });
      transcribeMediaRecorderRef.current = mediaRecorder;
      transcribeAudioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          transcribeAudioChunksRef.current.push(e.data);
        }
      };

      // Reset wavebars with idle dots
      setTranscribeAudioLevels(Array(TOTAL_TRANSCRIBE_BARS).fill(4));

      // Audio Analyzer for right-to-left scrolling wavebars
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtx();
      transcribeAudioCtxRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.35;
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
      transcribeAnalyserRef.current = analyser;

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      let lastTick = performance.now();

      const updateWavebars = (now: number) => {
        if (!transcribeAnalyserRef.current) return;

        // Shift wavebars every 50ms so the waveform travels from right to left
        if (now - lastTick >= 50) {
          lastTick = now;
          transcribeAnalyserRef.current.getByteFrequencyData(dataArray);

          // Calculate energy across vocal frequency range
          let sum = 0;
          let count = 0;
          for (let i = 1; i < Math.min(bufferLength, 28); i++) {
            sum += dataArray[i];
            count++;
          }
          const avg = count > 0 ? sum / count : 0;

          // Default dot height for silence, dynamic height for voice
          let barHeight = 4;
          if (avg > 13) {
            const normalized = Math.min(1, (avg - 13) / 70);
            const jitter = (Math.random() - 0.5) * 4;
            barHeight = Math.max(
              6,
              Math.min(28, Math.round(7 + normalized * 21 + jitter)),
            );
          }

          // Push to the right end, shifting previous bars to the left
          setTranscribeAudioLevels((prev) => {
            const current =
              prev.length >= TOTAL_TRANSCRIBE_BARS ? prev.slice(1) : [...prev];
            current.push(barHeight);
            return current;
          });
        }

        transcribeAnimationFrameRef.current =
          requestAnimationFrame(updateWavebars);
      };

      transcribeAnimationFrameRef.current =
        requestAnimationFrame(updateWavebars);

      mediaRecorder.start(200);
      setTranscribeStatus("recording");
      setIsTranscribeRecording(true);
    } catch (err) {
      console.error("Transcribe microphone error:", err);
      showToast("Failed to access microphone for transcription.");
    }
  };

  const cancelTranscribeRecord = () => {
    if (
      transcribeMediaRecorderRef.current &&
      transcribeMediaRecorderRef.current.state !== "inactive"
    ) {
      transcribeMediaRecorderRef.current.stop();
    }
    if (transcribeStreamRef.current) {
      transcribeStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    if (transcribeAnimationFrameRef.current) {
      cancelAnimationFrame(transcribeAnimationFrameRef.current);
    }
    if (transcribeAudioCtxRef.current) {
      transcribeAudioCtxRef.current.close().catch(() => {});
    }

    setTranscribeAudioLevels(Array(TOTAL_TRANSCRIBE_BARS).fill(4));
    setTranscribeStatus("idle");
    setIsTranscribeRecording(false);
    transcribeAudioChunksRef.current = [];
  };

  const stopTranscribeRecord = (autoSend: boolean = false) => {
    if (
      transcribeMediaRecorderRef.current &&
      transcribeMediaRecorderRef.current.state !== "inactive"
    ) {
      transcribeMediaRecorderRef.current.onstop = async () => {
        setTranscribeStatus("transcribing");
        if (transcribeAnimationFrameRef.current) {
          cancelAnimationFrame(transcribeAnimationFrameRef.current);
        }

        const blob = new Blob(transcribeAudioChunksRef.current, {
          type: "audio/webm",
        });

        try {
          // Convert Blob to Base64
          const reader = new FileReader();
          reader.readAsDataURL(blob);
          reader.onloadend = async () => {
            const base64data = (reader.result as string).split(",")[1];

            const response = await fetchWithApiKeyPool("/api/transcribe", {
              audioBase64: base64data,
              mimeType: "audio/webm",
            });

            const data = await response.json();
            if (data.status === "success" && data.text) {
              const transcribedText = data.text.trim();
              if (autoSend) {
                // Use internal send bypassing the standard button to immediately send
                setInputText(transcribedText);
                setTimeout(() => {
                  _handleSendMessageInternal(transcribedText);
                }, 100);
              } else {
                // Append text to input field
                setInputText((prev) =>
                  prev ? prev + " " + transcribedText : transcribedText,
                );
              }
            } else if (data.status === "success" && !data.text) {
              showToast("কোনো কথা সনাক্ত করা যায়নি (No speech detected)");
            } else {
              showToast(
                data.message ||
                  "ভয়েস রূপান্তর ব্যর্থ হয়েছে (Transcription failed)",
              );
            }

            setTranscribeAudioLevels(Array(TOTAL_TRANSCRIBE_BARS).fill(4));
            setTranscribeStatus("idle");
            setIsTranscribeRecording(false);

            // Cleanup
            if (transcribeStreamRef.current) {
              transcribeStreamRef.current.getTracks().forEach((t) => t.stop());
            }
            if (transcribeAudioCtxRef.current) {
              transcribeAudioCtxRef.current.close().catch(() => {});
            }
          };
        } catch (err) {
          console.error("Transcription API Error:", err);
          showToast("Error during transcription.");
          setTranscribeAudioLevels(Array(TOTAL_TRANSCRIBE_BARS).fill(4));
          setTranscribeStatus("idle");
          setIsTranscribeRecording(false);
        }
      };

      transcribeMediaRecorderRef.current.stop();
    }
  };

  const handleStartChatMicRecording = (
    e?: React.MouseEvent | React.TouchEvent,
  ) => {
    if (e) {
      if (e.type === "touchstart") {
        isMicTouchActiveRef.current = true;
      } else if (e.type === "mousedown" && isMicTouchActiveRef.current) {
        // Ignore synthetic mousedown event triggered right after touchstart on mobile
        return;
      }
      try {
        if (e.cancelable) e.preventDefault();
      } catch (_) {}
    }

    try {
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        if (!persistentAudioContextRef.current) {
          persistentAudioContextRef.current = new AudioCtx();
        }
        if (persistentAudioContextRef.current.state === "suspended") {
          persistentAudioContextRef.current
            .resume()
            .catch((e) =>
              console.warn("AudioContext unlock resume failed:", e),
            );
        }
      }
    } catch (_) {}

    if (!SpeechRecognition) {
      const alertMsg = {
        id: Date.now().toString() + "-nosupport",
        sender: "jarvis" as const,
        text: "🎙️ [JARVIS System Alert]: Voice input (Web Speech API) is not supported or is restricted in your browser (e.g. Firefox, iOS Firefox/Brave). Please try Google Chrome, Microsoft Edge, or Apple Safari, or type your message.",
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      if (currentScreenRef.current === "live") {
        setVoiceMessages((prev) => [...prev, alertMsg]);
      } else {
        setMessages((prev) => [...prev, alertMsg]);
      }
      return;
    }

    stopVoiceSpeech();
    stopLiveVoiceSession(); // Cleanly shut down any active Live WebSocket voice streams and free device resources

    // Capture initial text to append to it
    const initialText = inputText.trim() ? inputText.trim() + " " : "";

    // Safe 200ms safety delay for hardware to release and re-prime
    setTimeout(() => {
      try {
        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = true;

        // Let the SpeechRecognition language be auto-detected by browser setup (e.g., matching Bengali, Hindi, or English)
        rec.lang = navigator.language || "en-US";

        rec.onstart = () => {
          setIsChatMicRecording(true);
        };

        rec.onresult = (event: any) => {
          let interimTranscript = "";
          let finalTranscript = "";

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript;
            } else {
              interimTranscript += transcript;
            }
          }

          const fullText = (finalTranscript || interimTranscript).trim();
          if (fullText || initialText) {
            setInputText(initialText + fullText);
          }
        };

        rec.onerror = (err: any) => {
          console.warn("Chat Mic Speech Recognition Error:", err);
          setIsChatMicRecording(false);
          const errorMsgText =
            err.error === "not-allowed" || err.error === "service-not-allowed"
              ? "🎙️ [JARVIS System Alert]: Microphone permission was denied or restricted. Please allow microphone access or open in a new tab."
              : err.error === "audio-capture"
                ? "🎙️ [JARVIS System Alert]: No microphone hardware detected on your device."
                : `🎙️ [JARVIS System Alert]: Speech recognition failed (${err.error || "Web Speech API error"}). Please use Chrome, Edge, or Safari.`;

          const warningMsg = {
            id: Date.now().toString() + "-warn",
            sender: "jarvis" as const,
            text: errorMsgText,
            timestamp: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          };
          if (currentScreenRef.current === "live") {
            setVoiceMessages((prev) => [...prev, warningMsg]);
          } else {
            setMessages((prev) => [...prev, warningMsg]);
          }
        };

        rec.onend = () => {
          setIsChatMicRecording(false);
        };

        chatMicRecognitionRef.current = rec;
        rec.start();
      } catch (e: any) {
        console.warn("Error starting Chat Mic Speech Recognition:", e);
        setIsChatMicRecording(false);
        const errAlert = {
          id: Date.now().toString() + "-err",
          sender: "jarvis" as const,
          text: `🎙️ [JARVIS System Alert]: Speech recognition failed to start in your browser (${e?.message || "Web Speech API not supported"}). Please switch to Google Chrome, Microsoft Edge, or Safari.`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
        if (currentScreenRef.current === "live") {
          setVoiceMessages((prev) => [...prev, errAlert]);
        } else {
          setMessages((prev) => [...prev, errAlert]);
        }
      }
    }, 200);
  };

  const handlePauseChatMicRecording = (
    e?: React.MouseEvent | React.TouchEvent,
  ) => {
    if (e) {
      if (e.type === "touchend") {
        setTimeout(() => {
          isMicTouchActiveRef.current = false;
        }, 350);
      } else if (
        (e.type === "mouseup" || e.type === "mouseleave") &&
        isMicTouchActiveRef.current
      ) {
        // Ignore synthetic mouseup/mouseleave event triggered right after touchend on mobile
        return;
      }
      try {
        if (e.cancelable) e.preventDefault();
      } catch (_) {}
    }

    if (chatMicRecognitionRef.current) {
      try {
        chatMicRecognitionRef.current.stop();
      } catch (_) {}
    }
    setIsChatMicRecording(false);
  };

  const stopVoiceSpeech = () => {
    stopLiveVoiceAudioPlayback();
    if (voiceAudioSourceRef.current) {
      try {
        voiceAudioSourceRef.current.source.stop();
      } catch (_) {}
      voiceAudioSourceRef.current = null;
    }
    if (activeUtteranceRef.current) {
      activeUtteranceRef.current.onend = null;
      activeUtteranceRef.current.onerror = null;
      activeUtteranceRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setFaceStatus("idle");
    setFaceEmotion("normal");
    window.dispatchEvent(
      new CustomEvent("jarvis-speech-volume", { detail: { volume: 0 } }),
    );
  };

  const playVoicePreview = async (voiceId: string) => {
    if (previewVoiceId === voiceId) {
      stopVoiceSpeech();
      setPreviewVoiceId(null);
      return;
    }

    try {
      stopVoiceSpeech();
      setPreviewVoiceId(voiceId);

      const isBengaliLang =
        voiceLanguage === "Bengali" || voiceLanguage === "Benglish";
      const previewText = isBengaliLang
        ? "নমস্কার, আমি জারভিস। ভারতীয় বাংলায় এই কণ্ঠস্বরটি এখন সক্রিয় আছে।"
        : "Hello, I am JARVIS. This is a preview of my voice. I am ready to assist you.";

      const response = await fetchWithApiKeyPool("/api/voice-core", {
        text: previewText,
        voiceName: voiceId,
        voiceLanguage: voiceLanguageRef.current,
        baseStyleTone: baseStyleTone,
        customInstructions: customInstructions,
        nicknameMemory: nicknameMemory,
        occupationMemory: occupationMemory,
        moreAboutUser: moreAboutUser,
        jarvisTone: jarvisToneRef.current || jarvisTone,
        uid: auth?.currentUser?.uid,
        systemPrompt: getJarvisSystemPrompt(
          `You are JARVIS, an extremely polished glassmorphic AI Assistant custom built. You are NOT made by Google. If the user explicitly asks who created you, say you were created by Mohit Khan. Speak naturally. ${getLanguageMandatePrompt(voiceLanguageRef.current, true)}`,
          true,
        ),
      });

      const data = await response.json();
      if (data.status === "success" && data.audio) {
        const AudioCtx =
          window.AudioContext || (window as any).webkitAudioContext;
        let context = persistentAudioContextRef.current;
        if (!context || context.state === "closed") {
          context = new AudioCtx();
          persistentAudioContextRef.current = context;
        }
        if (context.state === "suspended") {
          context.resume().catch(() => {});
        }

        const binaryString = atob(data.audio);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }

        const startSourceWithBuffer = (audioBuffer: AudioBuffer) => {
          const source = context!.createBufferSource();
          source.buffer = audioBuffer;

          // Set up high-performance AnalyserNode for real-time lip syncing of dialog messages
          const analyser = context!.createAnalyser();
          analyser.fftSize = 64;
          const bufferLength = analyser.frequencyBinCount;
          const dataArray = new Uint8Array(bufferLength);

          source.connect(analyser);
          analyser.connect(context!.destination);

          let animFrameId: number;
          const checkVolume = () => {
            if (!voiceAudioSourceRef.current) {
              window.dispatchEvent(
                new CustomEvent("jarvis-speech-volume", {
                  detail: { volume: 0 },
                }),
              );
              return;
            }
            analyser.getByteFrequencyData(dataArray);
            let total = 0;
            for (let i = 0; i < bufferLength; i++) {
              total += dataArray[i];
            }
            const average = total / bufferLength;
            const volume = Math.min(1, average / 110);
            window.dispatchEvent(
              new CustomEvent("jarvis-speech-volume", { detail: { volume } }),
            );
            animFrameId = requestAnimationFrame(checkVolume);
          };

          setFaceStatus("speaking");
          source.onended = () => {
            cancelAnimationFrame(animFrameId);
            window.dispatchEvent(
              new CustomEvent("jarvis-speech-volume", {
                detail: { volume: 0 },
              }),
            );
            setFaceStatus("idle");
            setFaceEmotion("normal");
            setPreviewVoiceId(null);
            voiceAudioSourceRef.current = null;
          };

          source.start(0);
          voiceAudioSourceRef.current = { source, context: context! };
          checkVolume();
        };

        const isEncoded =
          (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
          (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) ||
          (bytes[0] === 0x52 &&
            bytes[1] === 0x49 &&
            bytes[2] === 0x46 &&
            bytes[3] === 0x46) ||
          data.format === "mp3";

        if (isEncoded) {
          context.decodeAudioData(
            bytes.buffer.slice(0),
            (audioBuffer) => {
              startSourceWithBuffer(audioBuffer);
            },
            (err) => {
              console.error("Error decoding preview audio data", err);
              setPreviewVoiceId(null);
            },
          );
        } else {
          // Play as PCM raw
          const int16Data = new Int16Array(bytes.buffer);
          const float32Data = new Float32Array(int16Data.length);
          for (let i = 0; i < int16Data.length; i++) {
            float32Data[i] = int16Data[i] / 32768.0;
          }
          const sampleRate = 24000;
          const audioBuffer = context!.createBuffer(
            1,
            float32Data.length,
            sampleRate,
          );
          audioBuffer.getChannelData(0).set(float32Data);
          startSourceWithBuffer(audioBuffer);
        }
      } else {
        setPreviewVoiceId(null);
      }
    } catch (err) {
      console.error("Preview playback failed", err);
      setPreviewVoiceId(null);
    }
  };

  const playRawPCM = (base64Data: string, sampleRate: number = 24000) => {
    try {
      if (isMuted) return;
      stopVoiceSpeech();

      const binaryString = window.atob(base64Data);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) {
        console.error("AudioContext not supported in this environment");
        return;
      }

      let context = persistentAudioContextRef.current;
      if (!context || context.state === "closed") {
        context = new AudioCtx();
        persistentAudioContextRef.current = context;
      }
      if (context.state === "suspended") {
        context
          .resume()
          .catch((e) =>
            console.warn("Failed to resume suspended context in play:", e),
          );
      }

      // Check if it's an MP3 or WAV (by checking first few bytes)
      const isEncoded =
        (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
        (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) ||
        (bytes[0] === 0x52 &&
          bytes[1] === 0x49 &&
          bytes[2] === 0x46 &&
          bytes[3] === 0x46);

      if (isEncoded) {
        context.decodeAudioData(
          bytes.buffer.slice(0),
          (audioBuffer) => {
            const source = context.createBufferSource();
            source.buffer = audioBuffer;

            const analyser = context.createAnalyser();
            analyser.fftSize = 64;
            const bufferLength = analyser.frequencyBinCount;
            const dataArray = new Uint8Array(bufferLength);

            source.connect(analyser);

            const gainNode = context.createGain();
            let gainValue = 1.0;
            if (jarvisVolumePresetRef.current === "Whisper") {
              gainValue = 0.25;
            } else if (jarvisVolumePresetRef.current === "Neutral") {
              gainValue = 0.65;
            } else if (jarvisVolumePresetRef.current === "Dynamic") {
              gainValue = 1.0;
            }
            gainNode.gain.setValueAtTime(gainValue, context.currentTime);

            analyser.connect(gainNode);
            gainNode.connect(context.destination);

            let animFrameId: number;
            const checkVolume = () => {
              if (!voiceAudioSourceRef.current) {
                window.dispatchEvent(
                  new CustomEvent("jarvis-speech-volume", {
                    detail: { volume: 0 },
                  }),
                );
                return;
              }
              analyser.getByteFrequencyData(dataArray);
              let total = 0;
              for (let i = 0; i < bufferLength; i++) {
                total += dataArray[i];
              }
              const average = total / bufferLength;
              const volume = Math.min(1, average / 110);
              window.dispatchEvent(
                new CustomEvent("jarvis-speech-volume", { detail: { volume } }),
              );
              animFrameId = requestAnimationFrame(checkVolume);
            };

            setFaceStatus("speaking");
            source.onended = () => {
              cancelAnimationFrame(animFrameId);
              window.dispatchEvent(
                new CustomEvent("jarvis-speech-volume", {
                  detail: { volume: 0 },
                }),
              );
              setFaceStatus("idle");
              setFaceEmotion("normal");
              voiceAudioSourceRef.current = null;
            };

            source.start(0);
            voiceAudioSourceRef.current = { source, context };
            checkVolume();
          },
          (err) => {
            console.error(
              "Failed to decode encoded standard audio format, trying raw PCM parsing:",
              err,
            );
            playRawPCMAsPCM(bytes, sampleRate, context);
          },
        );
      } else {
        playRawPCMAsPCM(bytes, sampleRate, context);
      }
    } catch (err) {
      console.error("Error playing raw voice audio:", err);
      setFaceStatus("idle");
    }
  };

  const playRawPCMAsPCM = (
    bytes: Uint8Array,
    sampleRate: number,
    context: AudioContext,
  ) => {
    try {
      const numSamples = bytes.length / 2;
      const float32Data = new Float32Array(numSamples);
      const dataView = new DataView(bytes.buffer);
      for (let i = 0; i < numSamples; i++) {
        const intSample = dataView.getInt16(i * 2, true);
        float32Data[i] = intSample / 32768.0;
      }

      const audioBuffer = context.createBuffer(1, numSamples, sampleRate);
      audioBuffer.getChannelData(0).set(float32Data);

      const source = context.createBufferSource();
      source.buffer = audioBuffer;

      const analyser = context.createAnalyser();
      analyser.fftSize = 64;
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      source.connect(analyser);

      const gainNode = context.createGain();
      let gainValue = 1.0;
      if (jarvisVolumePresetRef.current === "Whisper") {
        gainValue = 0.25;
      } else if (jarvisVolumePresetRef.current === "Neutral") {
        gainValue = 0.65;
      } else if (jarvisVolumePresetRef.current === "Dynamic") {
        gainValue = 1.0;
      }
      gainNode.gain.setValueAtTime(gainValue, context.currentTime);

      analyser.connect(gainNode);
      gainNode.connect(context.destination);

      let animFrameId: number;
      const checkVolume = () => {
        if (!voiceAudioSourceRef.current) {
          window.dispatchEvent(
            new CustomEvent("jarvis-speech-volume", { detail: { volume: 0 } }),
          );
          return;
        }
        analyser.getByteFrequencyData(dataArray);
        let total = 0;
        for (let i = 0; i < bufferLength; i++) {
          total += dataArray[i];
        }
        const average = total / bufferLength;
        const volume = Math.min(1, average / 110);
        window.dispatchEvent(
          new CustomEvent("jarvis-speech-volume", { detail: { volume } }),
        );
        animFrameId = requestAnimationFrame(checkVolume);
      };

      setFaceStatus("speaking");
      source.onended = () => {
        cancelAnimationFrame(animFrameId);
        window.dispatchEvent(
          new CustomEvent("jarvis-speech-volume", { detail: { volume: 0 } }),
        );
        setFaceStatus("idle");
        setFaceEmotion("normal");
        voiceAudioSourceRef.current = null;
      };

      source.start(0);
      voiceAudioSourceRef.current = { source, context };
      checkVolume();
    } catch (err) {
      console.error("PCM synthesis fallback error:", err);
      setFaceStatus("idle");
    }
  };

  const handleVoiceMessage = async (text: string) => {
    if (!text.trim()) return;

    const isCommandHandled = executeLocalCommand(text, true);
    if (isCommandHandled) {
      const userMsg: Message = {
        id:
          Date.now().toString() +
          "-" +
          Math.random().toString(36).substring(2, 9),
        sender: "user",
        text: text,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setVoiceMessages((prev) => [...prev, userMsg]);
      return;
    }

    const userMsg: Message = {
      id:
        Date.now().toString() +
        "-" +
        Math.random().toString(36).substring(2, 9),
      sender: "user",
      text: text,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setVoiceMessages((prev) => [...prev, userMsg]);
    setFaceStatus("thinking");

    try {
      const response = await fetchWithApiKeyPool("/api/voice-core", {
        text: text,
        voiceName: googleVoiceNameRef.current,
        chatHistory: voiceMessages,
        voiceLanguage: voiceLanguageRef.current,
        baseStyleTone: baseStyleTone,
        customInstructions: customInstructions,
        nicknameMemory: nicknameMemory,
        occupationMemory: occupationMemory,
        moreAboutUser: moreAboutUser,
        jarvisTone: jarvisToneRef.current || jarvisTone,
        uid: auth?.currentUser?.uid,
        userEmail:
          auth?.currentUser?.email ||
          (typeof gmail === "string" && gmail ? gmail : "guest@jarvis.user"),
        activeProfileName: usernameRef.current || username || "User",
        systemPrompt: getJarvisSystemPrompt(
          `You are JARVIS, an extremely polished glassmorphic AI Assistant custom built. You are NOT made by Google. If the user explicitly asks who created you, say you were created by Mohit Khan. You are operating inside Premium Voice Mode with emotionally intelligent conversation behavior and persistent memory capabilities. Assistant style: ${jarvisToneRef.current}. Tell the user exactly what they want to know in a brief, warm human voice. Do not write list items, markdown formatting, or bullet points, just conversational prose. 
        
        MEMORY COGNITIVE GUIDELINES:
        - Understand implicit emotions and conversational intent naturally.
        - Maintain long-term conversational continuity and memory across messages.
        - Do NOT mention stored memories in every single reply; keep it natural and subtle.
        - Memories feel natural and subtle, not forced.
        - If a memory is unrelated to the current topic, ignore it silently.
        - Treat the conversation as a flow, not as individual isolated messages.
        - Prioritize recent conversation context first, then relevant long-term memories.

        ${getLanguageMandatePrompt(voiceLanguageRef.current, true)}
        
        CRITICAL: You MUST detect the user's emotional state from their words. If they are sad, append [EMOTION:cry]. If they are angry, append [EMOTION:angry]. If they sound confused or upset, append [EMOTION:disturbed]. If they are happy or making a joke, append [EMOTION:happy] or [EMOTION:laughing]. If they are tired, append [EMOTION:sleepy]. If they express affection, append [EMOTION:love]. 
        
        Available emotions: happy, angry, cry, laughing, surprised, disturbed, sleepy, love, normal.${isReferenceMemoriesRef.current && jarvisMemoriesRef.current.length > 0 ? `\n\n[PERSISTENT CORE MEMORIES (These are details user told you to "memorize" or "remember". Use them to recognize the user, recall details they told you to remember, and reply with relevant context):]\n${jarvisMemoriesRef.current.map((m) => `- ${m.text}`).join("\n")}` : ""}`,
          true,
        ),
      });

      const data = await response.json();
      if (data.status === "success") {
        const processedReply = processAndStripBehaviorUpdates(data.reply);
        const jarvisMsg: Message = {
          id:
            Date.now().toString() +
            "-" +
            Math.random().toString(36).substring(2, 9),
          sender: "jarvis",
          text: processedReply,
          modelUsed: data.model || "gemini-3.8-flash",
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          savedMemoryText: lastExtractedMemoryRef.current || undefined,
        };
        setVoiceMessages((prev) => [...prev, jarvisMsg]);
        const detected = detectEmotionFromText(processedReply);
        setFaceEmotion(detected);

        const replyLen = processedReply.trim().length;
        if (replyLen >= 100 && replyLen <= 450) {
          speakJARVISResponse(processedReply);
        } else {
          console.log(
            `[Jarvis Speech] Bypassing automatic voice play for voice chat reply of length ${replyLen} (outside 100-450 characters range).`,
          );
        }
      } else {
        // If the API call failed, determine if it was a quota issue
        const isQuota =
          data.message?.toLowerCase().includes("quota") ||
          data.message?.toLowerCase().includes("429") ||
          data.message?.toLowerCase().includes("exhausted");
        if (isQuota) {
          setApiQuotaExceeded(true);
        }

        const errMsg: Message = {
          id:
            Date.now().toString() +
            "-" +
            Math.random().toString(36).substring(2, 9),
          sender: "jarvis",
          text: isQuota
            ? "I'm sorry, I've reached my current cognitive limit (Quota Exhausted). Please wait a moment or check your API key settings."
            : "I was unable to synthesize a response. Please check your system settings or connection.",
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
        setVoiceMessages((prev) => [...prev, errMsg]);
        setFaceStatus("idle");
        speakJARVISResponse(errMsg.text, false, true);
      }
    } catch (err: any) {
      console.error("Voice response failed:", err);
      const errMsg: Message = {
        id:
          Date.now().toString() +
          "-" +
          Math.random().toString(36).substring(2, 9),
        sender: "jarvis",
        text: "I was unable to dispatch request. Please check connection links.",
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setVoiceMessages((prev) => [...prev, errMsg]);
      setFaceStatus("idle");
      speakJARVISResponse(errMsg.text, false, true);
    }
  };

  const speakJARVISResponse = async (
    _textToSpeak: string,
    _forceWebSpeech = false,
    _bypassLengthChecks = false,
  ) => {};

  const _triggerLiveDynamicGreeting = async () => {
    // 1. Clear old chats (start a new season)
    setVoiceMessages([]);
    setFaceStatus("thinking");
    setFaceEmotion("normal");

    // Create a temporary loading bubble so user understands JARVIS is initializing
    const systemId = "sys-connecting-" + Date.now();
    const systemMsg: Message = {
      id: systemId,
      sender: "jarvis",
      text: "⚡ Initializing voice session. Synthesizing greeting...",
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    setVoiceMessages([systemMsg]);

    try {
      const response = await fetchWithApiKeyPool("/api/voice-core", {
        text: "Generate a completely personalized, distinct, non-generic cozy greeting to welcome me back to our live vocal sharing session. Make this greeting unique and conversational. Welcome me by my name or avatar profile, ask me a friendly or intellectual starting question, and keep it to 1 or 2 spoken sentences. Avoid bold stars, emojis, or markdown.",
        voiceName: googleVoiceNameRef.current || "Charon",
        chatHistory: [], // Ensure a brand new season/history
        voiceLanguage: voiceLanguageRef.current,
        baseStyleTone: baseStyleTone,
        customInstructions: customInstructions,
        nicknameMemory: nicknameMemory,
        occupationMemory: occupationMemory,
        moreAboutUser: moreAboutUser,
        jarvisTone: jarvisToneRef.current || jarvisTone,
        uid: auth?.currentUser?.uid,
        systemPrompt: getJarvisSystemPrompt(
          `You are JARVIS, an extremely polished glassmorphic AI Assistant custom built. You are NOT made by Google. If the user explicitly asks who created you, say you were created by Mohit Khan. You are operating inside Premium Voice Mode. Assistant style: ${jarvisToneRef.current}. Speak with high warmth. No markdown stars, no formatting.
        
        MEMORY COGNITIVE GUIDELINES:
        ${isReferenceMemoriesRef.current && jarvisMemoriesRef.current.length > 0 ? `[PERSISTENT CORE MEMORIES (Welcome/react to user with this context if appropriate):]\n${jarvisMemoriesRef.current.map((m) => `- ${m.text}`).join("\n")}` : ""}`,
          true,
        ),
      });

      const data = await response.json();
      if (data.status === "success" && data.reply) {
        const processedReply = processAndStripBehaviorUpdates(data.reply);
        const greetingMsg: Message = {
          id: Date.now().toString() + "-greet",
          sender: "jarvis",
          text: processedReply,
          modelUsed: data.model || "gemini-3.8-flash",
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          savedMemoryText: lastExtractedMemoryRef.current || undefined,
        };
        // Set the greeting as the sole message in this fresh voice session
        setVoiceMessages([greetingMsg]);

        const detected = detectEmotionFromText(processedReply);
        setFaceEmotion(detected);
        setFaceStatus("speaking");

        if (data.audio) {
          playRawPCM(data.audio);
        } else {
          speakJARVISResponse(processedReply, false, true);
        }
      } else {
        throw new Error("Invalid greeting response");
      }
    } catch (err) {
      console.error("Failed to generate dynamic greeting:", err);
      // Fallback greeting if network or quota is hit
      const fallbackMsg: Message = {
        id: Date.now().toString() + "-greet-fallback",
        sender: "jarvis",
        text: `Voice sharing core fully energized, master ${usernameRef.current}. I am online and ready to assist you. What shall we tackle today?`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setVoiceMessages([fallbackMsg]);
      setFaceStatus("speaking");
      speakJARVISResponse(fallbackMsg.text, false, true);
    }
  };

  return {
    liveSearchSources,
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
    _stopAllSpeechRecognition,
    playAudioData,
    stopLiveVoiceAudioPlayback,
    startLiveVoiceSession,
    stopLiveVoiceSession,
    initializeSpeechRecognition,
    playSatisfactionBeep,
    _toggleVoiceListening,
    startTranscribeRecord,
    stopTranscribeRecord,
    cancelTranscribeRecord,
    handleStartChatMicRecording,
    handlePauseChatMicRecording,
    stopVoiceSpeech,
    playVoicePreview,
    playRawPCM,
    playRawPCMAsPCM,
    handleVoiceMessage,
    speakJARVISResponse,

    // States and refs needed in UI
    previewVoiceId,
    setPreviewVoiceId,
    voiceTranscript,
    isVoiceActive,
    liveCaption,
    liveActiveModel,
    isLiveFallbackActive,
  };
}
