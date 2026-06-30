import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "crypto";

// Encrypts OAuth access/refresh tokens before they are persisted in
// SocialConnection rows. Uses AES-256-GCM with a key derived from
// TOKEN_ENCRYPTION_KEY so a leaked database dump alone is not enough to
// replay a creator's Instagram/YouTube session.
const ALGO = "aes-256-gcm";

function getKey() {
  const secret = process.env.TOKEN_ENCRYPTION_KEY ?? process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("TOKEN_ENCRYPTION_KEY (or BETTER_AUTH_SECRET) must be set");
  return scryptSync(secret, "reels-playlist-token-salt", 32);
}

export function encryptToken(plainText: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString("base64");
}

export function decryptToken(payload: string): string {
  const raw = Buffer.from(payload, "base64");
  const iv = raw.subarray(0, 12);
  const authTag = raw.subarray(12, 28);
  const encrypted = raw.subarray(28);
  const decipher = createDecipheriv(ALGO, getKey(), iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}
