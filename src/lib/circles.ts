import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";

export const KEY = /^\d{1,3}:\d{1,3}$/;
export const KINDS = new Set(["read", "listen", "memorise", "recite", "clean"]);
// Codes without look-alike letters, easy to read out to a class.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const newCode = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
export const newToken = () => randomBytes(24).toString("base64url");
export const hash = (t: string) => createHash("sha256").update(t).digest("hex");
export const cleanName = (s: unknown, max = 40) =>
  typeof s === "string" ? s.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "";
export const validCode = (c: string) => /^[A-Z2-9]{6}$/.test(c);

// A goal from the browser: memorise or read, inside one surah.
export function parseGoal(g: unknown): { kind: string; ayah: string; ayahTo: string } | null {
  if (!g || typeof g !== "object") return null;
  const { kind, chapter, from, to } = g as Record<string, unknown>;
  const ok = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= max;
  if (!ok(chapter, 114) || !ok(from, 286) || !ok(to, 286) || to < from) return null;
  return { kind: kind === "read" ? "read" : "memorise", ayah: `${chapter}:${from}`, ayahTo: `${chapter}:${to}` };
}
