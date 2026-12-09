import type { Word } from "./types";

// Pause marks printed in the mushaf (waqf signs: ۖ ۗ ۘ ۙ ۚ ۛ ۜ). They show
// where a reciter may stop, so they are the natural places to cut an ayah
// into phrases a learner can repeat.
const WAQF = /[ۖ-ۜ]/;
const MAX_WORDS = 7;

export type Phrase = { from: number; to: number };

export function splitPhrases(words: Word[], maxWords = MAX_WORDS): Phrase[] {
  if (words.length === 0) return [];
  const raw: Phrase[] = [];
  let from = words[0].position;
  for (const w of words) {
    if (WAQF.test(w.text)) {
      raw.push({ from, to: w.position });
      from = w.position + 1;
    }
  }
  const last = words[words.length - 1].position;
  if (from <= last) raw.push({ from, to: last });

  // A phrase of one word is too small to practise on its own.
  const merged: Phrase[] = [];
  for (const p of raw) {
    const prev = merged[merged.length - 1];
    if (prev && (p.to - p.from === 0 || prev.to - prev.from === 0)) prev.to = p.to;
    else merged.push({ ...p });
  }

  // Long stretches without a pause mark are cut into even pieces.
  return merged.flatMap((p) => {
    const len = p.to - p.from + 1;
    if (len <= maxWords) return [p];
    const parts = Math.ceil(len / maxWords);
    const size = Math.ceil(len / parts);
    const out: Phrase[] = [];
    for (let s = p.from; s <= p.to; s += size) out.push({ from: s, to: Math.min(s + size - 1, p.to) });
    return out;
  });
}
