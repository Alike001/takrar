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

// ---- Strict checking, for the Quran listening model -------------------
// The on-device model was trained on Quran recitation and writes what it
// hears in plain, fully vowelled spelling. So it can be held to the letters
// exactly, and its vowels compared with the ayah's.

export const PAUSE = "⏸"; // marks where the reader stopped for breath

// One word of the ayah in its vowelled spelling, ready to compare: without
// pause signs, and with two-part words (يَا أَيُّهَا) written as one.
export const plainWord = (w: string) => w.replace(/[\u06D6-\u06ED\u200F\s]/g, "");

// The listener writes يَا أَيُّهَا as two words where the ayah counts one. Put
// such pairs back together so they line up.
function joinPairs(said: string[], target: string[]) {
  const whole = new Set(target.map(normalize));
  const out: string[] = [];
  for (let n = 0; n < said.length; n++) {
    // Two parts, or three (يَا ابْنَ أُمَّ).
    const size = [3, 2].find((k) => {
      const parts = said.slice(n, n + k);
      return parts.length === k && parts.every((x) => normalize(x)) && whole.has(normalize(parts.join("")));
    });
    out.push(said.slice(n, n + (size ?? 1)).join(""));
    n += (size ?? 1) - 1;
  }
  return out;
}

// Letters may differ only in how a long alef is written (داود / داوود).
function alefCost(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let j = 1; j <= b.length; j++) row[j] = row[j - 1] + (b[j - 1] === "ا" ? 0.4 : 1);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] += a[i - 1] === "ا" ? 0.4 : 1;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + (a[i - 1] === "ا" ? 0.4 : 1), row[j - 1] + (b[j - 1] === "ا" ? 0.4 : 1), prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

export function sameLetters(said: string, expected: string) {
  const a = normalize(said);
  const b = normalize(expected);
  if (!a || !b) return false;
  return a === b || alefCost(a, b) <= 0.4;
}

const VOWEL_NAME: Record<string, string> = {
  "\u064E": "fatha",
  "\u064F": "damma",
  "\u0650": "kasra",
  "\u0652": "sukun",
  "\u064B": "fathatan",
  "\u064C": "dammatan",
  "\u064D": "kasratan",
};

// Each letter of a vowelled word with its vowel and whether it is doubled.
function lettersOf(word: string) {
  const out: { ch: string; vowel: string | null; shadda: boolean }[] = [];
  for (const c of word) {
    if (/[ء-ي]/.test(c) || c === "ٱ") out.push({ ch: normalize(c) || c, vowel: null, shadda: false });
    else if (c === "\u0651" && out.length) out[out.length - 1].shadda = true;
    else if (VOWEL_NAME[c] && out.length) out[out.length - 1].vowel = VOWEL_NAME[c];
  }
  return out;
}

export type VowelSlip = { letter: string; said: string | null; expected: string | null; kind: "vowel" | "shadda" };

// Where the vowels of a word said with the right letters differ from the
// ayah's. The last letter is left alone before a pause: stopping on a word
// changes its ending, and that is correct.
export function vowelSlip(said: string, expected: string, atPause: boolean): VowelSlip | null {
  const a = lettersOf(said);
  const b = lettersOf(expected);
  if (a.length !== b.length || a.some((x, i) => x.ch !== b[i].ch)) return null;
  const n = atPause ? b.length - 1 : b.length;
  for (let i = 0; i < n; i++) {
    const x = a[i];
    const y = b[i];
    // A word's first letter is only doubled by the word before it (يَكُن لَّهُ).
    if (i > 0 && x.shadda !== y.shadda && x.vowel && y.vowel) return { letter: y.ch, said: null, expected: null, kind: "shadda" };
    if (x.vowel && y.vowel && x.vowel !== y.vowel && x.vowel !== "sukun" && y.vowel !== "sukun")
      return { letter: y.ch, said: x.vowel, expected: y.vowel, kind: "vowel" };
  }
  return null;
}

export type WordStatus = "pending" | "ok" | "fixed" | "wrong" | "missed";

// The disjointed letters that open some surahs (الٓمٓ, يسٓ, حمٓ) are read
// by their names: "alif lam mim". A listener may write those names out, as
// one word or several, so they are put back as the letters before comparing.
const LETTER_NAME: Record<string, string> = {
  ا: "الف", ل: "لام", م: "ميم", ر: "را", ص: "صاد", ك: "كاف", ه: "ها", ي: "يا",
  ع: "عين", ط: "طا", س: "سين", ح: "حا", ق: "قاف", ن: "نون",
};
const DISJOINTED = new Set(["الم", "المص", "الر", "المر", "كهيعص", "طه", "طسم", "طس", "يس", "ص", "حم", "عسق", "ق", "ن"]);

// Is this ayah word one of the disjointed letters? They carry a madd sign
// (ٓ) on each letter in the Uthmani text, apart from طه.
export function isDisjointed(word: string) {
  const n = normalize(word);
  return DISJOINTED.has(n) && (/\u0653/.test(word) || n === "طه");
}

