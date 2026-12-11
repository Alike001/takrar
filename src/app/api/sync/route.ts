import { getSession, userApi } from "@/lib/quranId";

// What the reader did in Takrar, credited to their Quran.com account:
// an activity day (counts toward their streak) and their latest ayah.
export async function POST(request: Request) {
  const s = await getSession();
  if (!s) return Response.json({ signedIn: false }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { ranges?: string[]; seconds?: number; key?: string; tz?: string };
  const ranges = (body.ranges ?? []).filter((r) => /^\d{1,3}:\d{1,3}-\d{1,3}:\d{1,3}$/.test(r)).slice(0, 50);
  const seconds = Math.max(1, Math.min(3600, Math.round(body.seconds ?? 30)));
  const tz = typeof body.tz === "string" && body.tz.length < 64 ? body.tz : "UTC";
  const done: string[] = [];
  try {
    if (ranges.length) {
      await userApi(s, "/v1/activity-days", {
        method: "POST",
        tz,
        body: JSON.stringify({ type: "QURAN", seconds, ranges, mushafId: 4 }),
      });
      done.push("activity");
    }
    const key = body.key && /^\d{1,3}:\d{1,3}$/.test(body.key) ? body.key : null;
    if (key) {
      const [chapterNumber, verseNumber] = key.split(":").map(Number);
      await userApi(s, "/v1/reading-sessions", { method: "POST", tz, body: JSON.stringify({ chapterNumber, verseNumber }) });
      done.push("session");
    }
    return Response.json({ ok: true, done });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, done }, { status: 502 });
  }
}
