import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { AUTH_SECRET_VALUE } from "@/lib/auth";

// Gmail refresh tokens are stored encrypted, so the database alone can't read mail.
function key() {
  return createHash("sha256").update(`staff-admin-gmail:${AUTH_SECRET_VALUE}`).digest();
}

export function seal(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64url")).join(".");
}

export function unseal(sealed: string) {
  const [iv, tag, data] = sealed.split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
