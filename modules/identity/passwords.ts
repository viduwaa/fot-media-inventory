import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 32;

export function calendarYear(now: Date, timeZone = "Asia/Colombo"): number {
  return Number(
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric" }).format(now),
  );
}

export function passwordsAgree(
  password: string,
  again: string,
): { ok: true } | { ok: false; reason: string } {
  if (password.length < 8) return { ok: false, reason: "password is too short" };
  if (password !== again) return { ok: false, reason: "passwords do not match" };
  return { ok: true };
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, KEY_LENGTH).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function passwordMatches(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [kind, salt, hash] = stored.split(":");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const next = scryptSync(password, salt, KEY_LENGTH);
  const current = Buffer.from(hash, "hex");
  if (next.length !== current.length) return false;
  return timingSafeEqual(next, current);
}
