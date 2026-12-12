export type Word = {
  position: number; // 1-based, matches the audio segment word index
  text: string; // Uthmani script
  meaning: string; // word-by-word meaning
  sound: string; // transliteration, for readers still learning the letters
  plain?: string; // the same word in plain, fully vowelled spelling, to check recitation against
};

export type VersePayload = {
  verseKey: string;
  chapter: number;
  verseNumber: number;
  page: number;
  juz: number;
  words: Word[];
  translation: string;
  audioUrl: string;
  /** The reciter actually used (falls back when one lacks this surah). */
  reciterUsed: number;
  /** Verse start and end, in ms from the start of the chapter audio file. */
  from: number;
  to: number;
  /** [wordPosition, startMs, endMs] for each word, or [] when not available. */
  segments: [number, number, number][];
};

export type Chapter = {
  id: number;
  name: string;
  arabic: string;
  meaning: string;
  verses: number;
  pages: [number, number]; // first and last page in the Madinah mushaf
};

export type Reciter = { id: number; name: string; style: string };

export type SurahVerse = {
  key: string;
  number: number;
  page: number;
  juz: number;
  words: { position: number; text: string; sound: string }[];
  translation: string;
  from: number;
  to: number;
  segments: [number, number, number][];
};

export type SurahPayload = {
  chapter: number;
  audioUrl: string;
  reciterUsed: number;
  verses: SurahVerse[];
};
