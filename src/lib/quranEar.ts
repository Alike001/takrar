"use client";

import { useSyncExternalStore } from "react";

// Takrar's Quran listener: the microphone, cut into phrases at the reader's
// pauses, each phrase written down by the Quran speech model in a worker.

type Listener = (e: EarEvent) => void;
export type EarEvent =
  | { type: "progress"; percent: number; mb: number; totalMb: number }
  | { type: "ready" }
  | { type: "error"; message: string };

let worker: Worker | null = null;
let ready = false;
let loading: Promise<void> | null = null;
const listeners = new Set<Listener>();
const waiting = new Map<number, (text: string | null) => void>();
const fileBytes = new Map<string, { loaded: number; total: number }>();
let nextId = 1;

const READY_KEY = "takrar:ear"; // the model has been downloaded on this device before

export const earSupported = () =>
  typeof window !== "undefined" && typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

export const earDownloaded = () => {
  try {
    return localStorage.getItem(READY_KEY) === "1";
  } catch {
    return false;
  }
};

export const earReady = () => ready;

// The reader can turn the listener off and go back to the browser's own.
const ON_KEY = "takrar:ear-on";
let on: boolean | null = null;
export function earOn() {
  if (on === null) {
    try {
      on = localStorage.getItem(ON_KEY) !== "0";
    } catch {
      on = true;
    }
  }
  return on;
}
export function setEarOn(value: boolean) {
  on = value;
  try {
    localStorage.setItem(ON_KEY, value ? "1" : "0");
  } catch {}
  setState({ on: value });
}

export function onEar(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}
// What the screen shows about the listener.
export type EarState = { status: "none" | "loading" | "ready" | "error"; percent: number; mb: number; totalMb: number; on: boolean };
let state: EarState = { status: "none", percent: 0, mb: 0, totalMb: 77, on: true };
const stateSubs = new Set<() => void>();
function setState(s: Partial<EarState>) {
  state = { ...state, ...s };
  stateSubs.forEach((f) => f());
}
const NONE: EarState = { status: "none", percent: 0, mb: 0, totalMb: 77, on: true };
export function useEar() {
  return useSyncExternalStore(
    (f) => {
      stateSubs.add(f);
      return () => stateSubs.delete(f);
    },
    () => state,
    () => NONE,
  );
}

const emit = (e: EarEvent) => {
  if (e.type === "progress") setState({ status: "loading", percent: e.percent, mb: e.mb, totalMb: e.totalMb });
  else if (e.type === "ready") setState({ status: "ready", percent: 100, on: earOn() });
  else setState({ status: "error" });
  listeners.forEach((l) => l(e));
};

function getWorker() {
  if (worker) return worker;
  worker = new Worker("/quran-ear.js", { type: "module" });
  // The script itself failed to load (no connection on first use).
  worker.onerror = () => {
    worker?.terminate();
    worker = null;
    ready = false;
    loading = null;
    waiting.forEach((done) => done(null));
    waiting.clear();
    emit({ type: "error", message: "Could not get the Quran listener. Check the connection and try again." });
  };
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === "progress" && m.file && m.total) {
      fileBytes.set(m.file, { loaded: m.loaded, total: m.total });
      let loaded = 0;
      let total = 0;
      for (const f of fileBytes.values()) {
        loaded += f.loaded;
        total += f.total;
      }
      // Two big files and a few small ones: about 77 MB in all.
      total = Math.max(total, 77e6);
      emit({ type: "progress", percent: Math.min(99, Math.round((loaded / total) * 100)), mb: Math.round(loaded / 1e6), totalMb: Math.round(total / 1e6) });
    } else if (m.type === "ready") {
      ready = true;
      try {
        localStorage.setItem(READY_KEY, "1");
      } catch {}
      emit({ type: "ready" });
    } else if (m.type === "heard") {
      waiting.get(m.id)?.(m.text);
      waiting.delete(m.id);
    } else if (m.type === "error") {
      if (m.id >= 0) {
        waiting.get(m.id)?.(null);
        waiting.delete(m.id);
      } else emit({ type: "error", message: "Could not get the Quran listener. Check the connection and try again." });
    }
  };
  return worker;
}

// Download (once) and start the model.
export function loadEar() {
  if (ready) return Promise.resolve();
  if (!loading) setState({ status: "loading" });
  loading ??= new Promise<void>((resolve, reject) => {
    const off = onEar((e) => {
      if (e.type === "ready") {
        off();
        resolve();
      } else if (e.type === "error") {
        off();
        loading = null;
        reject(new Error(e.message));
      }
    });
    getWorker().postMessage({ type: "load" });
  });
  return loading;
}

// What was said, or null if the listener failed on it.
export function hear(audio: Float32Array): Promise<string | null> {
  const id = nextId++;
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    getWorker().postMessage({ type: "hear", id, audio }, [audio.buffer]);
  });
}

// ---- The microphone, cut into phrases ------------------------------------

const RATE = 16000;
const FRAME = 320; // 20 ms
const END_SILENCE_MS = 650; // a pause this long ends a phrase
const MIN_SPEECH_MS = 250;
const LONG_PHRASE_MS = 12000; // after this, cut at the next short gap between words
const SHORT_GAP_MS = 160;
const MAX_PHRASE_MS = 26000; // the model hears at most 30 seconds at a time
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

// Listen, and call `onPhrase` with each phrase when the reader pauses.
export async function openMic(onPhrase: (p: Phrase) => void, onLevel?: (speaking: boolean) => void) {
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

  const flush = (paused: boolean) => {
    const len = phrase.reduce((a, f) => a + f.length, 0);
    const audio = new Float32Array(len);
    let o = 0;
    for (const f of phrase) {
      audio.set(f, o);
      o += f.length;
    }
    onPhrase({ audio, paused });
  };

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
