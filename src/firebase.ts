import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  doc, 
  setDoc, 
  getDoc,
  getDocs,
  deleteDoc, deleteField,
  collection, 
  query, 
  where,
  orderBy,
  onSnapshot,
  disableNetwork,
  getDocFromServer,
  terminate,
  setLogLevel
} from "firebase/firestore";
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  fetchSignInMethodsForEmail
} from "firebase/auth";
import defaultFirebaseConfig from "../firebase-applet-config.json";
import { Message } from "./types";

// Dynamic configuration preferring environment variables (VITE_FIREBASE_*) with fallback to firebase-applet-config.json
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || defaultFirebaseConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || defaultFirebaseConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || defaultFirebaseConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || defaultFirebaseConfig.storageBucket,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || defaultFirebaseConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || defaultFirebaseConfig.appId,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || defaultFirebaseConfig.measurementId || "",
  firestoreDatabaseId: import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || (defaultFirebaseConfig as any).firestoreDatabaseId || "(default)"
};

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Silence internal Firestore SDK console warning/error streams to prevent repetitious quota-exhausted logs
setLogLevel("silent");

// Initialize Cloud Firestore and export it referencing the database ID
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Firebase Storage is not provisioned natively by AI Studio, we handle large files via Google Drive instead.


// Gracefully shut down Firestore to completely stop any background write retry loops in the SDK

// Validate connection and detect server-side quota exhaustion on boot


// Initialize Firebase Auth
export const auth = getAuth(app);

// Flag to indicate if we are in the middle of a sign-in flow.
let isSigningIn = false;
// Cache the access token in memory.
let cachedAccessToken: string | null = null;

// =============================================================
// TOKEN STORAGE & ACCOUNT ISOLATION (Least-Privilege & Per-UID)
// =============================================================

export const getDriveToken = (uid?: string): string | null => {
  const targetUid = uid || auth?.currentUser?.uid;
  if (!targetUid) return null;
  try {
    return sessionStorage.getItem(`jarvis_drive_token_${targetUid}`) || null;
  } catch (_) {
    return null;
  }
};

export const setDriveToken = (token: string, uid?: string): void => {
  const targetUid = uid || auth?.currentUser?.uid;
  if (!targetUid) return;
  try {
    sessionStorage.setItem(`jarvis_drive_token_${targetUid}`, token);
    sessionStorage.removeItem("jarvis_drive_token");
    localStorage.removeItem("jarvis_drive_token");
    localStorage.removeItem(`jarvis_drive_token_${targetUid}`);
  } catch (_) {}
};

export const getGmailToken = (uid?: string): string | null => {
  const targetUid = uid || auth?.currentUser?.uid;
  if (!targetUid) return null;
  try {
    return sessionStorage.getItem(`jarvis_gmail_token_${targetUid}`) || null;
  } catch (_) {
    return null;
  }
};

export const setGmailToken = (token: string, uid?: string): void => {
  const targetUid = uid || auth?.currentUser?.uid;
  if (!targetUid) return;
  try {
    sessionStorage.setItem(`jarvis_gmail_token_${targetUid}`, token);
    sessionStorage.removeItem("jarvis_gmail_token");
    localStorage.removeItem("jarvis_gmail_token");
    localStorage.removeItem(`jarvis_gmail_token_${targetUid}`);
  } catch (_) {}
};

export const getCalendarToken = (uid?: string): string | null => {
  const targetUid = uid || auth?.currentUser?.uid;
  if (!targetUid) return null;
  try {
    return sessionStorage.getItem(`jarvis_calendar_token_${targetUid}`) || null;
  } catch (_) {
    return null;
  }
};

