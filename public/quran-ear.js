// Takrar's Quran listener, run in a worker off the page's main thread.
// It uses Tarteel's Quran speech model (tarteel-ai/whisper-base-ar-quran,
// Apache-2.0, in the ONNX build by yaltaieh) on the reader's own device.
// The audio never leaves the phone, and after the first download the
// browser keeps the model, so it works without a connection.
import { env, pipeline } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";

const MODEL = "yaltaieh/whisper-base-ar-quran-onnx";
env.allowLocalModels = false;
env.useBrowserCache = true;

let asr = null;

function load() {
  if (!asr) {
    asr = pipeline("automatic-speech-recognition", MODEL, {
      dtype: "q8",
      device: "wasm",
      progress_callback: (p) => {
        if (p.status === "progress") postMessage({ type: "progress", file: p.file, loaded: p.loaded, total: p.total });
      },
    });
    asr.catch(() => (asr = null));
  }
  return asr;
}

// A word said three times or more in a row is the model looping.
function dedupe(text) {
  const out = [];
  for (const x of text.trim().split(/\s+/)) {
    const n = out.length;
    if (n >= 2 && out[n - 1] === x && out[n - 2] === x) continue;
    out.push(x);
  }
  return out.join(" ");
}

self.onmessage = async (e) => {
  const m = e.data;
  try {
    const model = await load();
    if (m.type === "load") return postMessage({ type: "ready" });
    const seconds = m.audio.length / 16000;
    const out = await model(m.audio, {
      language: "arabic",
      task: "transcribe",
      // Vowelled Arabic takes many tokens a word. The cap only stops the
      // model looping on a long-held word.
      max_new_tokens: Math.min(440, Math.ceil(seconds * 18) + 40),
    });
    const text = (Array.isArray(out) ? out[0] : out).text ?? "";
    postMessage({ type: "heard", id: m.id, text: dedupe(text) });
  } catch (err) {
    postMessage({ type: "error", id: m.type === "hear" ? m.id : -1, message: String(err) });
  }
};
