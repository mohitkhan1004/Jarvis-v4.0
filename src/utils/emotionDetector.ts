export type EmotionType = 
  | "normal" 
  | "happy" 
  | "angry" 
  | "cry" 
  | "laughing" 
  | "surprised" 
  | "disturbed" 
  | "sleepy" 
  | "love" 
  | "contemplative" 
  | "bored" 
  | "skeptical";

export const emotionLabels: Record<string, { label: string; icon: string; style: string }> = {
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

export const detectEmotionFromText = (text: string): EmotionType => {
  if (!text) return "normal";

  // 1. Check for explicit [EMOTION:type] tags first
  const explicitMatch = text.match(/\[EMOTION:\s*([a-z]+)\]/i);
  if (explicitMatch && explicitMatch[1]) {
    const emotionType = explicitMatch[1].toLowerCase();
    if (["normal", "happy", "angry", "cry", "laughing", "surprised", "disturbed", "sleepy", "love", "contemplative", "bored", "skeptical"].includes(emotionType)) {
      return emotionType as EmotionType;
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
