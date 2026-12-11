import { connection } from "next/server";
import { qf } from "@/lib/qf";
import type { Reciter } from "@/lib/types";
import { UNRELIABLE_RECITERS } from "@/lib/reciters";

type QfReciters = {
  reciters: { id: number; name: string; style?: { name: string } }[];
};

export async function GET() {
  // Fetch from the Quran Foundation per request, not at build time.
  await connection();
  try {
    const { reciters } = await qf<QfReciters>("/resources/chapter_reciters");
    const list: Reciter[] = reciters
      // Leave out streaming copies and reciters whose timings are off.
      .filter((r) => !/streaming/i.test(r.name) && !UNRELIABLE_RECITERS.has(r.id))
      .map((r) => ({ id: r.id, name: r.name.replace(/`/g, ""), style: r.style?.name ?? "" }));
    return Response.json(list);
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Could not load reciters." }, { status: 502 });
  }
}
