import { LANGUAGES } from "./languages";

const LANG_CODES = LANGUAGES.map((l) => l.code);

// Everything is kept on the device, so there is nothing to sign up for.
// Quran ID sign-in will sync it across devices.

export type Prefs = {
  key: string;
  reciter: number;
  repeats: number;
  gapMs: number;
  rate: number;
  showMeaning: boolean;
  kids: boolean;
  lang: string;
  sound: boolean; // show transliteration under each word
};

export type Progress = {
  stars: number;
  memorised: Record<string, string>; // verse key -> date first memorised
  days: string[]; // dates (YYYY-MM-DD) with practice
  weak: Record<string, number[]>; // verse key -> word positions recited wrongly
};

const PREFS = "takrar:prefs";
const PROGRESS = "takrar:progress";

export const defaultPrefs: Prefs = {
  key: "2:255",
  reciter: 7,
  repeats: 5,
  gapMs: 1000,
  rate: 1,
  showMeaning: true,
  kids: false,
  lang: "en",
  sound: false,
};

function read<T>(name: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(name);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

function write(name: string, value: unknown) {
  try {
    localStorage.setItem(name, JSON.stringify(value));
  } catch {
    // private mode or full storage: the app still works, it just forgets
  }
}

// JSON has no Infinity, so "repeat until stopped" is stored as 0.
export const loadPrefs = (): Prefs => {
  // First visit: meanings in the phone's own language when we have it.
  const phone = typeof navigator !== "undefined" ? navigator.language.slice(0, 2).toLowerCase() : "en";
  const p = read(PREFS, { ...defaultPrefs, lang: LANG_CODES.includes(phone) ? phone : "en" });
  return { ...p, repeats: p.repeats ? p.repeats : Infinity };
};
export const savePrefs = (p: Prefs) => write(PREFS, { ...p, repeats: p.repeats === Infinity ? 0 : p.repeats });
export const loadProgress = () => read<Progress>(PROGRESS, { stars: 0, memorised: {}, days: [], weak: {} });
export const saveProgress = (p: Progress) => write(PROGRESS, p);

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
