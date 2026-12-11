import { connection } from "next/server";
import { db } from "@/lib/db";
import { KEY, cleanName, hash, newToken, validCode } from "@/lib/circles";

type Ctx = { params: Promise<{ code: string }> };

// A circle's board: the ayah of the week and how each member is doing this week.
export async function GET(_: Request, { params }: Ctx) {
  await connection();
  const code = (await params).code.toUpperCase();
  if (!validCode(code)) return Response.json({ error: "No circle with that code." }, { status: 404 });
  const { sql, ready } = db();
  await ready;
  const [circle] = await sql`select code, name, ayah, note, created_at from circles where code = ${code}`;
  if (!circle) return Response.json({ error: "No circle with that code." }, { status: 404 });
  const ayah = circle.ayah as string;
  const [members, feed] = await Promise.all([
    sql`
      select m.id, m.name,
        count(distinct l.day) filter (where l.day > current_date - 7) as days,
        coalesce(bool_or(l.ayah = ${ayah} and l.kind = 'listen'), false) as listened,
        coalesce(bool_or(l.ayah = ${ayah} and l.kind = 'memorise'), false) as memorised,
        coalesce(bool_or(l.ayah = ${ayah} and l.kind = 'recite'), false) as tried,
        coalesce(bool_or(l.ayah = ${ayah} and l.kind = 'clean'), false) as recited,
        max(l.at) as last_at
      from circle_members m
      left join circle_logs l on l.member_id = m.id
      where m.code = ${code}
      group by m.id, m.name, m.created_at
      order by recited desc, memorised desc, days desc, m.created_at`,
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
    ayah,
    note: circle.note,
    members: members.map((m) => ({
      id: m.id,
      name: m.name,
      days: Number(m.days),
      listened: m.listened,
      memorised: m.memorised,
      tried: m.tried,
      recited: m.recited,
      lastAt: m.last_at,
    })),
    feed: feed.map((f) => ({ name: f.name, kind: f.kind, ayah: f.ayah, n: f.n, at: f.at })),
  });
}

// Join (name), or, with the admin token, set a new ayah of the week.
export async function POST(request: Request, { params }: Ctx) {
  const code = (await params).code.toUpperCase();
  if (!validCode(code)) return Response.json({ error: "No circle with that code." }, { status: 404 });
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const { sql, ready } = db();
  await ready;
  const [circle] = await sql`select admin_hash from circles where code = ${code}`;
  if (!circle) return Response.json({ error: "No circle with that code." }, { status: 404 });

  if (typeof b.leave === "string") {
    await sql`delete from circle_members where id = ${b.leave} and code = ${code}`;
    return Response.json({ ok: true });
  }

  if (typeof b.token === "string") {
    if (hash(b.token) !== circle.admin_hash) return Response.json({ error: "Only the circle's creator can change this." }, { status: 403 });
    const ayah = typeof b.ayah === "string" && KEY.test(b.ayah) ? b.ayah : null;
    const note = cleanName(b.note, 140);
    if (ayah) await sql`update circles set ayah = ${ayah}, note = ${note} where code = ${code}`;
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
