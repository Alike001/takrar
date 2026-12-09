export type Pick = { label: string; key: string; note: string; tags?: string };

export const RAMADAN_PICKS: Pick[] = [
  { label: "Ayat al-Kursi", key: "2:255", note: "Al-Baqarah 255", tags: "kursi throne" },
  { label: "The fasting ayah", key: "2:183", note: "Al-Baqarah 183", tags: "fasting siyam sawm ramadan" },
  { label: "The month of Ramadan", key: "2:185", note: "Al-Baqarah 185", tags: "ramadan month" },
  { label: "I am near", key: "2:186", note: "Al-Baqarah 186", tags: "dua near call" },
  { label: "Laylat al-Qadr", key: "97:1", note: "Surah Al-Qadr", tags: "qadr night power decree" },
  { label: "End of Al-Baqarah", key: "2:285", note: "Al-Baqarah 285–286", tags: "amana rasul last" },
  { label: "Surah Al-Mulk", key: "67:1", note: "Before sleep", tags: "mulk tabarak" },
  { label: "Surah Al-Kahf", key: "18:1", note: "On Fridays", tags: "kahf cave friday" },
];

// A path for children, shortest first, the order many maktabs teach them.
export const KIDS_PICKS: Pick[] = [
  { label: "Al-Fatiha", key: "1:1", note: "The Opening", tags: "fatiha opening" },
  { label: "Al-Kawthar", key: "108:1", note: "The shortest surah", tags: "kawthar" },
  { label: "Al-Asr", key: "103:1", note: "3 ayat", tags: "asr time" },
  { label: "An-Nasr", key: "110:1", note: "3 ayat", tags: "nasr help" },
  { label: "Al-Ikhlas", key: "112:1", note: "4 short ayat", tags: "ikhlas qul huwa" },
  { label: "Al-Falaq", key: "113:1", note: "5 short ayat", tags: "falaq daybreak" },
  { label: "An-Nas", key: "114:1", note: "6 short ayat", tags: "nas mankind" },
  { label: "Al-Fil", key: "105:1", note: "The Elephant", tags: "fil elephant" },
];

const simplify = (s: string) =>
  s.toLowerCase().replace(/^(al|an|ar|as|at|ad|adh|ash|az|az)[-\s]/, "").replace(/[^a-z0-9]/g, "");

export function matches(text: string, query: string) {
  const q = simplify(query);
  return q.length > 0 && text.split(/\s+|·/).some((part) => simplify(part).startsWith(q) || simplify(text).includes(q));
}
