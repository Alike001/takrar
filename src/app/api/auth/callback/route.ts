import { finishSignIn, takeFlow } from "@/lib/quranId";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const flow = await takeFlow();
  const back = flow?.back ?? "/loop";
  const fail = (why: string) => Response.redirect(`${url.origin}${back}?signin=${why}`, 302);
  if (url.searchParams.get("error")) return fail("cancelled");
  const code = url.searchParams.get("code");
  if (!flow || !code || url.searchParams.get("state") !== flow.state) return fail("expired");
  try {
    await finishSignIn(code, flow.verifier, `${url.origin}/api/auth/callback`);
  } catch (e) {
    console.error(e);
    return fail("failed");
  }
  return Response.redirect(`${url.origin}${back}?signin=ok`, 302);
}
