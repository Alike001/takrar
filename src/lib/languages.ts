// Languages for the meaning shown under the ayah. "words" marks languages the
// Quran Foundation has word-by-word meanings for; others show English words
// with the full translation in that language.
export type Lang = { code: string; name: string; native: string; translation: number; words: boolean; rtl?: boolean };

export const LANGUAGES: Lang[] = [
  { code: "en", name: "English", native: "English", translation: 85, words: true },
  { code: "ur", name: "Urdu", native: "اردو", translation: 234, words: true, rtl: true },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia", translation: 33, words: true },
  { code: "bn", name: "Bengali", native: "বাংলা", translation: 161, words: true },
  { code: "tr", name: "Turkish", native: "Türkçe", translation: 77, words: true },
  { code: "fr", name: "French", native: "Français", translation: 31, words: true },
  { code: "fa", name: "Persian", native: "فارسی", translation: 135, words: true, rtl: true },
  { code: "ha", name: "Hausa", native: "Hausa", translation: 115, words: false },
  { code: "yo", name: "Yoruba", native: "Yorùbá", translation: 125, words: false },
  { code: "ms", name: "Malay", native: "Bahasa Melayu", translation: 39, words: false },
  { code: "sw", name: "Swahili", native: "Kiswahili", translation: 793, words: false },
  { code: "es", name: "Spanish", native: "Español", translation: 83, words: false },
  { code: "ru", name: "Russian", native: "Русский", translation: 79, words: false },
  { code: "de", name: "German", native: "Deutsch", translation: 27, words: false },
];

export const langOf = (code: string) => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
