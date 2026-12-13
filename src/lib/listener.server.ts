import "server-only";
import path from "node:path";
import * as ort from "onnxruntime-node";
import { OpusDecoder } from "opus-decoder";
import { STEP } from "./ctc";

// The Quran listener: quran-asr-tiny (MIT), a small model trained only on
// Quran recitation, from reciters and from ordinary people on phones. It
// runs here, on Takrar's server, so nobody has to download anything.

const RATE = 16000;
const SHIFT = 160; // 10 ms
const LEN = 400; // 25 ms
const FFT = 512;
const BINS = 80;
const EPS = 1.1920929e-7;

// 80 log-mel filterbank values every 10 ms, exactly as the model was trained
// (the Kaldi recipe: povey window, pre-emphasis 0.97, 20 Hz to 7600 Hz).
const mel = (f: number) => 1127 * Math.log(1 + f / 700);
const BANKS = (() => {
  const bins = FFT / 2;
  const width = RATE / FFT;
  const lo = mel(20);
  const hi = mel(RATE / 2 - 400);
  const d = (hi - lo) / (BINS + 1);
  return Array.from({ length: BINS }, (_, b) => {
    const [l, c, r] = [lo + b * d, lo + (b + 1) * d, lo + (b + 2) * d];
    const row: [number, number][] = [];
    for (let i = 0; i < bins; i++) {
      const m = mel(width * i);
      if (m > l && m < r) row.push([i, m <= c ? (m - l) / (c - l) : (r - m) / (r - c)]);
    }
    return row;
  });
})();
const WINDOW = Float64Array.from({ length: LEN }, (_, i) => Math.pow(0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (LEN - 1)), 0.85));
const REV = (() => {
  const r = new Uint16Array(FFT);
  for (let i = 0, j = 0; i < FFT; i++) {
    r[i] = j;
    let bit = FFT >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j |= bit;
  }
  return r;
})();
const COS = Float64Array.from({ length: FFT / 2 }, (_, i) => Math.cos((-2 * Math.PI * i) / FFT));
const SIN = Float64Array.from({ length: FFT / 2 }, (_, i) => Math.sin((-2 * Math.PI * i) / FFT));

function power(frame: Float64Array, re: Float64Array, im: Float64Array) {
  for (let i = 0; i < FFT; i++) {
    re[REV[i]] = i < LEN ? frame[i] : 0;
    im[i] = 0;
  }
  for (let s = 2; s <= FFT; s <<= 1) {
    const h = s >> 1;
    const st = FFT / s;
    for (let i = 0; i < FFT; i += s)
      for (let k = 0; k < h; k++) {
        const c = COS[k * st];
        const n = SIN[k * st];
        const a = i + k;
        const b = a + h;
        const tr = re[b] * c - im[b] * n;
        const ti = re[b] * n + im[b] * c;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
  }
}

function fbank(w: Float32Array) {
  const n = w.length;
  const frames = Math.floor((n + SHIFT / 2) / SHIFT);
  const out = new Float32Array(frames * BINS);
  const fr = new Float64Array(LEN);
  const re = new Float64Array(FFT);
  const im = new Float64Array(FFT);
  for (let t = 0; t < frames; t++) {
    let mean = 0;
    for (let k = 0; k < LEN; k++) {
      let i = t * SHIFT + SHIFT / 2 - LEN / 2 + k;
      if (i < 0) i = -i - 1;
      if (i >= n) i = 2 * n - 1 - i;
      i = Math.min(Math.max(i, 0), n - 1);
      fr[k] = w[i];
      mean += w[i];
    }
    mean /= LEN;
    for (let k = 0; k < LEN; k++) fr[k] -= mean;
    for (let k = LEN - 1; k > 0; k--) fr[k] -= 0.97 * fr[k - 1];
    fr[0] *= 0.03;
    for (let k = 0; k < LEN; k++) fr[k] *= WINDOW[k];
    power(fr, re, im);
    for (let b = 0; b < BINS; b++) {
      let s = 0;
      for (const [i, wt] of BANKS[b]) s += wt * (re[i] * re[i] + im[i] * im[i]);
      out[t * BINS + b] = Math.log(Math.max(s, EPS));
    }
  }
  return { data: out, frames };
}

let session: Promise<ort.InferenceSession> | null = null;
function model() {
  session ??= ort.InferenceSession.create(path.join(process.cwd(), "models/quran-asr-tiny/model.int8.onnx"), {
    intraOpNumThreads: 2,
  }).catch((e) => {
    session = null;
    throw e;
  });
  return session;
}

// What the phone sends: Opus packets (a voice codec, about a tenth the size,
// so it travels fast on a weak connection), or μ-law bytes from browsers
// that can't encode Opus. Opus starts with "OPUS", then each packet as a
// 2-byte length and its bytes.
export async function samples(body: Uint8Array) {
  if (body.length > 4 && String.fromCharCode(...body.subarray(0, 4)) === "OPUS") return fromOpus(body.subarray(4));
  return fromMuLaw(body);
}

async function fromOpus(body: Uint8Array) {
  const frames: Uint8Array[] = [];
  for (let o = 0; o + 2 <= body.length; ) {
    const len = (body[o] << 8) | body[o + 1];
    o += 2;
    if (len === 0 || o + len > body.length) break;
    frames.push(body.subarray(o, o + len));
    o += len;
  }
  const decoder = new OpusDecoder({ sampleRate: 16000, channels: 1 });
  await decoder.ready;
  try {
    const { channelData } = decoder.decodeFrames(frames);
    return channelData[0] ?? new Float32Array(0);
  } finally {
    decoder.free();
  }
}

// μ-law bytes (what the phone sends, half the size of 16-bit audio) to samples.
function fromMuLaw(bytes: Uint8Array) {
  const out = new Float32Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    const u = ~bytes[i] & 0xff;
    const sign = u & 0x80;
    const exp = (u >> 4) & 7;
    const mant = u & 0x0f;
    const mag = (((mant << 3) + 0x84) << exp) - 0x84;
    out[i] = (sign ? -mag : mag) / 32768;
  }
  return out;
}

// How likely each letter is, every 40 ms, packed as bytes (see ctc.ts).
export async function listen(audio: Float32Array) {
  const s = await model();
  const { data, frames } = fbank(audio);
  if (frames < 8) return new Uint8Array(0);
  const r = await s.run({
    x: new ort.Tensor("float32", data, [1, frames, BINS]),
    x_lens: new ort.Tensor("int64", BigInt64Array.from([BigInt(frames)]), [1]),
  });
  const lp = r.log_probs.data as Float32Array;
  const len = Number((r.log_probs_len.data as BigInt64Array)[0]);
  const vocab = r.log_probs.dims[2];
  const out = new Uint8Array(len * vocab);
  for (let i = 0; i < out.length; i++) out[i] = Math.min(255, Math.round(-lp[i] * STEP));
  return out;
}
