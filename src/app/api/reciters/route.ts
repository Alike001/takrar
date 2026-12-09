import { connection } from "next/server";
import { qf } from "@/lib/qf";
import type { Reciter } from "@/lib/types";

type QfReciters = {
  reciters: { id: number; name: string; style?: { name: string } }[];
};

export async function GET() {
  // Fetch from the Quran Foundation per request, not at build time.
  await connection();
  try {
    const { reciters } = await qf<QfReciters>("/resources/chapter_reciters");
    const list: Reciter[] = reciters
      // Streaming variants have no per-word timings.
      .filter((r) => !/streaming/i.test(r.name))
      .map((r) => ({ id: r.id, name: r.name.replace(/`/g, ""), style: r.style?.name ?? "" }));
    return Response.json(list);
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Could not load reciters." }, { status: 502 });
  }
}
