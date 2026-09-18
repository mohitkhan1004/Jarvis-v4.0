import { useEffect } from "react";
import { syncUserProfileToCloud, syncDialogueToCloud } from "../services/cloudSync"; // I will check if these are exported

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
      if (geminiKey && typeof geminiKey === "string" && geminiKey.trim()) {
        syncPayload.geminiKey = geminiKey.trim();
        syncPayload.geminiKeyPoolStr = JSON.stringify([geminiKey.trim()]);
      }
      syncUserProfileToCloud(backupKey, syncPayload).catch((e) => console.warn("Background cloud core profile sync postponed: ", e));
    }, 5000);

    return () => clearTimeout(timer);
  }, [
    username, gmail, dateOfBirth, backupEnabled, avatarInitials, avatarImage,
    jarvisTone, selectedVoiceName, googleVoiceName, voiceRate, voicePitch,
    textLanguage, voiceLanguage, connectedApps, jarvisMemories, chatHistoryItems,
    googleUser, jarvisBehaviorRules, geminiKey, totalRequests, successRequests,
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
      if (geminiKey && typeof geminiKey === "string" && geminiKey.trim()) {
        syncPayload.geminiKey = geminiKey.trim();
        syncPayload.geminiKeyPoolStr = JSON.stringify([geminiKey.trim()]);
      }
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
}
