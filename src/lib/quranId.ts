import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";

// Quran ID: optional sign-in with a Quran.com account (OAuth2 + PKCE), so
// what a reader does in Takrar also counts on Quran.com: activity days build
// their streak, reading sessions let them continue where they stopped.
// Production user access is still in review, so sign-in uses pre-live unless
// QF_AUTH_ENV=production.
const PROD = process.env.QF_AUTH_ENV === "production";
export const AUTH_ENV = PROD ? "production" : "prelive";
const CLIENT_ID = (PROD ? process.env.QF_PROD_CLIENT_ID : process.env.QF_CLIENT_ID) ?? "";
const CLIENT_SECRET = (PROD ? process.env.QF_PROD_CLIENT_SECRET : process.env.QF_CLIENT_SECRET) ?? "";
export const AUTH_BASE = PROD ? "https://oauth2.quran.foundation" : "https://prelive-oauth2.quran.foundation";
const USER_API = PROD ? "https://apis.quran.foundation/auth" : "https://apis-prelive.quran.foundation/auth";
export const SCOPES = "openid offline_access user streak activity_day reading_session bookmark";
export const clientId = () => CLIENT_ID;

const SESSION = "takrar_qid";
const FLOW = "takrar_qid_flow";
const secure = process.env.NODE_ENV === "production";

// The session cookie is sealed (AES-256-GCM) so tokens can't be read or changed in the browser.
const key = () => createHash("sha256").update(`takrar-session:${CLIENT_SECRET}`).digest();
export function seal(data: unknown) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(data), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}
export function unseal<T>(value: string | undefined): T | null {
  if (!value) return null;
  try {
    const raw = Buffer.from(value, "base64url");
    const d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8")) as T;
  } catch {
    return null;
  }
}

export type Session = { access: string; refresh?: string; expiresAt: number; name: string };
export type Flow = { verifier: string; state: string; nonce: string; back: string };

export const base64url = (b: Buffer) => b.toString("base64url");
export const challengeFor = (verifier: string) => base64url(createHash("sha256").update(verifier).digest());
export const random = (n = 32) => base64url(randomBytes(n));

export async function setFlow(flow: Flow) {
  (await cookies()).set(FLOW, seal(flow), { httpOnly: true, secure, sameSite: "lax", path: "/api/auth", maxAge: 600 });
}
export async function takeFlow() {
  const store = await cookies();
  const flow = unseal<Flow>(store.get(FLOW)?.value);
  store.delete({ name: FLOW, path: "/api/auth" });
  return flow;
}

async function writeSession(s: Session) {
  (await cookies()).set(SESSION, seal(s), {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}
export async function clearSession() {
  (await cookies()).delete(SESSION);
}

type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number; id_token?: string };

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch(`${AUTH_BASE}/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(params),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Quran ID token request failed: ${res.status}`);
  return (await res.json()) as TokenResponse;
}

// A first name from the ID token, only to greet the reader. Nothing else is kept.
function nameFrom(idToken?: string) {
  try {
    const claims = JSON.parse(Buffer.from(idToken!.split(".")[1], "base64url").toString("utf8"));
    return String(claims.first_name ?? claims.given_name ?? claims.name ?? "").split(" ")[0] || "Reader";
  } catch {
    return "Reader";
  }
}

export async function finishSignIn(code: string, verifier: string, redirectUri: string) {
  const t = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri, code_verifier: verifier });
  await writeSession({
    access: t.access_token,
    refresh: t.refresh_token,
    expiresAt: Date.now() + t.expires_in * 1000,
    name: nameFrom(t.id_token),
  });
}

// The current session, refreshed when its access token is about to run out.
// Only call from a route handler (it may rewrite the cookie).
export async function getSession(): Promise<Session | null> {
  const s = unseal<Session>((await cookies()).get(SESSION)?.value);
  if (!s) return null;
  if (Date.now() < s.expiresAt - 60_000) return s;
  if (!s.refresh) return null;
  try {
    const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: s.refresh });
    const next = { ...s, access: t.access_token, refresh: t.refresh_token ?? s.refresh, expiresAt: Date.now() + t.expires_in * 1000 };
    await writeSession(next);
    return next;
  } catch {
    await clearSession();
    return null;
  }
}

export async function userApi<T>(s: Session, path: string, init: RequestInit & { tz?: string } = {}) {
  const res = await fetch(`${USER_API}${path}`, {
    ...init,
    headers: {
      "x-auth-token": s.access,
      "x-client-id": CLIENT_ID,
      "Content-Type": "application/json",
      ...(init.tz ? { "x-timezone": init.tz } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Quran ID ${path} failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}