export const setCalendarToken = (token: string, uid?: string): void => {
  const targetUid = uid || auth?.currentUser?.uid;
  if (!targetUid) return;
  try {
    sessionStorage.setItem(`jarvis_calendar_token_${targetUid}`, token);
    sessionStorage.removeItem("jarvis_calendar_token");
    localStorage.removeItem("jarvis_calendar_token");
    localStorage.removeItem(`jarvis_calendar_token_${targetUid}`);
  } catch (_) {}
};

export const clearAllWorkspaceTokens = (uid?: string): void => {
  const targetUid = uid || auth?.currentUser?.uid;
  try {
    if (targetUid) {
      sessionStorage.removeItem(`jarvis_drive_token_${targetUid}`);
      sessionStorage.removeItem(`jarvis_gmail_token_${targetUid}`);
      sessionStorage.removeItem(`jarvis_calendar_token_${targetUid}`);
      localStorage.removeItem(`jarvis_drive_token_${targetUid}`);
      localStorage.removeItem(`jarvis_gmail_token_${targetUid}`);
      localStorage.removeItem(`jarvis_calendar_token_${targetUid}`);
    }
    // Deep wipe: iterate and remove any lingering jarvis_*_token keys across both storages
    const storageTargets = [sessionStorage, localStorage];
    storageTargets.forEach(storage => {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < storage.length; i++) {
          const k = storage.key(i);
          if (k && (
            k === "jarvis_drive_token" ||
            k === "jarvis_gmail_token" ||
            k === "jarvis_calendar_token" ||
            k.startsWith("jarvis_drive_token_") ||
            k.startsWith("jarvis_gmail_token_") ||
            k.startsWith("jarvis_calendar_token_")
          )) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach(k => storage.removeItem(k));
      } catch (_) {}
    });
  } catch (_) {}
};

export const revokeGoogleToken = async (token: string | null): Promise<void> => {
  if (!token) return;
  try {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" }
    });
  } catch (e) {
    console.warn("[OAuth] Token revocation request:", e);
  }
};

let currentAuthUid: string | null = null;

// Initialize auth state listener. Call this on app load.
export const initAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      // Account switch detection: if previous account existed and changed, wipe previous account's tokens
      if (currentAuthUid && currentAuthUid !== user.uid) {
        clearAllWorkspaceTokens(currentAuthUid);
      }
      currentAuthUid = user.uid;

      const isGoogle = user.providerData.some(p => p.providerId === "google.com");
      if (isGoogle) {
        // Isolated lookup: only retrieve session token scoped to this specific authenticated UID
        const storedToken = getDriveToken(user.uid);
        if (storedToken) {
          cachedAccessToken = storedToken;
          if (onAuthSuccess) onAuthSuccess(user, storedToken);
        } else {
          cachedAccessToken = null;
          if (!isSigningIn) {
            if (onAuthSuccess) onAuthSuccess(user, null);
          }
        }
      } else {
        // Email/Password login user
        if (onAuthSuccess) onAuthSuccess(user, null);
      }
    } else {
      if (currentAuthUid) {
        clearAllWorkspaceTokens(currentAuthUid);
      }
      currentAuthUid = null;
      cachedAccessToken = null;
      clearAllWorkspaceTokens();
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Must be called from a button click or user interaction for basic login.
// Least privilege: requests ONLY basic Google profile & email identity scopes.
export const googleSignIn = async (): Promise<{ user: User; accessToken: string | null } | null> => {
  try {
    isSigningIn = true;
    const basicProvider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, basicProvider);
    return { user: result.user, accessToken: null };
  } catch (error: any) {
    throw error;
  } finally {
    isSigningIn = false;
  }
};

