// Reading what the Quran listener heard.
//
// The listener (models/quran-asr-tiny, run by /api/listen) does not return
// words. For every 40 ms of audio it returns how likely each Arabic letter
// is. From those Takrar reads the letters said, and can also ask "how well
// does the ayah's own word fit this audio?" before it calls a mistake. That
// second question is what keeps a learner from being told a correct word
// was wrong.

// The listener's alphabet: 0 is "nothing new", 30 is the gap between words.
export const TOKENS = [
  "", "ء", "ا", "ب", "ت", "ث", "ج", "ح", "خ", "د", "ذ", "ر", "ز", "س", "ش", "ص",
  "ض", "ط", "ظ", "ع", "غ", "ف", "ق", "ك", "ل", "م", "ن", "ه", "و", "ي", " ",
];
const V = TOKENS.length;
const GAP = 30;
const ID = new Map(TOKENS.map((t, i) => [t, i]));

// Log-likelihoods are sent as bytes: value = -20 × log p, capped at 255.
export const STEP = 20;

export type Heard = { lp: Float32Array; frames: number };

export function unpack(bytes: Uint8Array): Heard {
  const frames = Math.floor(bytes.length / V);
  const lp = new Float32Array(frames * V);
  for (let i = 0; i < lp.length; i++) lp[i] = -bytes[i] / STEP;
  return { lp, frames };
}

// Several stretches of speech, one after the other.
export function join(parts: Heard[]): Heard {
  const frames = parts.reduce((a, p) => a + p.frames, 0);
  const lp = new Float32Array(frames * V);
  let o = 0;
  for (const p of parts) {
    lp.set(p.lp, o);
    o += p.lp.length;
  }
  return { lp, frames };
}

// The ayah's Uthmani spelling as the listener writes it: bare letters, the
// alef forms as ا, ة as ه, ى and ئ as ي, ؤ as و.
export function asLetters(word: string) {
  return word
    .normalize("NFC")
    .replace(/[ٱأإآ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/[ئى]/g, "ي")
    .replace(/ة/g, "ه")
    .split("")
    .filter((c) => c !== " " && ID.has(c))
    .join("");
}

// The most likely letters, frame by frame.
export function read(h: Heard): string[] {
  let prev = -1;
  let out = "";
  for (let f = 0; f < h.frames; f++) {
    let best = 0;
    let bv = -Infinity;
    for (let v = 0; v < V; v++) {
      const x = h.lp[f * V + v];
      if (x > bv) {
        bv = x;
        best = v;
      }
    }
    if (best !== prev && best !== 0) out += TOKENS[best];
    prev = best;
  }
  return out.split(" ").filter(Boolean);
}

function ids(words: string[]) {
  const out: number[] = [];
  for (const w of words) {
    out.push(GAP);
    for (const c of w) {
      const i = ID.get(c);
      if (i !== undefined && i !== GAP) out.push(i);
    }
  }
  return out;
}

const lse = (x: number, y: number) =>
  x === -Infinity ? y : y === -Infinity ? x : Math.max(x, y) + Math.log1p(Math.exp(-Math.abs(x - y)));

// How well a sequence of words fits the audio (log-likelihood, CTC forward).
export function fit(h: Heard, words: string[]) {
  const seq = ids(words);
  const L = 2 * seq.length + 1;
  if (!h.frames) return -Infinity;
  const lab = (i: number) => (i % 2 === 0 ? 0 : seq[(i - 1) / 2]);
  let a = new Float64Array(L).fill(-Infinity);
  a[0] = h.lp[0];
  if (L > 1) a[1] = h.lp[lab(1)];
  let b = new Float64Array(L);
  for (let f = 1; f < h.frames; f++) {
    for (let i = 0; i < L; i++) {
      let s = a[i];
      if (i > 0) s = lse(s, a[i - 1]);
      if (i > 1 && lab(i) !== 0 && lab(i) !== lab(i - 2)) s = lse(s, a[i - 2]);
      b[i] = s + h.lp[f * V + lab(i)];
    }
    [a, b] = [b, a];
  }
  return L > 1 ? lse(a[L - 1], a[L - 2]) : a[0];
}

// A word is only called wrong when what the reader said fits the audio
// clearly better than the ayah's word does. Tried on 43 learners'
// recitations that people had marked correct, and 54 with a word skipped
// or swapped on purpose: at this margin 7 learners had a word flagged
// (some of them real slips, such as a dropped «و»), and all 54 mistakes
// were still caught.
export const SURE = 2;

type Judged = { status: ("pending" | "ok" | "fixed" | "wrong" | "missed")[]; said: string[]; at: (number | null)[]; heard: (string | null)[] };

// Check each word marked wrong or skipped against the audio: put the ayah's
// word in its place and see whether that fits nearly as well. If it does,
// the listener only misheard, and the word counts as right.
export function confirm<T extends Judged>(h: Heard, a: T, expected: string[]): T {
  if (!a.status.some((s) => s === "wrong" || s === "missed")) return a;
  const base = a.said.map(asLetters).filter(Boolean);
  const pos = a.said.map((w, i) => (asLetters(w) ? i : -1));
  const index = (n: number) => pos.slice(0, n).filter((x) => x >= 0).length; // place in `base`
  const now = fit(h, base);
  const status = [...a.status];
  const heard = [...a.heard];
  status.forEach((s, k) => {
    const word = asLetters(expected[k]);
    if (!word) return;
    let alt: string[] | null = null;
    if (s === "wrong" && a.at[k] !== null) {
      alt = [...base];
      alt[index(a.at[k]!)] = word;
    } else if (s === "missed") {
      // Where it should have been said: before the next word that was.
      const after = a.at.slice(k + 1).find((x) => x !== null);
      alt = [...base];
      alt.splice(after === undefined || after === null ? base.length : index(after), 0, word);
    }
    if (alt && now - fit(h, alt) <= SURE) {
      status[k] = "ok";
      heard[k] = null;
    }
  });
  return { ...a, status, heard };
}
