import { connection } from "next/server";
import { AUTH_ENV, getSession, userApi } from "@/lib/quranId";

type Streaks = { data: { days: number; status: string }[] };

// Who is signed in, and their Quran.com reading streak.
export async function GET(request: Request) {
  await connection();
  const s = await getSession();
  if (!s) return Response.json({ signedIn: false, env: AUTH_ENV });
  const tz = new URL(request.url).searchParams.get("tz") ?? "UTC";
  const day = (d: Date) => d.toISOString().slice(0, 10);
  let streak = 0;
  try {
    const now = new Date();
    const r = await userApi<Streaks>(
      s,
      `/v1/streaks?from=${day(new Date(now.getTime() - 400 * 864e5))}&to=${day(new Date(now.getTime() + 864e5))}&type=QURAN&status=ACTIVE&first=1`,
      { tz },
    );
    streak = r.data[0]?.days ?? 0;
  } catch (e) {
    console.error(e);
  }
  return Response.json({ signedIn: true, name: s.name, streak, env: AUTH_ENV });
}