// Explicit Opt-In: Request Google Drive permissions with least privilege
// - drive.file: Allows app to create and manage its own 'JARVIS AI Archive' folder and attachments.
// - drive.readonly: Allows AI to search and read user files on explicit query.
// - Avoids full 'https://www.googleapis.com/auth/drive' which grants destructive write/delete access across entire Drive.
export const connectGoogleDrive = async (): Promise<{ accessToken: string }> => {
  try {
    const provider = new GoogleAuthProvider();
    provider.addScope("https://www.googleapis.com/auth/drive.file");
    provider.addScope("https://www.googleapis.com/auth/drive.readonly");
    provider.setCustomParameters({ prompt: "consent", access_type: "offline" });

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Failed to acquire Google Drive authorization token");
    }

    const token = credential.accessToken;
    cachedAccessToken = token;
    const uid = auth?.currentUser?.uid || result.user.uid;
    setDriveToken(token, uid);

    return { accessToken: token };
  } catch (error: any) {
    console.error("connectGoogleDrive error:", error);
    throw error;
  }
};

export const disconnectGoogleDrive = async (uid?: string): Promise<void> => {
  const targetUid = uid || auth?.currentUser?.uid;
  const token = getDriveToken(targetUid);
  if (token) {
    revokeGoogleToken(token).catch(() => {});
  }
  if (targetUid) {
    try {
      sessionStorage.removeItem(`jarvis_drive_token_${targetUid}`);
      localStorage.removeItem(`jarvis_drive_token_${targetUid}`);
    } catch (_) {}
  }
  try {
    sessionStorage.removeItem("jarvis_drive_token");
    localStorage.removeItem("jarvis_drive_token");
  } catch (_) {}
  cachedAccessToken = null;
};

// Explicit Opt-In: Connect Gmail with least-privilege
// - Default: 'gmail.readonly' to read/summarize incoming transmissions.
// - 'gmail.send' is requested ONLY when enableSend is explicitly true.
export const connectGoogleGmail = async (enableSend = false): Promise<{ accessToken: string }> => {
  try {
    const provider = new GoogleAuthProvider();
    provider.addScope("https://www.googleapis.com/auth/gmail.readonly");
    if (enableSend) {
      provider.addScope("https://www.googleapis.com/auth/gmail.send");
    }
    provider.setCustomParameters({ prompt: "consent", access_type: "offline" });

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Failed to acquire Gmail authorization token");
    }

    const token = credential.accessToken;
    const uid = auth?.currentUser?.uid || result.user.uid;
    setGmailToken(token, uid);

    return { accessToken: token };
  } catch (error: any) {
    console.error("connectGoogleGmail error:", error);
    throw error;
  }
};

export const disconnectGoogleGmail = async (uid?: string): Promise<void> => {
  const targetUid = uid || auth?.currentUser?.uid;
  const token = getGmailToken(targetUid);
  if (token) {
    revokeGoogleToken(token).catch(() => {});
  }
  if (targetUid) {
    try {
      sessionStorage.removeItem(`jarvis_gmail_token_${targetUid}`);
      localStorage.removeItem(`jarvis_gmail_token_${targetUid}`);
    } catch (_) {}
  }
  try {
    sessionStorage.removeItem("jarvis_gmail_token");
    localStorage.removeItem("jarvis_gmail_token");
  } catch (_) {}
};

// Explicit Opt-In: Connect Google Calendar with least-privilege
// - Default: 'calendar.readonly' to read upcoming agenda and events.
// - 'calendar.events' is requested ONLY when enableEvents is explicitly true.
export const connectGoogleCalendar = async (enableEvents = false): Promise<{ accessToken: string }> => {
  try {
    const provider = new GoogleAuthProvider();
    provider.addScope("https://www.googleapis.com/auth/calendar.readonly");
    if (enableEvents) {
      provider.addScope("https://www.googleapis.com/auth/calendar.events");
    }
    provider.setCustomParameters({ prompt: "consent", access_type: "offline" });

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Failed to acquire Google Calendar authorization token");
    }

    const token = credential.accessToken;
    const uid = auth?.currentUser?.uid || result.user.uid;
    setCalendarToken(token, uid);

    return { accessToken: token };
  } catch (error: any) {
    console.error("connectGoogleCalendar error:", error);
    throw error;
  }
};

