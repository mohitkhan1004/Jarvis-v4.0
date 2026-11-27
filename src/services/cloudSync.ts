import { Message } from "../types";
import { 
  db, 
  getUserDocId, 
  handleFirestoreError, 
  OperationType,
  auth,
  pruneChatHistoryItemsStr 
} from "../firebase";
import { 
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  getDocs, 
  deleteDoc, 
  query, 
  where, 
  orderBy,
  deleteField 
} from "firebase/firestore";

export async function syncUserProfileToCloud(_username: string, 
  data: {
    gmail?: string;
    dateOfBirth?: string;
    backupEnabled?: boolean;
    avatarInitials?: string;
    avatarImage?: string;
        jarvisTone?: string;
    selectedVoiceName?: string;
    googleVoiceName?: string;
    voiceRate?: number;
    voicePitch?: number;
    textLanguage?: string;
    voiceLanguage?: string;
    connectedAppsStr?: string;
    jarvisMemoriesStr?: string;
    chatHistoryItemsStr?: string;
    jarvisBehaviorRulesStr?: string;
    username?: string;
    appTheme?: string;
    jarvisVolumePreset?: string;
    voiceEngine?: string;
    baseStyleTone?: string;
    isFastAnswers?: boolean;
    customInstructions?: string;
    isReferenceMemories?: boolean;
    isReferenceHistory?: boolean;
    nicknameMemory?: string;
    occupationMemory?: string;
    moreAboutUser?: string;
        buttonAccentColorStr?: string;
    [key: string]: any;
  }
) {
  const opId = getUserDocId();
  if (!opId) {
    throw new Error("USER_NOT_AUTHENTICATED: User is not authenticated with Firebase");
  }
  const path = `users/${opId}`;
  try {
    const docRef = doc(db, "users", opId);
    
    // Dynamically construct payload using only fields that are explicitly provided (i.e. not undefined)
    const payload: Record<string, any> = {
      updatedAt: new Date().toISOString()
    };

    const allowedKeys = [
      "gmail", "dateOfBirth", "backupEnabled", "avatarInitials", "avatarImage",
      "jarvisTone", "selectedVoiceName", "googleVoiceName", "voiceRate",
      "voicePitch", "textLanguage", "voiceLanguage", "connectedAppsStr", "jarvisMemoriesStr",
      "chatHistoryItemsStr", "jarvisBehaviorRulesStr",
      "disabledGeminiKeysStr", "aiPlanMode",
      "appTheme", "jarvisVolumePreset", "voiceEngine", "baseStyleTone", 
       "isFastAnswers", "customInstructions",
      "isReferenceMemories", "isReferenceHistory", "nicknameMemory", "occupationMemory",
      "moreAboutUser", "buttonAccentColorStr", "modelPreferencesStr", "voiceMessagesStr",
      "dailyRequestCount", "dailyRequestLimit", "lastRequestResetDate",
      "totalRequests", "successRequests", "totalTokens", "averageResponseTime", "latencyHistoryStr"
    ];

    allowedKeys.forEach(key => {
      if (data[key] !== undefined) {
        payload[key] = data[key];
      }
    });

    // Store profile strictly under users/{uid}/profile.name and users/{uid}/profile.email
    let profileName = (data.username || data.profile?.name || auth.currentUser?.displayName || "").trim();
    if (!profileName || profileName === "Guest User" || profileName === "Guest" || profileName === "User") {
      if (auth.currentUser?.displayName && auth.currentUser.displayName !== "Guest User" && auth.currentUser.displayName !== "Guest") {
        profileName = auth.currentUser.displayName;
      } else if (auth.currentUser?.email) {
        profileName = auth.currentUser.email.split("@")[0];
      } else {
        profileName = "User";
      }
    }
    const profileEmail = data.profile?.email || data.gmail || auth.currentUser?.email || "";
    payload.profile = {
      name: profileName,
      email: profileEmail
    };

    // Explicitly ensure flat fields are not in the payload
    delete payload.username;
    delete payload.profileHandle;

    

    // Safely prune chat history items string before syncing to Firestore
    if (payload.chatHistoryItemsStr) {
      payload.chatHistoryItemsStr = pruneChatHistoryItemsStr(payload.chatHistoryItemsStr, 300 * 1024);
    }

    // Avoid syncing excessively large base64 avatar images that will cause Firestore write errors
    if (payload.avatarImage && payload.avatarImage.startsWith("data:image/") && payload.avatarImage.length > 100 * 1024) {
      console.warn(`[Firestore Sync Optimizer] Avatar image is too large (${Math.round(payload.avatarImage.length / 1024)} KB) for the main Firestore profile document. Skipping avatar sync to avoid document size limits.`);
      delete payload.avatarImage;
    }

    const cleanPayload = sanitizeForFirestore(payload);
    // Explicitly purge legacy plaintext Gemini API keys from client Firestore profile
    (cleanPayload as any).geminiKey = deleteField();
    (cleanPayload as any).geminiKeyPoolStr = deleteField();

    await setDoc(docRef, cleanPayload, { merge: true });
    console.log("Real-time profile synced to Google Cloud.");
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export async function deleteLegacyStringFieldsFromCloud() {
  const opId = getUserDocId();
  if (!opId) return;
  const path = `users/${opId}`;
  try {
    const docRef = doc(db, "users", opId);
    await setDoc(docRef, {
      chatHistoryItemsStr: deleteField(),
      jarvisMemoriesStr: deleteField(),
      jarvisBehaviorRulesStr: deleteField(),
      legacyDataMigrated: true
    }, { merge: true });
    console.log("Legacy string fields deleted from Google Cloud.");
  } catch (err) {
    console.warn("Failed to delete legacy string fields", err);
  }
}

// 2. Fetch User Profile from Google Cloud (for restore or verification)
export async function fetchUserProfileFromCloud() {
  const opId = getUserDocId();
  if (!opId) return null;
  const path = `users/${opId}`;
  try {
    const docRef = doc(db, "users", opId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data();
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

// 3. Sync individual ChatDialogue to the sub-collection
export async function syncDialogueToCloud(_username: string, message: Message) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !message) return;
  const rawId = message.id;
  const msgId = (rawId && typeof rawId === "string" && rawId.trim()) ? rawId.trim() : `msg_${Date.now()}`;
  const path = `users/${opId}/dialogues/${msgId}`;
  try {
    const docRef = doc(db, "users", opId, "dialogues", msgId);
    const cleanDialogue = sanitizeForFirestore({
      id: msgId,
      sender: message.sender,
      text: message.text || "",
      modelUsed: message.modelUsed || "Gemini",
      timestamp: message.timestamp || new Date().toISOString()
    });
    await setDoc(docRef, cleanDialogue);
    console.log(`DIALOGUE:${msgId} synced on-the-fly.`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// 4. Download and recover full chat logs from Google Cloud
export async function recoverAllDialoguesFromCloud(): Promise<Message[]> {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim()) return [];
  const path = `users/${opId}/dialogues`;
  try {
    const colRef = collection(db, "users", opId, "dialogues");
    const q = query(colRef, orderBy("timestamp", "asc"));
    const snap = await getDocs(q);
    const msgs: Message[] = [];
    snap.forEach((doc) => {
      const data = doc.data();
      msgs.push({
        id: data.id,
        sender: data.sender as "user" | "jarvis",
        text: data.text,
        timestamp: data.timestamp,
        modelUsed: data.modelUsed
      });
    });
    return msgs;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

// 5. Firebase Sync for Google Keep fallback / Direct persistence
export interface KeepNoteEntity {
  id: string;
  title: string;
  body: string;
  timestamp: string;
}

export async function syncKeepNoteToCloud(_username: string, note: KeepNoteEntity) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !note) return;
  const rawId = note.id;
  if (!rawId || typeof rawId !== "string" || !rawId.trim()) return;
  const noteId = rawId.trim();
  const path = `users/${opId}/keep_notes/${noteId}`;
  try {
    const docRef = doc(db, "users", opId, "keep_notes", noteId);
    const cleanNote = sanitizeForFirestore({
      id: noteId,
      title: note.title || "",
      body: note.body || "",
      timestamp: note.timestamp || new Date().toISOString()
    });
    await setDoc(docRef, cleanNote);
    console.log(`Keep Note ${noteId} synced to Firestore.`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteKeepNoteFromCloud(_username: string, noteId: string) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !noteId || typeof noteId !== "string" || !noteId.trim()) return;
  const cleanId = noteId.trim();
  const path = `users/${opId}/keep_notes/${cleanId}`;
  try {
    const docRef = doc(db, "users", opId, "keep_notes", cleanId);
    await deleteDoc(docRef);
    console.log(`Keep Note ${cleanId} deleted from Firestore.`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function recoverAllKeepNotesFromCloud(_username: string): Promise<KeepNoteEntity[]> {
  const opId = getUserDocId();
  if (!opId) return [];
  const path = `users/${opId}/keep_notes`;
  try {
    const colRef = collection(db, "users", opId, "keep_notes");
    const q = query(colRef, orderBy("timestamp", "desc"));
    const snap = await getDocs(q);
    const notes: KeepNoteEntity[] = [];
    snap.forEach((doc) => {
      const data = doc.data();
      notes.push({
        id: data.id,
        title: data.title || "",
        body: data.body || "",
        timestamp: data.timestamp || ""
      });
    });
    return notes;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

// 6. Firebase Sync for Collaborative Chat fallback / Community room
export interface ChatMessageEntity {
  id: string;
  spaceId: string;
  sender: string;
  text: string;
  timestamp: string;
}

export async function syncChatMessageToCloud(_username: string, msg: ChatMessageEntity) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !msg) return;
  const rawId = msg.id;
  if (!rawId || typeof rawId !== "string" || !rawId.trim()) return;
  const msgId = rawId.trim();
  const path = `users/${opId}/chat_messages/${msgId}`;
  try {
    const docRef = doc(db, "users", opId, "chat_messages", msgId);
    const cleanMsg = sanitizeForFirestore({
      id: msgId,
      spaceId: msg.spaceId || "general",
      sender: msg.sender || _username,
      text: msg.text || "",
      timestamp: msg.timestamp || new Date().toISOString()
    });
    await setDoc(docRef, cleanMsg);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function recoverAllChatMessagesFromCloud(_username: string, spaceId: string): Promise<ChatMessageEntity[]> {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim()) return [];
  const path = `users/${opId}/chat_messages`;
  try {
    const colRef = collection(db, "users", opId, "chat_messages");
    const q = query(colRef, orderBy("timestamp", "asc"));
    const snap = await getDocs(q);
    const msgs: ChatMessageEntity[] = [];
    snap.forEach((doc) => {
      const data = doc.data();
      if (data.spaceId === spaceId) {
        msgs.push({
          id: data.id,
          spaceId: data.spaceId,
          sender: data.sender || "Unknown",
          text: data.text || "",
          timestamp: data.timestamp || ""
        });
      }
    });
    return msgs;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}


/**
 * Recursively removes all `undefined` values from an object or array
 * so that Firestore's setDoc/updateDoc never fails with:
 * "Function setDoc() called with invalid data. Unsupported field value: undefined"
 */
export function sanitizeForFirestore<T>(data: T): T {
  if (data === undefined) {
    return null as unknown as T;
  }
  if (data === null || typeof data !== "object") {
    return data;
  }
  if (data instanceof Date) {
    return data.toISOString() as unknown as T;
  }
  if (Array.isArray(data)) {
    return data
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      result[key] = sanitizeForFirestore(value);
    }
  }
  return result as T;
}


// -------------------------------------------------------------
// MODULE-LEVEL SESSION & MESSAGE SYNC CACHES (PHASE 13-quota)
// -------------------------------------------------------------
const syncedMessageSigs = new Map<string, Map<string, string>>();   // key: `${opId}/${sessionId}` -> (messageId -> signature)
const syncedSessionMetaSigs = new Map<string, string>();            // key: `${opId}/${sessionId}` -> signature

const MAX_SESSIONS = 30;

function fastHash(str: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hash = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return `${str.length}:${hash.toString(16)}`;
}

function pruneCaches(): void {
  while (syncedMessageSigs.size > MAX_SESSIONS) {
    const oldestKey = syncedMessageSigs.keys().next().value;
    if (oldestKey !== undefined) {
      syncedMessageSigs.delete(oldestKey);
      syncedSessionMetaSigs.delete(oldestKey);
    } else {
      break;
    }
  }

  while (syncedSessionMetaSigs.size > MAX_SESSIONS) {
    const oldestKey = syncedSessionMetaSigs.keys().next().value;
    if (oldestKey !== undefined) {
      syncedSessionMetaSigs.delete(oldestKey);
      syncedMessageSigs.delete(oldestKey);
    } else {
      break;
    }
  }
}

function touchSessionKey(sessionKey: string): void {
  if (syncedSessionMetaSigs.has(sessionKey)) {
    const val = syncedSessionMetaSigs.get(sessionKey)!;
    syncedSessionMetaSigs.delete(sessionKey);
    syncedSessionMetaSigs.set(sessionKey, val);
  }
  if (syncedMessageSigs.has(sessionKey)) {
    const val = syncedMessageSigs.get(sessionKey)!;
    syncedMessageSigs.delete(sessionKey);
    syncedMessageSigs.set(sessionKey, val);
  }
  pruneCaches();
}

function setSessionMetaSig(sessionKey: string, sig: string): void {
  if (syncedSessionMetaSigs.has(sessionKey)) {
    syncedSessionMetaSigs.delete(sessionKey);
  }
  syncedSessionMetaSigs.set(sessionKey, sig);
  pruneCaches();
}

function getOrCreateMessageMap(sessionKey: string): Map<string, string> {
  let msgMap = syncedMessageSigs.get(sessionKey);
  if (!msgMap) {
    msgMap = new Map<string, string>();
    syncedMessageSigs.set(sessionKey, msgMap);
    pruneCaches();
  } else {
    syncedMessageSigs.delete(sessionKey);
    syncedMessageSigs.set(sessionKey, msgMap);
  }
  return msgMap;
}

function rollbackMetaSig(sessionKey: string, mySig: string): void {
  if (syncedSessionMetaSigs.get(sessionKey) === mySig) {
    syncedSessionMetaSigs.delete(sessionKey);
  }
}

function rollbackMsgSig(sessionKey: string, msgId: string, mySig: string): void {
  const msgMap = syncedMessageSigs.get(sessionKey);
  if (msgMap && msgMap.get(msgId) === mySig) {
    msgMap.delete(msgId);
  }
}

export function clearChatSyncCache(): void {
  syncedMessageSigs.clear();
  syncedSessionMetaSigs.clear();
}

export async function syncChatSessionToCloud(_username: string, session: any) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !session) return;
  const rawSessionId = session.id;
  if (!rawSessionId || typeof rawSessionId !== "string" || !rawSessionId.trim()) return;
  const cleanSessionId = rawSessionId.trim();
  const sessionKey = `${opId}/${cleanSessionId}`;
  touchSessionKey(sessionKey);
  const path = `users/${opId}/chat_sessions/${cleanSessionId}`;
  try {
    const docRef = doc(db, "users", opId, "chat_sessions", cleanSessionId);
    
    // Separate messages from metadata
    const { messages, ...metadata } = session;
    
    const cleanPayload = sanitizeForFirestore({
      ...metadata,
      id: cleanSessionId,
      text: session.text || session.title || "Chat Session",
      updatedAt: new Date().toISOString()
    });
    
    let metadataStatus: "written" | "skipped" = "skipped";
    const { updatedAt: _discardUpdatedAt, ...metaForSig } = cleanPayload;
    const metaSig = fastHash(JSON.stringify(metaForSig));
    const cachedMetaSig = syncedSessionMetaSigs.get(sessionKey);

    if (cachedMetaSig !== metaSig) {
      metadataStatus = "written";
      setSessionMetaSig(sessionKey, metaSig);
      try {
        await setDoc(docRef, cleanPayload, { merge: true });
      } catch (metaErr) {
        rollbackMetaSig(sessionKey, metaSig);
        throw metaErr;
      }
    }
    
    let wroteMessages = 0;
    let skippedMessages = 0;

    // Process messages into subcollection
    if (messages && Array.isArray(messages)) {
      const messagesCol = collection(db, "users", opId, "chat_sessions", cleanSessionId, "messages");
      
      const currentValidIds = new Set<string>();
      const msgMap = getOrCreateMessageMap(sessionKey);

      // We will update each message in parallel
      const uploadPromises = messages.map(async (msg, idx) => {
        if (!msg) return;
        let finalMsg = { ...msg };
        if (finalMsg.generationStatus) {
          delete finalMsg.generationStatus;
        }
        
        const rawMsgId = finalMsg.id;
        const safeMsgId = (rawMsgId && typeof rawMsgId === "string" && rawMsgId.trim())
          ? rawMsgId.trim()
          : `msg-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 7)}`;
        finalMsg.id = safeMsgId;
        currentValidIds.add(safeMsgId);
        
        let isSyntheticCreatedAt = false;
        if (!finalMsg.createdAt) {
           const match = safeMsgId.match(/\d{13}/);
           if (match) {
             finalMsg.createdAt = parseInt(match[0], 10);
           } else {
             finalMsg.createdAt = Date.now();
             isSyntheticCreatedAt = true;
           }
        }
        
        // Since Firebase Storage is not provisioned, we handle Base64 locally.
        // If image is synced to Google Drive, we do not need to save the heavy Base64 in Firestore.
        if (finalMsg.isDriveSynced && finalMsg.driveLink) {
           finalMsg.attachment = finalMsg.driveLink;
        } else if (finalMsg.attachment && finalMsg.attachment.startsWith("data:")) {
           // Firestore 1MB limit check. If the base64 string is > 800KB, remove it to prevent crash.
           if (finalMsg.attachment.length > 800000) {
              console.warn("Base64 attachment too large for Firestore, omitting from cloud sync.");
              finalMsg.attachment = "[Image omitted from cloud sync due to size limit. Please connect Google Drive to save attachments.]";
           }
        }
        
        const sanitizedMsg = sanitizeForFirestore(finalMsg);
        let msgForSig: any = sanitizedMsg;
        if (isSyntheticCreatedAt) {
          const { createdAt: _discardCreated, ...rest } = sanitizedMsg;
          msgForSig = rest;
        }
        const msgSig = fastHash(JSON.stringify(msgForSig));

        if (msgMap.get(safeMsgId) === msgSig) {
          skippedMessages++;
          return;
        }

        // Optimistic cache update
        msgMap.set(safeMsgId, msgSig);
        wroteMessages++;

        const msgRef = doc(messagesCol, safeMsgId);
        try {
          await setDoc(msgRef, sanitizedMsg, { merge: true });
        } catch (msgErr) {
          rollbackMsgSig(sessionKey, safeMsgId, msgSig);
          throw msgErr;
        }
      });
      
      await Promise.all(uploadPromises);
    }

    console.debug(`[ChatSync] session ${cleanSessionId}: wrote ${wroteMessages} messages, skipped ${skippedMessages}, metadata ${metadataStatus}`);
  } catch (err: any) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteChatMessageFromCloud(_username: string, sessionId: string, messageId: string) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !sessionId || !messageId) return;
  const cleanSessionId = sessionId.trim();
  const cleanMsgId = messageId.trim();
  const sessionKey = `${opId}/${cleanSessionId}`;
  const msgMap = syncedMessageSigs.get(sessionKey);
  if (msgMap) {
    msgMap.delete(cleanMsgId);
  }
  const path = `users/${opId}/chat_sessions/${cleanSessionId}/messages/${cleanMsgId}`;
  try {
    const msgRef = doc(db, "users", opId, "chat_sessions", cleanSessionId, "messages", cleanMsgId);
    await deleteDoc(msgRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteChatSessionFromCloud(_username: string, sessionId: string) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !sessionId || typeof sessionId !== "string" || !sessionId.trim()) return;
  const cleanSessionId = sessionId.trim();
  const sessionKey = `${opId}/${cleanSessionId}`;
  syncedMessageSigs.delete(sessionKey);
  syncedSessionMetaSigs.delete(sessionKey);
  const path = `users/${opId}/chat_sessions/${cleanSessionId}`;
  try {
    // Note: We don't recursively delete the subcollection messages here for simplicity, 
    // but in a production environment a Cloud Function should handle deep deletion, 
    // or we can delete them explicitly if needed.
    const docRef = doc(db, "users", opId, "chat_sessions", cleanSessionId);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function recoverAllChatSessionsFromCloud(): Promise<any[]> {
  const opId = getUserDocId();
  if (!opId) return [];
  try {
    const colRef = collection(db, "users", opId, "chat_sessions");
    const snap = await getDocs(colRef);
    
    const sessionsPromises = snap.docs.map(async (document) => {
      const sessionData = document.data();
      
      // Fetch messages for this session
      const messagesCol = collection(db, "users", opId, "chat_sessions", sessionData.id, "messages");
      const messagesSnap = await getDocs(messagesCol);
      const messages: any[] = [];
      messagesSnap.forEach((mDoc) => {
        const m = mDoc.data();
        if (m.generationStatus) {
          delete m.generationStatus;
        }
        messages.push(m);
      });
      
      // Reconstruct session object
      messages.sort((a, b) => {
        if (a.createdAt && b.createdAt) {
          return a.createdAt - b.createdAt;
        }
        const extractTime = (id: string) => {
           if (!id) return 0;
           const match = id.match(/\d{13}/);
           return match ? parseInt(match[0], 10) : 0;
        };
        const timeA = a.createdAt || extractTime(a.id);
        const timeB = b.createdAt || extractTime(b.id);
        
        if (timeA && timeB && timeA !== timeB) {
          return timeA - timeB;
        }
        return 0;
      });
      
      return {
        ...sessionData,
        messages
      };
    });
    
    const sessions = await Promise.all(sessionsPromises);
    
    // Sort by timestamp or updatedAt descending
    return sessions.sort((a: any, b: any) => {
      const timeA = a.timestamp || (a.updatedAt ? new Date(a.updatedAt).getTime() : 0);
      const timeB = b.timestamp || (b.updatedAt ? new Date(b.updatedAt).getTime() : 0);
      return timeB - timeA;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${opId}/chat_sessions`);
    return [];
  }
}

// ----------------------------------------------------------------------
// JARVIS MEMORIES SUBCOLLECTION
// ----------------------------------------------------------------------
export async function syncJarvisMemoryToCloud(_username: string, memory: any) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !memory) return;
  const rawId = memory.id;
  if (!rawId || typeof rawId !== "string" || !rawId.trim()) return;
  const memId = rawId.trim();
  const path = `users/${opId}/jarvis_memories/${memId}`;
  try {
    const docRef = doc(db, "users", opId, "jarvis_memories", memId);
    const cleanMemory = sanitizeForFirestore({ ...memory, id: memId, updatedAt: new Date().toISOString() });
    await setDoc(docRef, cleanMemory);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export async function deleteJarvisMemoryFromCloud(_username: string, memoryId: string) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !memoryId || typeof memoryId !== "string" || !memoryId.trim()) return;
  const cleanId = memoryId.trim();
  const path = `users/${opId}/jarvis_memories/${cleanId}`;
  try {
    const docRef = doc(db, "users", opId, "jarvis_memories", cleanId);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
    throw err;
  }
}

export async function recoverAllJarvisMemoriesFromCloud(): Promise<any[]> {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim()) return [];
  try {
    const colRef = collection(db, "users", opId, "jarvis_memories");
    const snap = await getDocs(colRef);
    const items: any[] = [];
    snap.forEach((doc) => items.push(doc.data()));
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${opId}/jarvis_memories`);
    return [];
  }
}

// ----------------------------------------------------------------------
// JARVIS BEHAVIOR RULES SUBCOLLECTION
// ----------------------------------------------------------------------

// In-memory generation/version tracking and promise chaining to serialize concurrent operations per ruleId
const behaviorRuleOpVersions = new Map<string, number>();
const behaviorRuleOpChains = new Map<string, Promise<unknown>>();
const behaviorRuleSleepResolvers = new Map<string, () => void>();

function nextBehaviorRuleOpVersion(ruleId: string): number {
  const nextVer = (behaviorRuleOpVersions.get(ruleId) || 0) + 1;
  behaviorRuleOpVersions.set(ruleId, nextVer);
  const wakeSleep = behaviorRuleSleepResolvers.get(ruleId);
  if (wakeSleep) {
    wakeSleep();
    behaviorRuleSleepResolvers.delete(ruleId);
  }
  return nextVer;
}

function isBehaviorRuleOpCurrent(ruleId: string, version: number): boolean {
  return behaviorRuleOpVersions.get(ruleId) === version;
}

function sleepBehaviorRuleDelay(delayMs: number, ruleId: string): Promise<void> {
  return new Promise<void>((resolve) => {
    let timer: any = null;
    const cleanup = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (behaviorRuleSleepResolvers.get(ruleId) === onWake) {
        behaviorRuleSleepResolvers.delete(ruleId);
      }
    };
    const onWake = () => {
      cleanup();
      resolve();
    };
    behaviorRuleSleepResolvers.set(ruleId, onWake);
    timer = setTimeout(() => {
      cleanup();
      resolve();
    }, delayMs);
  });
}

export function isTransientFirestoreError(err: unknown): boolean {
  if (!err) return false;
  const anyErr = err as any;
  const rawCode: string = typeof anyErr.code === "string" ? anyErr.code.toLowerCase() : "";
  const cleanCode = rawCode.replace(/^firestore\//, "");
  const msg: string = typeof anyErr.message === "string" ? anyErr.message.toLowerCase() : String(err).toLowerCase();

  // Explicit permanent error codes / conditions - never retry
  const permanentCodes = [
    "permission-denied",
    "unauthenticated",
    "invalid-argument",
    "failed-precondition",
    "out-of-range",
    "unimplemented",
    "data-loss",
    "not-found",
    "already-exists"
  ];
  if (permanentCodes.some((code) => cleanCode === code || rawCode.includes(code))) {
    return false;
  }
  if (
    msg.includes("permission-denied") ||
    msg.includes("permission denied") ||
    msg.includes("unauthenticated") ||
    msg.includes("invalid-argument") ||
    msg.includes("invalid argument") ||
    msg.includes("failed-precondition") ||
    msg.includes("failed precondition") ||
    msg.includes("document size") ||
    msg.includes("maximum allowed size")
  ) {
    return false;
  }

  // Explicit transient codes
  const transientCodes = [
    "unavailable",
    "deadline-exceeded",
    "aborted",
    "resource-exhausted",
    "cancelled",
    "unknown",
    "internal"
  ];
  if (transientCodes.some((code) => cleanCode === code || rawCode.includes(code))) {
    return true;
  }

  // Network-like temporary failures
  if (
    msg.includes("unavailable") ||
    msg.includes("deadline-exceeded") ||
    msg.includes("deadline exceeded") ||
    msg.includes("resource-exhausted") ||
    msg.includes("resource_exhausted") ||
    msg.includes("aborted") ||
    msg.includes("network") ||
    msg.includes("timeout") ||
    msg.includes("timed out") ||
    msg.includes("failed to fetch") ||
    msg.includes("connection") ||
    msg.includes("could not reach")
  ) {
    return true;
  }

  // Generic TypeError / NetworkError without specific code
  if (!rawCode && (anyErr instanceof TypeError || msg.includes("fetch") || msg.includes("networkerror"))) {
    return true;
  }

  return false;
}

const BEHAVIOR_RETRY_DELAYS = [1000, 2000, 4000, 8000];

export async function retryBehaviorFirestoreOperation<T>(
  operation: () => Promise<T>,
  isCurrent?: () => boolean,
  ruleId?: string
): Promise<T | void> {
  let attempt = 0;
  while (true) {
    if (isCurrent && !isCurrent()) {
      return;
    }
    try {
      const result = await operation();
      // Re-verify operation generation immediately after the Firestore promise resolves
      if (isCurrent && !isCurrent()) {
        return;
      }
      return result;
    } catch (err) {
      // Re-verify operation generation immediately on error before any retry logic
      if (isCurrent && !isCurrent()) {
        return;
      }
      const canRetry = attempt < BEHAVIOR_RETRY_DELAYS.length && isTransientFirestoreError(err);
      if (!canRetry) {
        throw err;
      }
      const delayMs = BEHAVIOR_RETRY_DELAYS[attempt];
      attempt++;
      if (ruleId) {
        await sleepBehaviorRuleDelay(delayMs, ruleId);
      } else {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      if (isCurrent && !isCurrent()) {
        return;
      }
    }
  }
}

export async function syncJarvisBehaviorRuleToCloud(_username: string, rule: any) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !rule) return;
  const rawId = rule.id;
  if (!rawId || typeof rawId !== "string" || !rawId.trim()) return;
  const ruleId = rawId.trim();
  const path = `users/${opId}/jarvis_behavior_rules/${ruleId}`;

  const prevChain = behaviorRuleOpChains.get(ruleId) || Promise.resolve();
  const currentOpVersion = nextBehaviorRuleOpVersion(ruleId);

  const opPromise = (async () => {
    try {
      await prevChain;
    } catch (_) {
      // Prior operation failure does not block subsequent operations
    }

    // Check if superseded while waiting for previous operation to settle
    if (!isBehaviorRuleOpCurrent(ruleId, currentOpVersion)) {
      return;
    }

    try {
      const docRef = doc(db, "users", opId, "jarvis_behavior_rules", ruleId);
      const cleanRule = sanitizeForFirestore({ ...rule, id: ruleId, updatedAt: new Date().toISOString() });
      await retryBehaviorFirestoreOperation(
        () => setDoc(docRef, cleanRule),
        () => isBehaviorRuleOpCurrent(ruleId, currentOpVersion),
        ruleId
      );
    } catch (err) {
      if (!isBehaviorRuleOpCurrent(ruleId, currentOpVersion)) return;
      handleFirestoreError(err, OperationType.WRITE, path);
      throw err;
    }
  })();

  behaviorRuleOpChains.set(ruleId, opPromise);
  opPromise.finally(() => {
    if (behaviorRuleOpChains.get(ruleId) === opPromise) {
      behaviorRuleOpChains.delete(ruleId);
    }
  });

  return opPromise;
}

export async function deleteJarvisBehaviorRuleFromCloud(_username: string, ruleId: string) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !ruleId || typeof ruleId !== "string" || !ruleId.trim()) return;
  const cleanId = ruleId.trim();
  const path = `users/${opId}/jarvis_behavior_rules/${cleanId}`;

  const prevChain = behaviorRuleOpChains.get(cleanId) || Promise.resolve();
  const currentOpVersion = nextBehaviorRuleOpVersion(cleanId);

  const opPromise = (async () => {
    try {
      await prevChain;
    } catch (_) {
      // Prior operation failure does not block subsequent operations
    }

    // Check if superseded while waiting for previous operation to settle
    if (!isBehaviorRuleOpCurrent(cleanId, currentOpVersion)) {
      return;
    }

    try {
      const docRef = doc(db, "users", opId, "jarvis_behavior_rules", cleanId);
      await retryBehaviorFirestoreOperation(
        () => deleteDoc(docRef),
        () => isBehaviorRuleOpCurrent(cleanId, currentOpVersion),
        cleanId
      );
    } catch (err) {
      if (!isBehaviorRuleOpCurrent(cleanId, currentOpVersion)) return;
      handleFirestoreError(err, OperationType.DELETE, path);
      throw err;
    }
  })();

  behaviorRuleOpChains.set(cleanId, opPromise);
  opPromise.finally(() => {
    if (behaviorRuleOpChains.get(cleanId) === opPromise) {
      behaviorRuleOpChains.delete(cleanId);
    }
  });

  return opPromise;
}

function parseRuleTimestamp(id: unknown): number {
  if (typeof id !== "string") return -1;
  const match = id.match(/^rule-(\d+)/);
  if (match && match[1]) {
    const num = Number(match[1]);
    if (!Number.isNaN(num) && num > 0) return num;
  }
  return -1;
}

export function sortBehaviorRulesNewestFirst<T extends { id?: string }>(rules: T[]): T[] {
  return [...rules].sort((a, b) => {
    const timeA = parseRuleTimestamp(a?.id);
    const timeB = parseRuleTimestamp(b?.id);
    if (timeA !== -1 && timeB !== -1) {
      return timeB - timeA;
    }
    if (timeA !== -1 && timeB === -1) {
      return -1;
    }
    if (timeA === -1 && timeB !== -1) {
      return 1;
    }
    return 0;
  });
}

export async function recoverAllJarvisBehaviorRulesFromCloud(): Promise<any[]> {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim()) return [];
  try {
    const colRef = collection(db, "users", opId, "jarvis_behavior_rules");
    const snap = await getDocs(colRef);
    const items: any[] = [];
    snap.forEach((doc) => items.push(doc.data()));
    return sortBehaviorRulesNewestFirst(items);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${opId}/jarvis_behavior_rules`);
    return [];
  }
}

// ----------------------------------------------------------------------
// VOICE MESSAGES SUBCOLLECTION
// ----------------------------------------------------------------------

export async function syncVoiceMessageToCloud(_username: string, msg: any) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !msg) return;
  const rawId = msg.id;
  if (!rawId || typeof rawId !== "string" || !rawId.trim()) return;
  const msgId = rawId.trim();
  const path = `users/${opId}/voice_messages/${msgId}`;
  try {
    const docRef = doc(db, "users", opId, "voice_messages", msgId);
    let msgToSync = { ...msg, id: msgId };
    
    if (msgToSync.audioBase64 && msgToSync.audioBase64.startsWith("data:")) {
      if (msgToSync.audioBase64.length > 800000) {
        msgToSync.audioBase64 = "[Audio data omitted from cloud sync due to size limit]";
      }
    }
    
    const cleanMsg = sanitizeForFirestore({ ...msgToSync, updatedAt: new Date().toISOString() });
    await setDoc(docRef, cleanMsg);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteVoiceMessageFromCloud(_username: string, msgId: string) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !msgId || typeof msgId !== "string" || !msgId.trim()) return;
  const cleanId = msgId.trim();
  const path = `users/${opId}/voice_messages/${cleanId}`;
  try {
    const docRef = doc(db, "users", opId, "voice_messages", cleanId);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function recoverAllVoiceMessagesFromCloud(): Promise<any[]> {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim()) return [];
  try {
    const colRef = collection(db, "users", opId, "voice_messages");
    const snap = await getDocs(colRef);
    const items: any[] = [];
    snap.forEach((doc) => items.push(doc.data()));
    // Sort by timestamp
    return items.sort((a, b) => {
      const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
      return timeA - timeB;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${opId}/voice_messages`);
    return [];
  }
}

// ----------------------------------------------------------------------
// SCHEDULED TASKS SUBCOLLECTION (USER-SCOPED)
// ----------------------------------------------------------------------
export async function syncScheduledTaskToCloud(_username: string, task: any) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !task) return;
  const rawId = task.id;
  if (!rawId || typeof rawId !== "string" || !rawId.trim()) return;
  const taskId = rawId.trim();
  const path = `users/${opId}/scheduled_tasks/${taskId}`;
  try {
    const docRef = doc(db, "users", opId, "scheduled_tasks", taskId);
    const cleanTask = sanitizeForFirestore({ ...task, id: taskId, updatedAt: new Date().toISOString() });
    await setDoc(docRef, cleanTask);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteScheduledTaskFromCloud(_username: string, taskId: string) {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim() || !taskId || typeof taskId !== "string" || !taskId.trim()) return;
  const cleanId = taskId.trim();
  const path = `users/${opId}/scheduled_tasks/${cleanId}`;
  try {
    const docRef = doc(db, "users", opId, "scheduled_tasks", cleanId);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function recoverAllScheduledTasksFromCloud(): Promise<any[]> {
  const opId = getUserDocId();
  if (!opId || typeof opId !== "string" || !opId.trim()) return [];
  try {
    const colRef = collection(db, "users", opId, "scheduled_tasks");
    const snap = await getDocs(colRef);
    const items: any[] = [];
    snap.forEach((doc) => items.push(doc.data()));
    return items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${opId}/scheduled_tasks`);
    return [];
  }
}

