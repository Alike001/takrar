// What a circle works on: one ayah, a run of ayat, a page or a whole surah,
// to memorise or to read. Always inside one surah.
export type Goal = { kind: "memorise" | "read"; chapter: number; from: number; to: number };

export const goalSize = (g: Goal) => g.to - g.from + 1;

export function goalText(g: Goal, surahName?: string) {
  const name = surahName ?? `Surah ${g.chapter}`;
  const what = g.from === g.to ? `${name} ${g.chapter}:${g.from}` : `${name}, ayat ${g.from}–${g.to}`;
  return `${g.kind === "read" ? "Read" : "Memorise"} ${what}`;
}

export function goalFromKeys(kind: string | null, ayah: string, ayahTo: string | null): Goal {
  const [c, a] = ayah.split(":").map(Number);
  const b = ayahTo ? Number(ayahTo.split(":")[1]) : a;
  return { kind: kind === "read" ? "read" : "memorise", chapter: c, from: a, to: Math.max(a, b) };
}
