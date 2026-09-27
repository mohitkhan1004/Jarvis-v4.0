import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // 96 bits standard for AES-GCM

function getEncryptionKey(): Buffer {
  const secretHex = process.env.ENCRYPTION_SECRET;
  if (!secretHex || typeof secretHex !== "string" || secretHex.trim().length !== 64) {
    const errorMsg =
      "FATAL_CONFIG_ERROR: ENCRYPTION_SECRET environment variable is missing or invalid. " +
      "It must be a 64-character random hex string (32 bytes). " +
      "Generate once with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\" — " +
      "never change this after keys are encrypted, or all saved keys become unreadable.";
    console.error(`\n========================================\n${errorMsg}\n========================================\n`);
    throw new Error(errorMsg);
  }
  return Buffer.from(secretHex.trim(), "hex");
}

/**
 * Validates that ENCRYPTION_SECRET is present and valid.
 * Fails fast at server startup.
 */
export function validateEncryptionConfig(): void {
  getEncryptionKey();
  console.log("[Crypto Engine] Server ENCRYPTION_SECRET verified (AES-256-GCM active).");
}

/**
 * Encrypts a plaintext secret using AES-256-GCM.
 * Generates a random 12-byte IV per call.
 * Returns a colon-separated string: iv:authTag:ciphertext (base64 encoded).
 */
export function encryptSecret(plaintext: string): string {
  if (!plaintext || typeof plaintext !== "string") {
    throw new Error("ENCRYPTION_ERROR: Plaintext must be a non-empty string.");
  }

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let ciphertext = cipher.update(plaintext, "utf8", "base64");
  ciphertext += cipher.final("base64");
  const authTag = cipher.getAuthTag();

  return `${iv.toString("base64")}:${authTag.toString("base64")}:${ciphertext}`;
}

/**
 * Decrypts a stored secret string formatted as: iv:authTag:ciphertext.
 * Throws a clear error if ENCRYPTION_SECRET is missing or decryption/authentication fails.
 */
export function decryptSecret(stored: string): string {
  if (!stored || typeof stored !== "string") {
    throw new Error("DECRYPTION_ERROR: Stored secret string cannot be empty.");
  }

  const parts = stored.split(":");
  if (parts.length !== 3) {
    throw new Error("DECRYPTION_ERROR: Invalid stored secret format. Expected iv:authTag:ciphertext.");
  }

  const [ivBase64, authTagBase64, ciphertextBase64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivBase64, "base64");
  const authTag = Buffer.from(authTagBase64, "base64");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  try {
    let decrypted = decipher.update(ciphertextBase64, "base64", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  } catch (err: any) {
    throw new Error(`DECRYPTION_ERROR: Decryption or authentication failed (${err?.message || "Invalid or rotated secret"}).`);
  }
}
