export const MODELS = {
  lightning: "gemini-3.5-flash-lite",
  lightningAlt: "gemini-3.1-flash-lite",
  core: "gemini-3.8-flash",
  coreAlt: "gemini-3.6-flash",
  expert: "gemini-3.8-flash",           // used with HIGH thinking
  live: "gemini-3.8-live",
  liveFallback: "gemini-3.1-flash-live-preview",
  transcribe: "gemini-3.5-transcribe",
  image: "gemini-nano-banana-2.1",
  imageLite: "gemini-3.1-flash-lite-image",
} as const;

export const CHAT_FALLBACKS = {
  lightning: [MODELS.lightning, MODELS.lightningAlt],
  core: [MODELS.core, MODELS.coreAlt],
  expert: [MODELS.expert, MODELS.coreAlt],
};

export const LEGACY_MODEL_MAP: Record<string, string> = {
  "gemini-2.5-flash": MODELS.core,
  "gemini-2.5-flash-lite": MODELS.lightning,
  "gemini-2.5-pro": MODELS.expert,
  "gemini-3.1-pro-preview": MODELS.expert,
  "gemini-3.1-pro": MODELS.expert,
  "gemini-3.7-flash": MODELS.core,
  "gemini-3.5-flash": MODELS.coreAlt,
  "gemini-3-flash-preview": MODELS.core,
  "gemini-3.1-flash-image": MODELS.image,
};

export function resolveModelId(id: string): string {
  if (LEGACY_MODEL_MAP[id]) return LEGACY_MODEL_MAP[id];
  if (id.startsWith("gemini-2.5")) return MODELS.core;
  return id;
}

export function supportsThinkingConfig(id: string): boolean {
  return id.startsWith("gemini-3");
}

export type ThinkingModeKey = "Lightning" | "Core" | "Expert";
export type ThinkingLevelChoice = "low" | "medium" | "high";

export const DEFAULT_THINKING_LEVELS: Record<ThinkingModeKey, ThinkingLevelChoice> = {
  Lightning: "low",
  Core: "low",
  Expert: "medium",
};

export function getModeThinkingKey(mode?: string): ThinkingModeKey {
  const norm = (mode || "").trim();
  if (norm.includes("Lightning") || norm.includes("Ultra Flash")) return "Lightning";
  if (norm.includes("Expert") || norm.includes("Deep Research")) return "Expert";
  return "Core";
}

export function getDefaultThinkingLevel(mode?: string): ThinkingLevelChoice {
  const key = getModeThinkingKey(mode);
  return DEFAULT_THINKING_LEVELS[key];
}

