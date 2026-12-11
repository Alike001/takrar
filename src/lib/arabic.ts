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

const VOWEL = new Set(["ا", "و", "ي"]);
const SIMILAR = new Set(["ثس", "صس", "ثص", "ذز", "ظز", "ذظ", "ضد", "ضظ", "طت", "حه", "عا", "قك", "غخ", "وا", "يا", "وي", "هت"]);

// Edit distance where the differences phone recognisers and Uthmani spelling
// cause cost little: a long vowel added or dropped (كتب / كتاب), or a letter
// swapped for one that sounds alike in everyday dialects (ث/س, ض/د). Any
// other changed letter costs a full point, so عليم is not taken for عظيم.
function cost(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => (j === 0 ? 0 : 0));
  for (let j = 1; j <= b.length; j++) row[j] = row[j - 1] + (VOWEL.has(b[j - 1]) ? 0.4 : 1);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] += VOWEL.has(a[i - 1]) ? 0.4 : 1;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      const x = a[i - 1];
      const y = b[j - 1];
      const sub = x === y ? 0 : SIMILAR.has(x + y) || SIMILAR.has(y + x) ? 0.35 : 1;
      row[j] = Math.min(row[j] + (VOWEL.has(x) ? 0.4 : 1), row[j - 1] + (VOWEL.has(y) ? 0.4 : 1), prev + sub);
      prev = tmp;
    }
  }
  return row[b.length];
}

// Close enough to count as the same word. A leading و/ف is allowed for; then
// short words may only differ in a sound-alike letter or a long vowel, and
// longer ones by a little more.
export function sameWord(said: string, expected: string) {
  const a = normalize(said);
  const b = normalize(expected);
  if (!a || !b) return false;
  if (a === b) return true;
  const strip = (s: string) => s.replace(/^[وف]/, "");
  const c = Math.min(cost(a, b), cost(strip(a), strip(b)));
  const len = Math.max(a.length, b.length);
  const allowed = len <= 3 ? 0.4 : len <= 4 ? 0.8 : len <= 8 ? 1.2 : 1.8;
  return c <= allowed;
}

export type WordStatus = "pending" | "ok" | "fixed" | "wrong" | "missed";

export type Alignment = {
  status: WordStatus[];
  heard: (string | null)[]; // what the reader said in place of a wrong word
  next: number; // index of the next word to say
  matched: number; // how many words were right, to compare guesses
};

export type AlignOptions = {
  tentative?: boolean; // the last word may still be mid-speech
  lead?: number; // words before the start that may be ignored (the end of the last ayah, a basmala)
  cue?: boolean; // the first word is shown as a cue, so starting after it is fine
};

// What readers often say before an ayah: the isti'adha and the basmala.
const OPENINGS = ["أعوذ", "بالله", "من", "الشيطان", "الرجيم", "بسم", "الله", "الرحمن", "الرحيم"];

// Walk through what was said and mark each expected word. Run on the whole
// transcript every time, so changing interim results never double count.
// With `tentative`, the last word may still be mid-speech: it counts if it
// already matches, but is never marked wrong until the reader pauses.
// A reader who slips may go back a few words and say them again: that puts
// the slip right, the way a teacher would accept it.
export function align(said: string[], expected: string[], opts: AlignOptions | boolean = {}): Alignment {
  const { tentative = false, lead = 0, cue = false } = typeof opts === "boolean" ? { tentative: opts } : opts;
  const status: WordStatus[] = expected.map(() => "pending");
  const heard: (string | null)[] = expected.map(() => null);
  const right = (k: number) => {
    status[k] = status[k] === "wrong" || status[k] === "missed" ? "fixed" : "ok";
  };
  let i = 0;
  let matched = 0;
  let skipped = 0;
  for (let n = 0; n < said.length; n++) {
    const w = said[n];
    if (!normalize(w)) continue; // a pause mark or stray symbol
    const last = tentative && n === said.length - 1;
    if (i >= expected.length) break;
    if (sameWord(w, expected[i])) {
      right(i);
      i++;
      matched++;
    } else if (i + 1 < expected.length && sameWord(w, expected[i + 1])) {
      if (status[i] === "pending") status[i] = cue && i === 0 && matched === 0 ? "ok" : "missed";
      right(i + 1);
      i += 2;
      matched++;
    } else if (i + 2 < expected.length && sameWord(w, expected[i + 2])) {
      for (const k of [i, i + 1]) if (status[k] === "pending") status[k] = "missed";
      right(i + 2);
      i += 3;
      matched++;
    } else if (last) {
      // Still being said: wait.
    } else if (matched === 0 && (skipped < lead || OPENINGS.some((o) => sameWord(w, o)))) {
      // Words before the ayah starts: the end of the one before, a basmala.
      skipped++;
    } else {
      // Going back to say a few words again?
      let back = -1;
      for (let j = i - 1; j >= Math.max(0, i - 5); j--) {
        if (sameWord(w, expected[j])) {
          back = j;
          break;
        }
      }
      if (back >= 0) {
        right(back);
        i = back + 1;
      } else if (status[i] === "wrong") {
        // A second wrong try: leave the word marked and move on.
        i++;
      } else {
        status[i] = "wrong";
        heard[i] = w;
      }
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
