import { listen, samples } from "@/lib/listener.server";

// The Quran listener. The phone sends a stretch of recitation (16 kHz,
// Opus or μ-law); back come the letters' likelihoods. Nothing is stored.
export const maxDuration = 30;

const MAX_BYTES = 16000 * 20; // 20 seconds

export async function POST(req: Request) {
  const body = new Uint8Array(await req.arrayBuffer());
  if (!body.length || body.length > MAX_BYTES) return new Response("Send 0.5 to 20 seconds of audio.", { status: 400 });
  try {
    const out = await listen(await samples(body));
    return new Response(out, { headers: { "content-type": "application/octet-stream", "cache-control": "no-store" } });
  } catch (e) {
    console.error("listen failed", e);
    return new Response("The listener could not run.", { status: 500 });
  }
}
