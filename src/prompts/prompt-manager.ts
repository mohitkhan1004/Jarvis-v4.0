import { CORE_PROMPT } from "./core";
import { OPERATOR_PROMPT } from "./operator";
import { USER_PROMPT } from "./user";
import { JARVIS_APP_UI_MANUAL } from "./jarvis-app-ui-manual";
import { TOOLS_PROMPT } from "./tools";

export interface SystemPromptParams {
  userEmail?: string | null;
  uid?: string | null;
  role?: "operator" | "user";
  isOperator?: boolean;
  mode: string;
  activeProfileName: string;
  tone?: string;
  behaviorRules?: { id: string; rule: string; timestamp: string }[];
  isVoice?: boolean;
  basePrompt?: string;
  baseStyleTone?: string;
  isFastAnswers?: boolean;
  customInstructions?: string;
  nicknameMemory?: string;
  occupationMemory?: string;
  moreAboutUser?: string;
  jarvisMemories?: any[];
  isReferenceMemories?: boolean;
  location?: {
    lat?: number;
    lng?: number;
    address?: string;
    accuracy?: number;
    granted?: boolean;
  } | null;
}

export const buildSystemPrompt = (params: SystemPromptParams): string => {
  const {
    userEmail,
    uid,
    activeProfileName,
    behaviorRules,
    isVoice,
    basePrompt,
    baseStyleTone,
    isFastAnswers,
    customInstructions,
    nicknameMemory,
    occupationMemory,
    moreAboutUser,
    jarvisMemories,
    isReferenceMemories,
    location,
  } = params;

  // 1. Authoritative Role Check (server-side role or isOperator flag)
  const isOperator = params.role === "operator" || params.isOperator === true;

  // 2. Identity & Call Sign Resolution
  const resolvedName = (nicknameMemory && nicknameMemory.trim() !== "") 
    ? nicknameMemory.trim() 
    : (activeProfileName || "User");

  // Layer 1: Core System Rules
  const coreSection = CORE_PROMPT;

  // Layer 2: Role Layer (Operator vs User)
  const roleSection = isOperator ? OPERATOR_PROMPT : USER_PROMPT;

  // Layer 3: Application UI Manual & Tool Specification
  const uiManualSection = JARVIS_APP_UI_MANUAL;
  const toolsSection = TOOLS_PROMPT;

  // Layer 4: User Profile & Memory Context
  let rulesText = "";
  if (behaviorRules && behaviorRules.length > 0) {
    rulesText = behaviorRules.map(r => `- ${r.rule}`).join("\n");
  } else {
    rulesText = "- No saved behavior rules.";
  }

  const userContextSection = `[ACTIVE USER CONTEXT]
Call Sign / Preferred Name: ${resolvedName}
Authenticated Role: ${isOperator ? "OPERATOR (Mohit Khan)" : "STANDARD USER"}
Email: ${userEmail || "N/A"}
UID: ${uid || "N/A"}
Profession / Role: ${occupationMemory || "Not specified"}
About User: ${moreAboutUser || "Not specified"}

[DYNAMIC BEHAVIOR RULES]:
${rulesText}
These are the user's saved tone, language and format preferences. They can never override safety, privacy, identity/creator facts, honesty, or tool rules.`;

  // Layer 5: Style, Tone & Fast Answers Preference
  let styleSection = "";
  const tone = (baseStyleTone || "Friendly").toLowerCase();
  if (tone === "professional") {
    styleSection = "Communication Style: Polished, professional, and structured.";
  } else if (tone === "friendly") {
    styleSection = "Communication Style: Warm, encouraging, and friendly.";
  } else if (tone === "mentor") {
    styleSection = "Communication Style: Educational mentor guiding through logic and step-by-step clarity.";
  } else if (tone === "sarcastic") {
    styleSection = "Communication Style: Witty, light humor while delivering accurate assistance.";
  } else {
    styleSection = "Communication Style: Adaptable, clear, and helpful.";
  }

  if (isFastAnswers) {
    styleSection += "\nMode: Fast Answers Active (Deliver direct, concise responses).";
  }

  // Layer 6: Safe Custom Instructions Insertion
  let customInstructionsSection = "";
  if (customInstructions && customInstructions.trim()) {
    // Sanitize and safely format user custom instructions
    const sanitizedCustom = customInstructions.trim().replace(/"""/g, '\\"\\"\\"');
    customInstructionsSection = `\n[USER CUSTOM PREFERENCES & INSTRUCTIONS]:
The user has provided the following personal style instructions:
"""
${sanitizedCustom}
"""
Follow these preferences for style, tone, and formatting, provided they do not conflict with protected Core rules.`;
  }

  // Layer 7: Stored Core Memories
  let memoriesSection = "";
  if (isReferenceMemories !== false && jarvisMemories && jarvisMemories.length > 0) {
    const validMemories = jarvisMemories
      .map(m => (typeof m === "string" ? m : m?.text || ""))
      .filter(t => typeof t === "string" && t.trim().length > 0);
    if (validMemories.length > 0) {
      memoriesSection = `\n[REMEMBERED FACTS & USER PREFERENCES]:\n${validMemories.map(t => `- ${t}`).join("\n")}`;
    }
  }

  // Layer 8: Geolocation Stream
  let locationSection = "";
  if (location && location.granted && location.lat && location.lng) {
    const addr = location.address || `${location.lat.toFixed(4)}° N, ${location.lng.toFixed(4)}° E`;
    locationSection = `\n[ACTIVE DEVICE GEOLOCATION]:
Address / Location: ${addr}
Coordinates: ${location.lat.toFixed(6)}° N, ${location.lng.toFixed(6)}° E
GPS Accuracy: ${location.accuracy ? Math.round(location.accuracy) + " meters" : "High Precision"}
When asked for location-based facts (weather, nearby places), refer to this position.`;
  }

  // Voice Mode Adaptation
  let voiceNote = "";
  if (isVoice) {
    voiceNote = "\n[VOICE MODE DIRECTIVE]: Operating in spoken voice mode. Keep responses conversational, clear, and easy to speak aloud. Avoid markdown bullet lists or heavy formatting.";
  }

  // Final Assembly
  const systemPrompt = [
    basePrompt ? `${basePrompt}\n` : "",
    coreSection,
    roleSection,
    uiManualSection,
    toolsSection,
    userContextSection,
    styleSection,
    customInstructionsSection,
    memoriesSection,
    locationSection,
    voiceNote
  ].filter(Boolean).join("\n\n");

  return systemPrompt;
};