function readLetters(said: string[], expected: string[]) {
  const targets = expected.filter(isDisjointed);
  if (!targets.length) return said;
  const out: string[] = [];
  for (let n = 0; n < said.length; n++) {
    let hit = 0;
    let as = "";
    for (const t of targets) {
      const letters = normalize(t);
      const names = [...letters].map((c) => LETTER_NAME[c] ?? c).join("");
      for (let k = Math.min(letters.length + 1, said.length - n); k >= 1 && !hit; k--) {
        const run = normalize(said.slice(n, n + k).join(""));
        if (run && (run === names || run === letters || (run.length >= 4 && sameWord(run, names)))) {
          hit = k;
          as = t;
        }
      }
      if (hit) break;
    }
    if (hit) {
      out.push(as);
      n += hit - 1;
    } else out.push(said[n]);
  }
  return out;
}

export type Alignment = {
  status: WordStatus[];
  heard: (string | null)[]; // what the reader said in place of a wrong word
  next: number; // index of the next word to say
  matched: number; // how many words were right, to compare guesses
  said: string[]; // what was said, as compared (pairs joined, letter names read)
  at: (number | null)[]; // for each word of the ayah, where in `said` it was said
};

export type AlignOptions = {
  tentative?: boolean; // the last word may still be mid-speech
  lead?: number; // words before the start that may be ignored (the end of the last ayah, a basmala)
  cue?: boolean; // the first word is shown as a cue, so starting after it is fine
  // Hold the reader to the exact letters and vowels (the Quran listening
  // model). `vowelled` is the ayah in plain vowelled spelling, word by word.
  strict?: { vowelled: string[] };
  // Hold the reader to the exact letters, without vowels (the Quran listener
  // on Takrar's server, which writes the letters it hears).
  letters?: boolean;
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
  const { tentative = false, lead = 0, cue = false, strict, letters = false } = typeof opts === "boolean" ? { tentative: opts } : opts;
  // In strict mode the words are compared with the vowelled spelling.
  const target = strict ? strict.vowelled : expected;
  said = readLetters(said, expected);
  if (strict) said = joinPairs(said, target);
  const same = (w: string, k: number) => (strict || letters ? sameLetters(w, target[k]) : sameWord(w, target[k]));
  const status: WordStatus[] = expected.map(() => "pending");
  const heard: (string | null)[] = expected.map(() => null);
  const at: (number | null)[] = expected.map(() => null);
  let n = 0;
  const right = (k: number) => {
    at[k] = n;
    status[k] = status[k] === "wrong" || status[k] === "missed" ? "fixed" : "ok";
  };
  let i = 0;
  let matched = 0;
  let skipped = 0;
  for (n = 0; n < said.length; n++) {
    const w = said[n];
    if (!normalize(w)) continue; // a pause mark or stray symbol
    const atPause = said[n + 1] === PAUSE || (n === said.length - 1 && !tentative);
    const last = tentative && n === said.length - 1;
    if (i >= expected.length) break;
    if (same(w, i)) {
      const slip = strict && vowelSlip(w, target[i], atPause);
      if (slip && status[i] !== "fixed") {
        status[i] = "wrong";
        heard[i] = w;
        at[i] = n;
      } else {
        right(i);
        heard[i] = slip ? heard[i] : null;
      }
      i++;
      matched++;
    } else if (i + 1 < expected.length && same(w, i + 1)) {
      if (status[i] === "pending") status[i] = cue && i === 0 && matched === 0 ? "ok" : "missed";
      right(i + 1);
      i += 2;
      matched++;
    } else if (i + 2 < expected.length && same(w, i + 2)) {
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
        if (same(w, j)) {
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
        at[i] = n;
      }
    }
  }
  return { status, heard, next: i, matched, said, at };
}

// A short, kind explanation of a mistake, for the reader to fix it.
const SOUND: Record<string, string> = { fatha: "fatha (a)", damma: "damma (u)", kasra: "kasra (i)", fathatan: "fathatan (-an)", dammatan: "dammatan (-un)", kasratan: "kasratan (-in)", sukun: "sukun" };

export function explain(status: WordStatus, said: string | null, expected: string, vowelled?: string) {
  if (status === "missed") return { why: "You skipped this word.", tip: "Say it in its place." };
  if (status !== "wrong" || !said) return null;
  // The right letters with a different vowel or a missing shadda.
  if (vowelled && sameLetters(said, vowelled)) {
    const v = vowelSlip(said, vowelled, false);
    if (v?.kind === "shadda")
      return { why: `You said «${said}»: the letters are right, but «${v.letter}» is doubled (shadda).`, tip: "Hold that letter a little, then say the word again." };
    if (v)
      return {
        why: `You said «${said}»: the letters are right, but «${v.letter}» has a ${SOUND[v.expected ?? ""] ?? v.expected}, not a ${SOUND[v.said ?? ""] ?? v.said}.`,
        tip: `Say it again as «${vowelled}».`,
      };
  }
  const a = normalize(said);
  const b = normalize(expected);
  if (a && b.startsWith(a)) return { why: `You said «${said}»: the word stops too early.`, tip: "Say the whole word." };
  if (a && a.startsWith(b)) return { why: `You said «${said}»: there is something extra.`, tip: "Say only this word." };
  const close = a && b && 1 - distance(a, b) / Math.max(a.length, b.length) >= 0.6;
  if (close) return { why: `You said «${said}». It sounds close, but a letter is different.`, tip: "Listen to it once, then say it again." };
  return { why: `You said «${said}», a different word.`, tip: "Say the word that comes here." };
}
