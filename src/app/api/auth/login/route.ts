import { AUTH_BASE, SCOPES, challengeFor, clientId, random, setFlow } from "@/lib/quranId";

// Start Quran ID sign-in: PKCE verifier and state kept in a short sealed cookie.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const backParam = url.searchParams.get("back") ?? "/loop";
  const back = /^\/[a-z]*$/.test(backParam) ? backParam : "/loop";
  const verifier = random(48);
  const state = random(16);
  const nonce = random(16);
  await setFlow({ verifier, state, nonce, back });
  const auth = new URL(`${AUTH_BASE}/oauth2/auth`);
  auth.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId(),
    redirect_uri: `${url.origin}/api/auth/callback`,
    scope: SCOPES,
    state,
    nonce,
    code_challenge: challengeFor(verifier),
    code_challenge_method: "S256",
  }).toString();
  return Response.redirect(auth.toString(), 302);
}
