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
  orderBy,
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
import firebaseConfig from "../firebase-applet-config.json";
import { Message } from "./types";

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Silence internal Firestore SDK console warning/error streams to prevent repetitious quota-exhausted logs
setLogLevel("silent");

// Initialize Cloud Firestore and export it referencing the database ID
export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId);

// Firebase Storage is not provisioned natively by AI Studio, we handle large files via Google Drive instead.


// Gracefully shut down Firestore to completely stop any background write retry loops in the SDK

// Validate connection and detect server-side quota exhaustion on boot


// Initialize Firebase Auth
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope("https://www.googleapis.com/auth/drive.file");
provider.addScope("https://www.googleapis.com/auth/drive");
provider.setCustomParameters({
  prompt: "consent",
  access_type: "offline"
});

// Flag to indicate if we are in the middle of a sign-in flow.
let isSigningIn = false;
// Cache the access token in memory.
let cachedAccessToken: string | null = null;

// Initialize auth state listener. Call this on app load.
export const initAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      // Is Google user vs Email user
      const isGoogle = user.providerData.some(p => p.providerId === "google.com");
      if (isGoogle) {
        let storedToken = cachedAccessToken;
        if (!storedToken) {
           try { 
             storedToken = sessionStorage.getItem("jarvis_drive_token") || localStorage.getItem("jarvis_drive_token"); 
           } catch(_) {}
        }

        if (storedToken) {
          cachedAccessToken = storedToken;
          if (onAuthSuccess) onAuthSuccess(user, storedToken);
        } else {
          if (!isSigningIn) {
            if (onAuthSuccess) onAuthSuccess(user, null);
          }
        }
      } else {
        // Email/Password login user
        if (onAuthSuccess) onAuthSuccess(user, null);
      }
    } else {
      cachedAccessToken = null;
      try { 
        sessionStorage.removeItem("jarvis_drive_token"); 
        localStorage.removeItem("jarvis_drive_token");
      } catch(_) {}
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Must be called from a button click or user interaction
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Failed to get access token from Firebase Auth");
    }

    cachedAccessToken = credential.accessToken;
    try { 
      sessionStorage.setItem("jarvis_drive_token", cachedAccessToken); 
      localStorage.setItem("jarvis_drive_token", cachedAccessToken);
    } catch(_) {}
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    throw error;
  } finally {
    isSigningIn = false;
  }
};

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
  await auth.signOut();
  cachedAccessToken = null;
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
