export interface ExtractedSource {
  id: string;
  label: string;
  url: string;
  engine?: string;
  domain?: string;
  faviconUrl?: string;
}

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
  isLiveTranscript?: boolean;
  sources?: ExtractedSource[];
  searchQueries?: string[];
  generatedFile?: {
    id: string;
    format: "pdf";
    title: string;
    content: string;
    createdAt: number;
  };
}

export interface ChatHistoryItem {
  id: string;
  text: string;
  messages?: Message[];
  isPinned?: boolean;
  timestamp?: number;
  actualTs?: number;
}

export interface ScheduledTask {
  id: string;
  title: string;
  targetTime?: string;
  dueTimestamp?: number;
  expiresAt: number;
  createdAt: number;
  status: "pending" | "completed" | "expired";
}

export interface AuthorizedUser {
  id: string; // document id (usually sanitized email or uid)
  email: string;
  name?: string;
  role: "admin" | "user";
  status: "active" | "revoked";
  approvedAt?: string;
  addedBy?: string;
  notes?: string;
  createdAt: string;
  lastActiveAt?: string;
}

export interface AccessRequest {
  id: string; // document id (user email lowercase or uid)
  email: string;
  name: string;
  requestedAt: string;
  status: "pending" | "approved" | "rejected";
  note?: string;
}

export type ConnectorCategory = "Google Suite" | "Productivity" | "Developer" | "Media & Info";

export interface ConnectorItem {
  id: string;
  name: string;
  category: ConnectorCategory;
  description: string;
  iconName: string;
  badge?: string;
  authType: "oauth-google" | "api-key" | "webhook" | "free-public";
  connected: boolean;
  connectedAccount?: string;
  connectedAt?: string;
  configValue?: string; // e.g. token or webhook url (masked/sanitized)
  capabilities: string[];
  docsHint?: string;
}



