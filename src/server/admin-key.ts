import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 32;

export function generateAdminKey(): string {
  return randomBytes(24).toString("base64url");
}

export function hashAdminKey(key: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(key, salt, KEY_LENGTH).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyAdminKey(key: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const actual = scryptSync(key, salt, KEY_LENGTH);
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(actual, expected);
}
