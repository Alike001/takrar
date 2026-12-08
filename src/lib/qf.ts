import "server-only";

// Quran Foundation Content API client. Runs on the server only, so the client
// secret and access tokens never reach the browser.

// Content (Quran text and audio) uses production keys when they are set: the
// pre-live server only holds Surahs 1 and 2. Quran ID sign-in can stay on
// pre-live until production user access is approved.
const PROD_ID = process.env.QF_PROD_CLIENT_ID;
const PROD_SECRET = process.env.QF_PROD_CLIENT_SECRET;
const ENV =
  (PROD_ID && PROD_SECRET) || process.env.QF_ENV === "production" ? "production" : "prelive";
const CLIENT_ID = PROD_ID && PROD_SECRET ? PROD_ID : process.env.QF_CLIENT_ID;
const CLIENT_SECRET = PROD_ID && PROD_SECRET ? PROD_SECRET : process.env.QF_CLIENT_SECRET;

const AUTH_BASE =
  ENV === "production"
    ? "https://oauth2.quran.foundation"
    : "https://prelive-oauth2.quran.foundation";

const API_BASE =
  ENV === "production"
    ? "https://apis.quran.foundation/content/api/v4"
    : "https://apis-prelive.quran.foundation/content/api/v4";

// New backend apps get granular content scopes instead of `content`.
const SCOPES = "content.quran.read content.audio.read content.translations.read";

let token: { value: string; expiresAt: number } | null = null;

async function getToken(): Promise<string> {
  if (token && Date.now() < token.expiresAt - 60_000) return token.value;

  const id = CLIENT_ID;
  const secret = CLIENT_SECRET;
  if (!id || !secret) throw new Error("Quran Foundation client ID / secret are not set");

  const res = await fetch(`${AUTH_BASE}/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials", scope: SCOPES }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Quran Foundation token request failed: ${res.status}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return token.value;
}

// Small in-memory cache. Quran Foundation terms allow caching content for at
// most 7 days; we keep it for 12 hours.
const CACHE_MS = 12 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; data: unknown }>();

export async function qf<T>(path: string): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data as T;

  const send = async () =>
    fetch(`${API_BASE}${path}`, {
      headers: {
        "x-auth-token": await getToken(),
        "x-client-id": CLIENT_ID!,
      },
      cache: "no-store",
    });

  let res = await send();
  if (res.status === 401) {
    token = null; // token expired early: get a fresh one and retry once
    res = await send();
  }
  if (!res.ok) throw new Error(`Quran Foundation request failed: ${res.status} ${path}`);

  const data = (await res.json()) as T;
  cache.set(path, { at: Date.now(), data });
  return data;
}
