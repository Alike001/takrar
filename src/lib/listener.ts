"use client";

import { unpack, type Heard } from "./ctc";

// Takrar's Quran listener, on the phone side: the microphone, cut into
// phrases at the reader's pauses. Each phrase (and, while the reader is
// still speaking, what they have said of it so far) is sent to Takrar's
// server, which runs the Quran listening model and sends back what it heard.

export const listenerSupported = () =>
  typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof AudioWorkletNode !== "undefined";

// 16-bit audio as μ-law bytes: half the size, still clear for speech.
function toMuLaw(audio: Float32Array) {
  const out = new Uint8Array(audio.length);
  for (let i = 0; i < audio.length; i++) {
    let s = Math.max(-1, Math.min(1, audio[i])) * 32767;
    const sign = s < 0 ? 0x80 : 0;
    if (sign) s = -s;
    s = Math.min(32635, s + 0x84);
    let exp = 7;
    for (let mask = 0x4000; (s & mask) === 0 && exp > 0; mask >>= 1) exp--;
    const mant = (s >> (exp + 3)) & 0x0f;
    out[i] = ~(sign | (exp << 4) | mant) & 0xff;
  }
  return out;
}

// Opus, the voice codec used for calls: about a tenth the size of plain
// audio, so updates reach the server quickly even on a weak connection.
const OPUS: AudioEncoderConfig = { codec: "opus", sampleRate: 16000, numberOfChannels: 1, bitrate: 32000 };
let opusOk: Promise<boolean> | null = null;
const canOpus = () =>
  (opusOk ??=
    typeof AudioEncoder === "undefined" || typeof AudioData === "undefined"
      ? Promise.resolve(false)
      : AudioEncoder.isConfigSupported(OPUS).then(
          (r) => !!r.supported,
          () => false,
        ));

async function toOpus(audio: Float32Array) {
  const packets: Uint8Array[] = [];
  let failed: unknown = null;
  const enc = new AudioEncoder({
    output: (chunk) => {
      const b = new Uint8Array(chunk.byteLength);
      chunk.copyTo(b);
      packets.push(b);
    },
    error: (e) => {
      failed = e;
    },
  });
  enc.configure(OPUS);
  const data = new AudioData({ format: "f32-planar", sampleRate: 16000, numberOfFrames: audio.length, numberOfChannels: 1, timestamp: 0, data: new Float32Array(audio) });
  enc.encode(data);
  data.close();
  await enc.flush();
  enc.close();
  if (failed || !packets.length) throw failed ?? new Error("no opus");
  const size = 4 + packets.reduce((a, p) => a + 2 + p.length, 0);
  const out = new Uint8Array(size);
  out.set([79, 80, 85, 83]); // "OPUS"
  let o = 4;
  for (const p of packets) {
    out[o] = p.length >> 8;
    out[o + 1] = p.length & 0xff;
    out.set(p, o + 2);
    o += 2 + p.length;
  }
  return out;
}

async function encode(audio: Float32Array) {
  if (await canOpus()) {
    try {
      return await toOpus(audio);
    } catch {
      opusOk = Promise.resolve(false);
    }
  }
  return toMuLaw(audio);
}

// Wake the listener before the reader starts, so the first words are quick.
let woken = 0;
export function wakeListener() {
  if (Date.now() - woken < 60_000) return;
  woken = Date.now();
  void canOpus();
  fetch("/api/listen", { method: "POST", body: new Uint8Array(4000).fill(0xff) }).catch(() => {});
}

// What the listener heard in this audio. Throws when the server can't be reached.
export async function hear(audio: Float32Array, signal?: AbortSignal): Promise<Heard> {
  const body = await encode(audio);
  const res = await fetch("/api/listen", { method: "POST", body, signal: signal ?? AbortSignal.timeout(10_000), headers: { "content-type": "application/octet-stream" } });
  if (!res.ok) throw new Error(`listen ${res.status}`);
  return unpack(new Uint8Array(await res.arrayBuffer()));
}

// ---- The microphone, cut into phrases ------------------------------------

const RATE = 16000;
const FRAME = 320; // 20 ms
const END_SILENCE_MS = 650; // a pause this long ends a phrase
const MIN_SPEECH_MS = 250;
const LONG_PHRASE_MS = 3000; // after this, cut at the next short gap between words
const SHORT_GAP_MS = 160;
const MAX_PHRASE_MS = 10000; // keep each piece small for the phone to send
const PARTIAL_MS = 500; // while speaking, send what was said so far this often
const PREROLL = 8; // frames kept from before the voice starts (160 ms)

