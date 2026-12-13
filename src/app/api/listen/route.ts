import { fromMuLaw, listen } from "@/lib/listener.server";

// The Quran listener. The phone sends a stretch of recitation (16 kHz,
// μ-law); back come the letters' likelihoods. Nothing is stored.
export const maxDuration = 30;
// Close to West Africa and Europe: most of the wait is the trip, not the model.
export const preferredRegion = "lhr1";

const MAX_BYTES = 16000 * 20; // 20 seconds

export async function POST(req: Request) {
  const body = new Uint8Array(await req.arrayBuffer());
  if (!body.length || body.length > MAX_BYTES) return new Response("Send 0.5 to 20 seconds of audio.", { status: 400 });
  try {
    const out = await listen(fromMuLaw(body));
    return new Response(out, { headers: { "content-type": "application/octet-stream", "cache-control": "no-store" } });
  } catch (e) {
    console.error("listen failed", e);
    return new Response("The listener could not run.", { status: 500 });
  }
}