export const disconnectGoogleCalendar = async (uid?: string): Promise<void> => {
  const targetUid = uid || auth?.currentUser?.uid;
  const token = getCalendarToken(targetUid);
  if (token) {
    revokeGoogleToken(token).catch(() => {});
  }
  if (targetUid) {
    try {
      sessionStorage.removeItem(`jarvis_calendar_token_${targetUid}`);
      localStorage.removeItem(`jarvis_calendar_token_${targetUid}`);
    } catch (_) {}
  }
  try {
    sessionStorage.removeItem("jarvis_calendar_token");
    localStorage.removeItem("jarvis_calendar_token");
  } catch (_) {}
};

// Legacy alias for compatibility
export const connectGoogleWorkspace = connectGoogleDrive;
export const disconnectGoogleWorkspace = disconnectGoogleDrive;


// Sign in with email and password
export const emailSignInClick = async (email: string, password: string): Promise<User> => {
  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    return credential.user;
  } catch (error: any) {
    console.warn("Email sign in validation:", error?.code || error?.message);
    throw error;
  }
};

// Sign up with email, password, and custom username/displayName
export const emailSignUpClick = async (email: string, password: string, displayName: string): Promise<User> => {
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, {
      displayName: displayName.trim()
    });
    await credential.user.reload();
    return auth.currentUser || credential.user;
  } catch (error: any) {
    console.warn("Email sign up validation:", error?.code || error?.message);
    throw error;
  }
};

// Send password reset email
export const sendPasswordReset = async (email: string): Promise<string> => {
  try {
    const methods = await fetchSignInMethodsForEmail(auth, email);
    if (methods.includes("password")) {
      await sendPasswordResetEmail(auth, email);
      return "SUCCESS_PASSWORD";
    } else if (methods.includes("google.com")) {
      return "GOOGLE_ONLY";
    } else {
      // If there are other methods or empty array, try sending anyway just in case
      try {
        await sendPasswordResetEmail(auth, email);
      } catch (e) {
        console.warn("sendPasswordResetEmail failed in fallback:", e);
      }
      return "SAFE_MESSAGE";
    }
  } catch (error: any) {
    console.warn("fetchSignInMethodsForEmail error:", error);
    const errCode = error.code || "";
    const errMsg = error.message || "";
    
    // Pass standard handleable errors up to the caller
    if (errCode === "auth/invalid-email" || errMsg.includes("invalid-email")) {
      throw error;
    }
    if (errCode === "auth/user-not-found" || errMsg.includes("user-not-found")) {
      throw error;
    }
    if (errCode === "auth/too-many-requests" || errMsg.includes("too-many-requests")) {
      throw error;
    }

    // Otherwise, provider lookup is blocked/restricted. Fallback to sending reset email directly
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (e: any) {
      console.warn("sendPasswordResetEmail fallback nested error:", e);
      const subCode = e.code || "";
      const subMsg = e.message || "";
      if (subCode === "auth/invalid-email" || subMsg.includes("invalid-email")) {
        throw e;
      }
      if (subCode === "auth/user-not-found" || subMsg.includes("user-not-found")) {
        throw e;
      }
      if (subCode === "auth/too-many-requests" || subMsg.includes("too-many-requests")) {
        throw e;
      }
    }
    return "SAFE_MESSAGE";
  }
};

