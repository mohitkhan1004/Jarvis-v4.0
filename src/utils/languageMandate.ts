export function getLanguageMandatePrompt(
  lang: "English" | "Hindi" | "Bengali" | "Benglish" | "Mix",
  isForVoice = false
): string {
  const dynamicRules = `
DYNAMIC LANGUAGE ADAPTIVITY MANDATE: In addition to the designated language setting, you MUST be dynamically adaptive to the user's explicit language commands on the fly. 
- If the user tells you "talk to me in Bengali", "বাংলায় বলো", "speak Bengali", "Bengali please", switch to native script Bengali!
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
