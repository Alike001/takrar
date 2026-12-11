import { db } from "@/lib/db";
import { KEY, KINDS } from "@/lib/circles";

// Practice from the reader's device, credited in each circle they belong to.
export async function POST(request: Request) {
  const b = (await request.json().catch(() => ({}))) as {
    members?: unknown;
    items?: { ayah?: unknown; kind?: unknown }[];
  };
  const members = (Array.isArray(b.members) ? b.members : [])
    .filter((m): m is string => typeof m === "string" && /^[A-Za-z0-9_-]{16}$/.test(m))
    .slice(0, 10);
  const items = (Array.isArray(b.items) ? b.items : [])
    .filter((i) => typeof i.ayah === "string" && KEY.test(i.ayah) && typeof i.kind === "string" && KINDS.has(i.kind))
    .slice(0, 50) as { ayah: string; kind: string }[];
  if (!members.length || !items.length) return Response.json({ ok: true, saved: 0 });
  const { sql, ready } = db();
  await ready;
  const rows = members.flatMap((m) => items.map((i) => [m, i.ayah, i.kind]));
  const values = rows.map((_, k) => `($${k * 3 + 1}, current_date, $${k * 3 + 2}, $${k * 3 + 3})`).join(", ");
  await sql.query(
    `insert into circle_logs (member_id, day, ayah, kind)
     select v.m, v.d, v.a, v.k from (values ${values}) as v(m, d, a, k)
     where exists (select 1 from circle_members where id = v.m)
     on conflict do nothing`,
    rows.flat(),
  );
  return Response.json({ ok: true, saved: rows.length });
}