// Update existing authenticated user's display name inside Firebase Authentication
export const updateAuthDisplayName = async (newDisplayName: string): Promise<void> => {
  try {
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, {
        displayName: newDisplayName.trim()
      });
      await auth.currentUser.reload();
      console.log("Firebase Auth user's display name successfully updated to:", newDisplayName);
    }
  } catch (error) {
    console.warn("Failed to update display name in Firebase Auth:", error);
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const setAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

export const logout = async () => {
  const uid = auth?.currentUser?.uid || currentAuthUid;
  clearAllWorkspaceTokens(uid || undefined);
  await auth.signOut();
  cachedAccessToken = null;
  currentAuthUid = null;
};

// ----------------------------------------------------
// Firestore Hardened Error Handler
// ----------------------------------------------------
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): void {
  const errMsg = error instanceof Error ? error.message : String(error);
  const lowerMsg = errMsg.toLowerCase();
  const isDocumentSizeError = lowerMsg.includes("maximum allowed size") || lowerMsg.includes("1,048,576") || lowerMsg.includes("document size");
  
  const isQuota = 
    !isDocumentSizeError && (
      lowerMsg.includes("quota exceeded") || 
      lowerMsg.includes("resource-exhausted") || 
      lowerMsg.includes("resource_exhausted") ||
      lowerMsg.includes("daily limit") ||
      lowerMsg.includes("quota exhausted")
    );


  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth?.currentUser?.uid || null,
      email: auth?.currentUser?.email || null,
    },
    operationType,
    path
  };
  console.warn('Firestore Operation Notification: ', JSON.stringify(errInfo));
  
  // Log Firestore notifications safely instead of crashing the client runtime container
  console.error("Firestore error experienced:", JSON.stringify(errInfo));
}

// Helper to convert operator name to a clean document ID path key
export function getUserDocId(): string | null {
  if (auth?.currentUser?.uid) {
    return auth.currentUser.uid;
  }
  return null;
}

// Check if write quota is exceeded or database is terminated

// Enable network (with automatic page-level rehydration for terminated clients)

// Disable network

// Safe Clipboard copy helper with standard fallback for frame-based iframe environments
export async function safeCopyToClipboard(text: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  
  // Try navigator.clipboard.writeText first
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      console.warn("navigator.clipboard.writeText failed, using textarea fallback:", err);
    }
  }
  
  // Fallback to legacy textarea copy (works even when document is not focused)
  try {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.top = "0";
    textArea.style.left = "0";
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const successful = document.execCommand("copy");
    document.body.removeChild(textArea);
    return !!successful;
  } catch (err) {
    console.error("Textarea copy fallback failed:", err);
  }
  return false;
}

/**
 * Prunes the stringified chat history items if they exceed a target size.
 * This prevents hitting the 1MB Firestore document limit by retaining the most
 * recent sessions, and within those sessions, the most recent messages.
 */
