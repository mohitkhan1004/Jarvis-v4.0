import { useEffect, useRef } from "react";
import { syncUserProfileToCloud, syncDialogueToCloud, syncChatSessionToCloud } from "../services/cloudSync";

export function useFirebaseAutoSync(params: any) {
  const {
    gmail, username, googleUser, backupEnabled, hasFetchedFromCloud,
    dateOfBirth, avatarInitials, avatarImage, jarvisTone, selectedVoiceName,
    googleVoiceName, voiceRate, voicePitch, textLanguage, voiceLanguage,
    connectedApps, geminiKey, totalRequests, successRequests, totalTokens,
    averageResponseTime, latencyHistory, appTheme, jarvisVolumePreset,
    voiceEngine, baseStyleTone, isFastAnswers, customInstructions,
    isReferenceMemories, isReferenceHistory, nicknameMemory, occupationMemory,
    moreAboutUser, profileHandle, buttonAccentColor, messages, jarvisMemories,
    chatHistoryItems, jarvisBehaviorRules
  } = params;

  const prevChatHistoryRef = useRef<any[]>(chatHistoryItems);

  const seedChatSyncSnapshot = (items: any[]) => {
    prevChatHistoryRef.current = Array.isArray(items) ? [...items] : [];
  };

  // Real-time Cloud Backup core triggers using entered Google Identity Gmail (Debounced)
  useEffect(() => {
    const backupKey = (gmail || "").trim() || username;
    if (!backupKey) return;

    const shouldSync = (googleUser !== null) || backupEnabled;
    if (!shouldSync) return;

    // Debounce cloud write by 5 seconds to reduce write frequency and conserve daily quota
    const timer = setTimeout(() => {
      if (!hasFetchedFromCloud.current) return;
      const syncPayload: any = {
        gmail, dateOfBirth, backupEnabled, avatarInitials, avatarImage, jarvisTone,
        selectedVoiceName, googleVoiceName, voiceRate, voicePitch, textLanguage,
        voiceLanguage, connectedAppsStr: JSON.stringify(connectedApps), username,
        totalRequests, successRequests, totalTokens, averageResponseTime,
        latencyHistoryStr: JSON.stringify(latencyHistory), appTheme, jarvisVolumePreset,
        voiceEngine, baseStyleTone, isFastAnswers, customInstructions,
        isReferenceMemories, isReferenceHistory, nicknameMemory, occupationMemory,
        moreAboutUser, profileHandle, buttonAccentColorStr: buttonAccentColor
      };
      syncUserProfileToCloud(backupKey, syncPayload).catch((e) => console.warn("Background cloud core profile sync postponed: ", e));
    }, 5000);

    return () => clearTimeout(timer);
  }, [
    username, gmail, dateOfBirth, backupEnabled, avatarInitials, avatarImage,
    jarvisTone, selectedVoiceName, googleVoiceName, voiceRate, voicePitch,
    textLanguage, voiceLanguage, connectedApps, jarvisMemories, chatHistoryItems,
    googleUser, jarvisBehaviorRules, totalRequests, successRequests,
    totalTokens, averageResponseTime, latencyHistory, appTheme, jarvisVolumePreset,
    voiceEngine, baseStyleTone, isFastAnswers, customInstructions, isReferenceMemories,
    isReferenceHistory, nicknameMemory, occupationMemory, moreAboutUser, profileHandle, buttonAccentColor
  ]);

  // Immediately backup on page unload, visibility change (backgrounding), or tab hiding
  useEffect(() => {
    const handleImmediateSync = () => {
      if (!hasFetchedFromCloud.current) return;
      const backupKey = (gmail || "").trim() || username;
      if (!backupKey) return;

      const shouldSync = (googleUser !== null) || backupEnabled;
      if (!shouldSync) return;

      const syncPayload: any = {
        gmail, dateOfBirth, backupEnabled, avatarInitials, avatarImage, jarvisTone,
        selectedVoiceName, googleVoiceName, voiceRate, voicePitch, textLanguage,
        voiceLanguage, connectedAppsStr: JSON.stringify(connectedApps), username,
        totalRequests, successRequests, totalTokens, averageResponseTime,
        latencyHistoryStr: JSON.stringify(latencyHistory), appTheme, jarvisVolumePreset,
        voiceEngine, baseStyleTone, isFastAnswers, customInstructions,
        isReferenceMemories, isReferenceHistory, nicknameMemory, occupationMemory,
        moreAboutUser, profileHandle, buttonAccentColorStr: buttonAccentColor
      };
      syncUserProfileToCloud(backupKey, syncPayload).catch((e) => console.warn("Immediate unload cloud core profile sync postponed: ", e));
    };

    window.addEventListener("beforeunload", handleImmediateSync);
    window.addEventListener("pagehide", handleImmediateSync);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        handleImmediateSync();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", handleImmediateSync);
      window.removeEventListener("pagehide", handleImmediateSync);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    username, gmail, dateOfBirth, backupEnabled, avatarInitials, avatarImage,
    jarvisTone, selectedVoiceName, googleVoiceName, voiceRate, voicePitch,
    textLanguage, voiceLanguage, connectedApps, jarvisMemories, chatHistoryItems,
    googleUser, jarvisBehaviorRules, geminiKey, totalRequests, successRequests,
    totalTokens, averageResponseTime, latencyHistory, appTheme, jarvisVolumePreset,
    voiceEngine, baseStyleTone, isFastAnswers, customInstructions, isReferenceMemories,
    isReferenceHistory, nicknameMemory, occupationMemory, moreAboutUser, profileHandle, buttonAccentColor
  ]);

  useEffect(() => {
    const backupKey = (gmail || "").trim() || username;
    const shouldSync = (googleUser !== null) || backupEnabled;
    if (shouldSync && backupKey && messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      // Debounce dialogue sync to ensure stability (like after typing is completed)
      const timer = setTimeout(() => { 
        syncDialogueToCloud(backupKey, lastMsg).catch((e) => console.warn("Background cloud dialogue backup postponed: ", e));
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [messages, backupEnabled, username, gmail, googleUser]);

  // Sync updated chat sessions directly to chat_sessions subcollection in Firestore
  useEffect(() => {
    const backupKey = (gmail || "").trim() || username;
    const shouldSync = (googleUser !== null) || backupEnabled;
    if (!shouldSync || !backupKey || !Array.isArray(chatHistoryItems)) return;

    const prev = prevChatHistoryRef.current || [];
    const next = chatHistoryItems;

    next.forEach((session: any) => {
      if (!session || !session.id) return;
      const prevSession = prev.find((p: any) => p.id === session.id);
      // If new session or messages count changed or title changed
      if (
        !prevSession ||
        prevSession.text !== session.text ||
        (prevSession.messages?.length || 0) !== (session.messages?.length || 0)
      ) {
        syncChatSessionToCloud(backupKey, session).catch((err) =>
          console.warn(`Background cloud session sync postponed for ${session.id}:`, err)
        );
      }
    });

    prevChatHistoryRef.current = chatHistoryItems;
  }, [chatHistoryItems, backupEnabled, username, gmail, googleUser]);

  return { seedChatSyncSnapshot };
}
