import { ScheduledTask } from "../types";

export interface ParsedScheduleIntent {
  title: string;
  targetTime: string;
  estimatedHours: number;
}

/**
 * Checks if the user message contains an upcoming schedule, reminder, or ephemeral task intent.
 * Supports both Bengali (ভারতীয় বাংলা/বাংলাদেশি বাংলা) and English phrasing.
 */
export function detectSchedulingIntent(text: string): ParsedScheduleIntent | null {
  if (!text || typeof text !== "string") return null;
  const raw = text.trim();
  const lower = raw.toLowerCase();

  // Explicit scheduling keywords / time anchors
  const bengaliTimeAnchors = [
    "কালকে", "আগামীকাল", "কাল", "পরশু", "তরশু",
    "সকাল", "দুপুর", "বিকাল", "বিকেল", "সন্ধ্যা", "রাত",
    "সাতটা", "আটটা", "নয়টা", "দশটা", "এগারোটা", "বারোটা", "একটা", "দুটো", "তিনটে", "চারটে", "পাঁচটা", "ছটা",
    "৭টা", "৮টা", "৯টা", "১০টা", "১১টা", "১২টা", "১টা", "২টা", "৩টা", "৪টা", "৫টা", "৬টা",
    "ঘণ্টা বাদে", "দিন বাদে", "সপ্তাহ বাদে"
  ];

  const bengaliActionAnchors = [
    "পড়তে যাব", "পড়তে যাব", "পড়া আছে", "পড়া", "পরীক্ষা", "মিটিং", "ক্লাস", "অফিস",
    "ডাক্তার", "বাজার", "ঘুরতে যাব", "টাস্ক", "কাজ আছে", "মনে রেখো", "মনে রাখিস",
    "শিডিউল", "রিমাইন্ডার"
  ];

  const englishTimeAnchors = [
    "tomorrow", "day after tomorrow", "next week", "in the morning", "in the evening",
    "at 7 am", "at 8 am", "at 9 am", "at 10 am", "at 11 am", "at 12 pm",
    "at 1 pm", "at 2 pm", "at 3 pm", "at 4 pm", "at 5 pm", "at 6 pm", "at 7 pm", "at 8 pm", "at 9 pm",
    "am", "pm", "hours later", "days later"
  ];

  const englishActionAnchors = [
    "remind me", "schedule", "task", "meeting", "exam", "study", "doctor",
    "class", "appointment", "deadline", "event", "remember to"
  ];

  const hasBengaliTime = bengaliTimeAnchors.some(a => lower.includes(a));
  const hasBengaliAction = bengaliActionAnchors.some(a => lower.includes(a));
  const hasEnglishTime = englishTimeAnchors.some(a => lower.includes(a));
  const hasEnglishAction = englishActionAnchors.some(a => lower.includes(a));

  const isScheduleMatch = (hasBengaliTime && hasBengaliAction) || 
                          (hasEnglishTime && hasEnglishAction) ||
                          lower.startsWith("remind me to") ||
                          lower.startsWith("schedule ") ||
                          lower.includes("শিডিউল করে রাখ") ||
                          lower.includes("মনে রাখবি কাল") ||
                          lower.includes("মনে রাখিস কাল") ||
                          lower.includes("মনে রাখবে কাল");

  if (!isScheduleMatch) return null;

  // Estimate hours from current time
  let hours = 24;
  let targetTime = "কাল";

  if (lower.includes("কাল") || lower.includes("tomorrow")) {
    hours = 24;
    targetTime = "আগামীকাল";
  } else if (lower.includes("পরশু") || lower.includes("day after tomorrow")) {
    hours = 48;
    targetTime = "পরশু";
  } else if (lower.includes("সপ্তাহ") || lower.includes("next week")) {
    hours = 168;
    targetTime = "পরের সপ্তাহ";
  }

  // Refine targetTime string based on time of day mentioned
  if (lower.includes("সকাল ৭") || lower.includes("7 am") || lower.includes("সাতটা") || lower.includes("সকাল সাতটা")) {
    targetTime = (targetTime === "পরশু" ? "পরশু" : "কাল") + " সকাল ৭:০০";
    hours = 14;
  } else if (lower.includes("সকাল") || lower.includes("morning")) {
    targetTime += " সকাল";
  } else if (lower.includes("দুপুর") || lower.includes("noon")) {
    targetTime += " দুপুর";
  } else if (lower.includes("বিকাল") || lower.includes("বিকেল") || lower.includes("afternoon")) {
    targetTime += " বিকেল";
  } else if (lower.includes("সন্ধ্যা") || lower.includes("evening")) {
    targetTime += " সন্ধ্যা";
  } else if (lower.includes("রাত") || lower.includes("night")) {
    targetTime += " রাত";
  }

  // Clean title
  let title = raw
    .replace(/^জার্ভিস[,:\s]*/i, "")
    .replace(/^jarvis[,:\s]*/i, "")
    .replace(/^(remind me to|schedule|please remember to)\s+/i, "")
    .replace(/^(মনে রাখিস|মনে রাখবি|মনে রাখবে|শিডিউল কর)\s*/i, "")
    .trim();

  // If title is too generic or empty, build an appropriate title
  if (!title || title.length < 3) {
    title = `${targetTime} নির্ধারিত কাজ`;
  }

  return {
    title,
    targetTime,
    estimatedHours: hours
  };
}

/**
 * Creates a ScheduledTask from parsed intent or manual inputs.
 */
export function createScheduledTask(
  title: string,
  targetTime: string,
  estimatedHours: number = 24
): ScheduledTask {
  const now = Date.now();
  const dueTimestamp = now + Math.max(1, estimatedHours) * 3600 * 1000;
  // Auto-purge TTL: 2 hours after the due time has passed
  const expiresAt = dueTimestamp + 2 * 3600 * 1000;

  return {
    id: `task-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: title.trim(),
    targetTime: targetTime.trim() || "Upcoming",
    dueTimestamp,
    expiresAt,
    createdAt: now,
    status: "pending"
  };
}
