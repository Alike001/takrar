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
  const members = await sql`
    select m.id, m.name,
      count(distinct l.day) filter (where l.day > current_date - 7) as days,
      bool_or(l.ayah = ${circle.ayah}) as on_ayah,
      bool_or(l.ayah = ${circle.ayah} and l.kind = 'clean') as recited,
      max(l.day) as last_day
    from circle_members m
    left join circle_logs l on l.member_id = m.id
    where m.code = ${code}
    group by m.id, m.name, m.created_at
    order by bool_or(l.ayah = ${circle.ayah} and l.kind = 'clean') desc nulls last,
      count(distinct l.day) filter (where l.day > current_date - 7) desc, m.created_at`;
  return Response.json({
    code: circle.code,
    name: circle.name,
    ayah: circle.ayah,
    note: circle.note,
    members: members.map((m) => ({
      id: m.id,
      name: m.name,
      days: Number(m.days),
      onAyah: !!m.on_ayah,
      recited: !!m.recited,
      lastDay: m.last_day,
    })),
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
