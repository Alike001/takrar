import { connection } from "next/server";
import { qf } from "@/lib/qf";
import type { Chapter } from "@/lib/types";

type QfChapters = {
  chapters: {
    id: number;
    name_simple: string;
    name_arabic: string;
    verses_count: number;
    pages: [number, number];
    translated_name: { name: string };
  }[];
};

export async function GET() {
  // Fetch from the Quran Foundation per request, not at build time.
  await connection();
  try {
    const { chapters } = await qf<QfChapters>("/chapters");
    const list: Chapter[] = chapters.map((c) => ({
      id: c.id,
      name: c.name_simple,
      arabic: c.name_arabic,
      meaning: c.translated_name.name,
      verses: c.verses_count,
      pages: c.pages,
    }));
    return Response.json(list);
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Could not load surahs." }, { status: 502 });
  }
}