export function pruneChatHistoryItemsStr(jsonStr: string, maxSizeBytes: number = 300 * 1024): string {
  try {
    if (!jsonStr) {
      return jsonStr;
    }
    
    // Parse the sessions
    let sessions = JSON.parse(jsonStr);
    if (!Array.isArray(sessions)) {
      return jsonStr;
    }

    // Clone sessions to avoid mutability side effects
    sessions = JSON.parse(JSON.stringify(sessions));

    // Pre-pass: Strip out extremely large base64 strings and attachment payloads to prevent Firestore 1MB limits
    sessions.forEach((sess: any) => {
      if (sess && Array.isArray(sess.messages)) {
        sess.messages.forEach((m: any) => {
          if (m) {
            // Strip large attachments (base64 or long data strings)
            if (m.attachment && m.attachment.length > 10 * 1024) {
              m.attachment = "[Attachment removed to conserve database quota]";
            }
            // Strip large canvas code strings if any single message exceeds 30KB
            if (m.canvasCodeText && m.canvasCodeText.length > 30 * 1024) {
              m.canvasCodeText = m.canvasCodeText.substring(0, 5000) + "\n\n... [Code truncated to conserve cloud storage space] ...";
            }
          }
        });
      }
    });

    if (JSON.stringify(sessions).length <= maxSizeBytes) {
      return JSON.stringify(sessions);
    }

    // Phase 1 pruning: Limit to 15 sessions and 15 messages per session
    if (sessions.length > 15) {
      sessions = sessions.slice(-15);
    }
    sessions.forEach((sess: any) => {
      if (sess && Array.isArray(sess.messages) && sess.messages.length > 15) {
        sess.messages = sess.messages.slice(-15);
      }
    });

    let currentStr = JSON.stringify(sessions);
    if (currentStr.length <= maxSizeBytes) {
      console.log(`[Firestore Sync Optimizer] Chat history successfully pruned (Phase 1) to ${Math.round(currentStr.length / 1024)} KB.`);
      return currentStr;
    }

    // Phase 2 pruning: Limit to 8 sessions and 10 messages per session
    if (sessions.length > 8) {
      sessions = sessions.slice(-8);
    }
    sessions.forEach((sess: any) => {
      if (sess && Array.isArray(sess.messages) && sess.messages.length > 10) {
        sess.messages = sess.messages.slice(-10);
      }
    });

    currentStr = JSON.stringify(sessions);
    if (currentStr.length <= maxSizeBytes) {
      console.log(`[Firestore Sync Optimizer] Chat history successfully pruned (Phase 2) to ${Math.round(currentStr.length / 1024)} KB.`);
      return currentStr;
    }

    // Phase 3 pruning: Limit to 4 sessions and 5 messages per session
    if (sessions.length > 4) {
      sessions = sessions.slice(-4);
    }
    sessions.forEach((sess: any) => {
      if (sess && Array.isArray(sess.messages) && sess.messages.length > 5) {
        sess.messages = sess.messages.slice(-5);
      }
    });

    currentStr = JSON.stringify(sessions);
    console.log(`[Firestore Sync Optimizer] Chat history heavily pruned (Phase 3) to ${Math.round(currentStr.length / 1024)} KB.`);
    return currentStr;
  } catch (e) {
    console.error("Error during chatHistoryItemsStr pruning:", e);
    return jsonStr;
  }
}

/**
 * Prunes a single chat session object to strictly comply with Firestore's 1MB document limit (targeting <= 450KB).
 * - Strips huge base64 attachments, large generated visual URLs, and oversized code payloads
 * - Keeps the most recent messages if total size exceeds limit
 */

// 1. Sync Profile Data to Google Cloud Realtime

// ==========================================
// ACCESS CONTROL & ADMIN WHITELIST SERVICES
// ==========================================

export const ADMIN_EMAIL = (import.meta.env.VITE_OPERATOR_EMAIL || "").toLowerCase().trim();

/**
 * Check if the given email is the primary master operator / admin
 */
export const isUserAdmin = (email?: string | null): boolean => {
  if (!email || !ADMIN_EMAIL) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
};

/**
 * Check authorization status of a user in Firestore
 * - Admin is always authorized immediately
 * - Normal users check /authorized_users/{userDocId}
 */
export const checkUserAuthorization = async (
  email: string
): Promise<{ isAuthorized: boolean; status: "active" | "revoked" | "not_found"; role?: string; name?: string }> => {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!cleanEmail) {
    return { isAuthorized: false, status: "not_found" };
  }

  // Admin is always implicitly active
  if (cleanEmail === ADMIN_EMAIL.toLowerCase()) {
    return { isAuthorized: true, status: "active", role: "admin", name: "Mohit Khan" };
  }

  try {
    const userDocRef = doc(db, "authorized_users", cleanEmail);
    const userDoc = await getDoc(userDocRef);

    if (userDoc.exists()) {
      const data = userDoc.data();
      const status = data.status || "active";
      let userName = data.name || "";
      
      // If name in authorized_users is empty or fallback email, check access_requests
      if (!userName || userName === cleanEmail) {
        try {
          const reqDocRef = doc(db, "access_requests", cleanEmail);
          const reqDoc = await getDoc(reqDocRef);
          if (reqDoc.exists() && reqDoc.data()?.name) {
            userName = reqDoc.data().name;
          }
        } catch (_) {}
      }

      return {
        isAuthorized: status === "active",
        status: status as "active" | "revoked",
        role: data.role || "user",
        name: userName || undefined
      };
    }

    // Even if not authorized yet, check if there is an access_request to retrieve their requested name
    try {
      const reqDocRef = doc(db, "access_requests", cleanEmail);
      const reqDoc = await getDoc(reqDocRef);
      if (reqDoc.exists() && reqDoc.data()?.name) {
        return { isAuthorized: false, status: "not_found", name: reqDoc.data().name };
      }
    } catch (_) {}

    return { isAuthorized: false, status: "not_found" };
  } catch (err) {
    console.warn("checkUserAuthorization lookup error:", err);
    return { isAuthorized: false, status: "not_found" };
  }
};