export type Phrase = { audio: Float32Array; paused: boolean }; // paused: the reader stopped here

const WORKLET = `
class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(2048); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) for (let i = 0; i < ch.length; i++) {
      this.buf[this.n++] = ch[i];
      if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice(0)); this.n = 0; }
    }
    return true;
  }
}
registerProcessor("takrar-tap", Tap);`;

// Listen, and call `onPhrase` with each phrase when the reader pauses, and
// `onPartial` with the phrase so far while they are still speaking.
export async function openMic(
  onPhrase: (p: Phrase) => void,
  onLevel?: (speaking: boolean) => void,
  onPartial?: (audio: Float32Array) => void,
) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const ctx = new AudioContext();
  void ctx.resume();
  const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
  await ctx.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
  const src = ctx.createMediaStreamSource(stream);
  const tap = new AudioWorkletNode(ctx, "takrar-tap");
  src.connect(tap);
  const ratio = ctx.sampleRate / RATE;

  let carry = new Float32Array(0); // 16 kHz samples not yet framed
  let phrase: Float32Array[] = [];
  const preroll: Float32Array[] = [];
  let speaking = false;
  let speechFrames = 0;
  let silentFrames = 0;
  let floor = 0.004; // background noise level, learned as we go

  let lastPartial = 0;
  const gather = () => {
    const len = phrase.reduce((a, f) => a + f.length, 0);
    const audio = new Float32Array(len);
    let o = 0;
    for (const f of phrase) {
      audio.set(f, o);
      o += f.length;
    }
    return audio;
  };
  const flush = (paused: boolean) => onPhrase({ audio: gather(), paused });

  tap.port.onmessage = (e: MessageEvent<Float32Array>) => {
    // Down to 16 kHz by averaging.
    const input = e.data;
    const outLen = Math.floor(input.length / ratio);
    const down = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const a = Math.floor(i * ratio);
      const b = Math.min(input.length, Math.floor((i + 1) * ratio));
      let s = 0;
      for (let k = a; k < b; k++) s += input[k];
      down[i] = s / Math.max(1, b - a);
    }
    const all = new Float32Array(carry.length + down.length);
    all.set(carry);
    all.set(down, carry.length);
    let at = 0;
    for (; at + FRAME <= all.length; at += FRAME) {
      const f = all.slice(at, at + FRAME);
      let e2 = 0;
      for (let k = 0; k < f.length; k++) e2 += f[k] * f[k];
      const rms = Math.sqrt(e2 / f.length);
      const voiced = rms > Math.max(0.005, floor * 3);
      // Follow the room: drop to a quieter level fast, rise to a louder one slowly.
      floor = rms < floor ? floor * 0.8 + rms * 0.2 : Math.min(0.03, floor * 1.003);
      if (!speaking) {
        preroll.push(f);
        if (preroll.length > PREROLL) preroll.shift();
        if (voiced) {
          speaking = true;
          speechFrames = 1;
          silentFrames = 0;
          phrase = [...preroll];
          preroll.length = 0;
          lastPartial = 0;
          onLevel?.(true);
        }
        continue;
      }
      phrase.push(f);
      if (voiced) {
        speechFrames++;
        silentFrames = 0;
      } else silentFrames++;
      const ms = phrase.length * 20;
      const quiet = silentFrames * 20;
      const paused = quiet >= END_SILENCE_MS && speechFrames * 20 >= MIN_SPEECH_MS;
      if (paused || (ms >= LONG_PHRASE_MS && quiet >= SHORT_GAP_MS) || ms >= MAX_PHRASE_MS) {
        // Keep a little of the silence; drop the rest.
        phrase = phrase.slice(0, Math.max(1, phrase.length - Math.max(0, silentFrames - 8)));
        flush(paused);
        speaking = false;
        phrase = [];
        onLevel?.(false);
      } else if (onPartial && speechFrames * 20 >= MIN_SPEECH_MS && ms - lastPartial >= PARTIAL_MS && silentFrames < 5) {
        lastPartial = ms;
        onPartial(gather());
      } else if (silentFrames * 20 >= END_SILENCE_MS) {
        // A click or a breath, not speech.
        speaking = false;
        phrase = [];
        onLevel?.(false);
      }
    }
    carry = all.slice(at);
  };

  return {
    // Stop listening; what was being said so far is sent as a last phrase.
    close(sendRest = true) {
      if (sendRest && speaking && speechFrames * 20 >= MIN_SPEECH_MS) flush(true);
      tap.port.onmessage = null;
      src.disconnect();
      tap.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
    },
  };
}
