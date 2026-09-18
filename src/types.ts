export interface Message {
  id: string;
  sender: "user" | "jarvis";
  text: string;
  attachment?: string;
  attachmentType?: string;
  driveLink?: string;
  isDriveSynced?: boolean;
  modelUsed?: string;
  timestamp: string;
  createdAt?: number;
  emotion?: string;
  automationType?: "send-message" | "check-emails" | "automation-task";
  automationPayload?: any;
  generationType?: "image" | "video" | "canvas";
  generationStatus?: "generating" | "success";
  generationPrompt?: string;
  generationStyle?: string;
  generationResultUrl?: string;
  videoDuration?: string;
  videoMotion?: string;
  canvasTab?: "coding" | "writing" | "slides" | "export";
  canvasCodeText?: string;
  canvasWritingText?: string;
  canvasSlides?: Array<{ title: string; bullets: string[] }>;
  savedMemoryText?: string;
}

export interface ChatHistoryItem {
  id: string;
  text: string;
  messages?: Message[];
  isPinned?: boolean;
  timestamp?: number;
  actualTs?: number;
}


