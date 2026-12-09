// The paper mushaf log. Pages are counted in the reader's own mushaf, so it
// works for any print. For the common 604-page Madinah mushaf we can also say
// which surah and juz a page belongs to.

export const MADINAH_PAGES = 604;

// First page of each juz in the 604-page Madinah mushaf.
export const JUZ_START = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402,
  422, 442, 462, 482, 502, 522, 542, 562, 582,
];

// juz: marked by tapping a whole juz, which does not move where the reader stopped.
export type Session = { id: string; date: string; from: number; to: number; juz?: boolean };

export type MushafLog = {
  total: number; // pages in the reader's mushaf
  sessions: Session[]; // this khatam only
  target: string | null; // date to finish by (YYYY-MM-DD)
  khatams: number; // completed readings of the whole Quran
};

const KEY = "takrar:mushaf";

export function loadMushaf(): MushafLog {
  const fallback: MushafLog = { total: MADINAH_PAGES, sessions: [], target: null, khatams: 0 };
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function saveMushaf(log: MushafLog) {
  try {
    localStorage.setItem(KEY, JSON.stringify(log));
  } catch {
    // storage unavailable: the log lasts for this visit only
  }
}

export function pagesRead(log: MushafLog): Set<number> {
  const read = new Set<number>();
  for (const s of log.sessions) for (let p = s.from; p <= s.to; p++) read.add(p);
  return read;
}

export function juzRange(juz: number, total: number): [number, number] {
  if (total === MADINAH_PAGES) {
    return [JUZ_START[juz - 1], juz === 30 ? MADINAH_PAGES : JUZ_START[juz] - 1];
  }
  // Other prints: split the pages evenly into 30 parts.
  const size = total / 30;
  return [Math.round((juz - 1) * size) + 1, Math.round(juz * size)];
}

export function juzOfPage(page: number, total: number) {
  for (let j = 30; j >= 1; j--) if (page >= juzRange(j, total)[0]) return j;
  return 1;
}

export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

// How many pages a day are needed to finish by the target date. Missed days
// are spread over the days left instead of piling up as "debt".
export function dailyPace(log: MushafLog, todayKey: string) {
  if (!log.target) return null;
  const read = pagesRead(log).size;
  const left = log.total - read;
  const readToday = log.sessions.filter((s) => s.date === todayKey).reduce((n, s) => n + s.to - s.from + 1, 0);
  const daysLeft = Math.max(1, daysBetween(todayKey, log.target) + 1);
  const perDay = Math.ceil((left + readToday) / daysLeft);
  return { perDay, readToday, daysLeft, left };
}