/**
 * Submit or update an access request from a guest or new user
 */
export const submitAccessRequest = async (
  email: string,
  name: string,
  note?: string
): Promise<{ success: boolean; message: string }> => {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!cleanEmail) {
    return { success: false, message: "Valid email is required" };
  }

  try {
    const reqRef = doc(db, "access_requests", cleanEmail);
    await setDoc(reqRef, {
      id: cleanEmail,
      email: cleanEmail,
      name: (name || cleanEmail).trim(),
      requestedAt: new Date().toISOString(),
      status: "pending",
      note: note || "Access requested via login screen"
    }, { merge: true });

    return { success: true, message: "Access request successfully submitted to operator." };
  } catch (err: any) {
    console.error("submitAccessRequest error:", err);
    return { success: false, message: err.message || "Failed to submit request" };
  }
};

/**
 * Approve a user and add to authorized_users whitelist
 */
export const approveUserAccess = async (
  email: string,
  name?: string,
  notes?: string
): Promise<boolean> => {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!cleanEmail) return false;

  try {
    const authDocRef = doc(db, "authorized_users", cleanEmail);
    await setDoc(authDocRef, {
      id: cleanEmail,
      email: cleanEmail,
      name: name || cleanEmail,
      role: "user",
      status: "active",
      approvedAt: new Date().toISOString(),
      addedBy: ADMIN_EMAIL,
      notes: notes || "",
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString()
    }, { merge: true });

    // Also update request document status if exists
    try {
      const reqRef = doc(db, "access_requests", cleanEmail);
      await setDoc(reqRef, { status: "approved" }, { merge: true });
    } catch (_) {}

    return true;
  } catch (err) {
    console.error("approveUserAccess error:", err);
    return false;
  }
};

/**
 * Revoke user access (disables app access without deleting profile)
 */
export const revokeUserAccess = async (email: string): Promise<boolean> => {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!cleanEmail || cleanEmail === ADMIN_EMAIL.toLowerCase()) return false;

  try {
    const authDocRef = doc(db, "authorized_users", cleanEmail);
    await setDoc(authDocRef, {
      status: "revoked",
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (err) {
    console.error("revokeUserAccess error:", err);
    return false;
  }
};

/**
 * Completely delete user from authorized list
 */
export const deleteUserAccess = async (email: string): Promise<boolean> => {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!cleanEmail || cleanEmail === ADMIN_EMAIL.toLowerCase()) return false;

  try {
    const authDocRef = doc(db, "authorized_users", cleanEmail);
    await deleteDoc(authDocRef);

    // Also remove any request doc
    try {
      const reqRef = doc(db, "access_requests", cleanEmail);
      await deleteDoc(reqRef);
    } catch (_) {}

    return true;
  } catch (err) {
    console.error("deleteUserAccess error:", err);
    return false;
  }
};

/**
 * Reject an access request
 */
export const rejectAccessRequest = async (email: string): Promise<boolean> => {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!cleanEmail) return false;

  try {
    const reqRef = doc(db, "access_requests", cleanEmail);
    await setDoc(reqRef, { status: "rejected" }, { merge: true });
    return true;
  } catch (err) {
    console.error("rejectAccessRequest error:", err);
    return false;
  }
};
