// Compare what a reader said (plain modern Arabic from speech recognition)
// with the Quran's Uthmani spelling. Both are reduced to bare letters first.

const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g; // harakat, Quranic marks, tatweel

export function normalize(word: string) {
  return word
    .replace(MARKS, "")
    .replace(/[آأإٱ]/g, "ا") // alef forms -> ا
    .replace(/ى/g, "ي") // alef maqsura -> ي
    .replace(/ة/g, "ه") // ta marbuta -> ه
    .replace(/ؤ/g, "و") // ؤ -> و
    .replace(/ئ/g, "ي") // ئ -> ي
    .replace(/[ء]/g, "") // lone hamza
    .replace(/[^ء-ي]/g, ""); // anything that is not a letter
}

function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

// Close enough to count as the same word. Short words must match exactly
// once a leading و/ف is allowed for; longer ones may differ by a letter or two
// (Uthmani spellings such as صلوة / صلاة).
export function sameWord(said: string, expected: string) {
  const a = normalize(said);
  const b = normalize(expected);
  if (!a || !b) return false;
  if (a === b) return true;
  const strip = (s: string) => s.replace(/^[وف]/, "");
  if (strip(a) === strip(b)) return true;
  const longest = Math.max(a.length, b.length);
  if (longest <= 3) return false;
  return 1 - distance(a, b) / longest >= 0.65;
}

export type WordStatus = "pending" | "ok" | "fixed" | "wrong" | "missed";

export type Alignment = {
  status: WordStatus[];
  heard: (string | null)[]; // what the reader said in place of a wrong word
  next: number; // index of the next word to say
  matched: number; // how many words were right, to compare guesses
};

// Walk through what was said and mark each expected word. Run on the whole
// transcript every time, so changing interim results never double count.
// With `tentative`, the last word may still be mid-speech: it counts if it
// already matches, but is never marked wrong until the reader pauses.
export function align(said: string[], expected: string[], tentative = false): Alignment {
  const status: WordStatus[] = expected.map(() => "pending");
  const heard: (string | null)[] = expected.map(() => null);
  let i = 0;
  let matched = 0;
  for (let n = 0; n < said.length; n++) {
    const w = said[n];
    const last = tentative && n === said.length - 1;
    if (i >= expected.length) break;
    if (sameWord(w, expected[i])) {
      status[i] = status[i] === "wrong" ? "fixed" : "ok";
      i++;
      matched++;
    } else if (i + 1 < expected.length && sameWord(w, expected[i + 1])) {
      if (status[i] === "pending") status[i] = "missed";
      status[i + 1] = "ok";
      i += 2;
      matched++;
    } else if (i + 2 < expected.length && sameWord(w, expected[i + 2])) {
      for (const k of [i, i + 1]) if (status[k] === "pending") status[k] = "missed";
      status[i + 2] = "ok";
      i += 3;
      matched++;
    } else if (last) {
      // Still being said: wait.
    } else if (status[i] === "wrong") {
      // A second wrong try: leave the word marked and move on.
      i++;
    } else {
      status[i] = "wrong";
      heard[i] = w;
    }
  }
  return { status, heard, next: i, matched };
}

// A short, kind explanation of a mistake, for the reader to fix it.
export function explain(status: WordStatus, said: string | null, expected: string) {
  if (status === "missed") return { why: "You skipped this word.", tip: "Say it in its place." };
  if (status !== "wrong" || !said) return null;
  const a = normalize(said);
  const b = normalize(expected);
  if (a && b.startsWith(a)) return { why: `You said «${said}»: the word stops too early.`, tip: "Say the whole word." };
  if (a && a.startsWith(b)) return { why: `You said «${said}»: there is something extra.`, tip: "Say only this word." };
  const close = a && b && 1 - distance(a, b) / Math.max(a.length, b.length) >= 0.6;
  if (close) return { why: `You said «${said}». It sounds close, but a letter is different.`, tip: "Listen to it once, then say it again." };
  return { why: `You said «${said}», a different word.`, tip: "Say the word that comes here." };
}
