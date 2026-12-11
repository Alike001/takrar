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
