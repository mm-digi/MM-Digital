import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { AUTH_SECRET_VALUE } from "@/lib/auth";

// Gmail refresh tokens are stored encrypted, so the database alone can't read mail.
// GMAIL_TOKEN_KEY must be the same locally and on Vercel, because both share one database.
// Tokens sealed before it existed used AUTH_SECRET, which differs between the two, so we
// still try that key when opening old tokens.
const derive = (secret: string) => createHash("sha256").update(`staff-admin-gmail:${secret}`).digest();
const gmailKey = process.env.GMAIL_TOKEN_KEY ? derive(process.env.GMAIL_TOKEN_KEY) : null;
const legacyKey = derive(AUTH_SECRET_VALUE);

export const RECONNECT_MESSAGE = "Gmail needs reconnecting. Press “Reconnect my Gmail” and it’ll pick up where it left off.";

export class UnreadableTokenError extends Error {
  constructor() {
    super(RECONNECT_MESSAGE);
    this.name = "UnreadableTokenError";
  }
}

export function seal(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", gmailKey ?? legacyKey, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64url")).join(".");
}

export function unseal(sealed: string) {
  const [iv, tag, data] = sealed.split(".").map((part) => Buffer.from(part, "base64url"));
  for (const key of gmailKey ? [gmailKey, legacyKey] : [legacyKey]) {
    try {
      const decipher = createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
    } catch {
      // Wrong key: try the next one.
    }
  }
  throw new UnreadableTokenError();
}
