import { connection } from "next/server";
import { db } from "@/lib/db";
import { cleanName, hash, newToken, parseGoal, validCode } from "@/lib/circles";

type Ctx = { params: Promise<{ code: string }> };
const GONE = "No circle with that code. It may have been ended by the person who started it.";

// A circle's board: its goal, and how far each member has got with it.
export async function GET(_: Request, { params }: Ctx) {
  await connection();
  const code = (await params).code.toUpperCase();
  if (!validCode(code)) return Response.json({ error: GONE }, { status: 404 });
  const { sql, ready } = db();
  await ready;
  const [circle] = await sql`select code, name, ayah, ayah_to, goal, note, set_at from circles where code = ${code}`;
  if (!circle) return Response.json({ error: GONE }, { status: 404 });
  const ayah = circle.ayah as string;
  const ayahTo = (circle.ayah_to as string | null) ?? ayah;
  const [ch, from] = ayah.split(":").map(Number);
  const to = Number(ayahTo.split(":")[1]);
  const since = circle.set_at as string;

  const [members, feed] = await Promise.all([
    // For each member: how many of the goal's ayat they have heard,
    // memorised, tried reciting and recited right since the goal was set.
    sql`
      with l as (
        select member_id, day, ayah, kind, at,
          (split_part(ayah, ':', 1)::int = ${ch}
            and split_part(ayah, ':', 2)::int between ${from} and ${to}
            and at >= ${since}) as inr
        from circle_logs
      )
      select m.id, m.name,
        count(distinct l.day) filter (where l.day > current_date - 7) as days,
        count(distinct l.ayah) filter (where l.inr and l.kind in ('listen', 'read')) as heard,
        count(distinct l.ayah) filter (where l.inr and l.kind = 'memorise') as memorised,
        count(distinct l.ayah) filter (where l.inr and l.kind in ('recite', 'clean')) as tried,
        count(distinct l.ayah) filter (where l.inr and l.kind = 'clean') as recited,
        max(l.at) as last_at
      from circle_members m
      left join l on l.member_id = m.id
      where m.code = ${code}
      group by m.id, m.name, m.created_at
      order by recited desc, memorised desc, heard desc, days desc, m.created_at`,
    // Recent practice, newest first. Reading is grouped per person per day.
    sql`
      select m.name, l.kind, min(l.ayah) as ayah, count(*)::int as n, max(l.at) as at
      from circle_logs l join circle_members m on m.id = l.member_id
      where m.code = ${code} and l.day > current_date - 7
      group by m.id, m.name, l.day, l.kind, case when l.kind = 'read' then '' else l.ayah end
      order by max(l.at) desc
      limit 12`,
  ]);
  return Response.json({
    code: circle.code,
    name: circle.name,
    goal: { kind: circle.goal === "read" ? "read" : "memorise", chapter: ch, from, to },
    ayah,
    note: circle.note,
    members: members.map((m) => ({
      id: m.id,
      name: m.name,
      days: Number(m.days),
      heard: Number(m.heard),
      memorised: Number(m.memorised),
      tried: Number(m.tried),
      recited: Number(m.recited),
      lastAt: m.last_at,
    })),
    feed: feed.map((f) => ({ name: f.name, kind: f.kind, ayah: f.ayah, n: f.n, at: f.at })),
  });
}

// Join (name), leave (member id), or, with the admin token, set a new goal or
// end the circle for everyone.
export async function POST(request: Request, { params }: Ctx) {
  const code = (await params).code.toUpperCase();
  if (!validCode(code)) return Response.json({ error: GONE }, { status: 404 });
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const { sql, ready } = db();
  await ready;
  const [circle] = await sql`select admin_hash from circles where code = ${code}`;
  if (!circle) return Response.json({ error: GONE }, { status: 404 });

  if (typeof b.leave === "string") {
    await sql`delete from circle_members where id = ${b.leave} and code = ${code}`;
    return Response.json({ ok: true });
  }

  if (typeof b.token === "string") {
    if (hash(b.token) !== circle.admin_hash) return Response.json({ error: "Only the person who started the circle can change this." }, { status: 403 });
    if (b.end === true) {
      await sql`delete from circles where code = ${code}`;
      return Response.json({ ok: true, ended: true });
    }
    const goal = parseGoal(b.goal);
    if (!goal) return Response.json({ error: "Pick a surah and the ayat to learn." }, { status: 400 });
    const note = cleanName(b.note, 140);
    await sql`update circles set ayah = ${goal.ayah}, ayah_to = ${goal.ayahTo}, goal = ${goal.kind}, note = ${note}, set_at = now()
      where code = ${code}`;
    return Response.json({ ok: true });
  }

  const name = cleanName(b.name);
  if (!name) return Response.json({ error: "Write your name so the circle knows who you are." }, { status: 400 });
  const [{ n }] = await sql`select count(*)::int as n from circle_members where code = ${code}`;
  if (n >= 200) return Response.json({ error: "This circle is full." }, { status: 400 });
  const member = newToken().slice(0, 16);
  await sql`insert into circle_members (id, code, name) values (${member}, ${code}, ${name})`;
  return Response.json({ member });
}
