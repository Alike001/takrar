import { db } from "@/lib/db";
import { KEY, cleanName, hash, newCode, newToken, parseGoal } from "@/lib/circles";

// Start a circle. The creator gets a private admin token (kept on their
// device) to change the ayah of the week, and joins as the first member.
export async function POST(request: Request) {
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const name = cleanName(b.name, 60);
  const you = cleanName(b.you);
  const ayah1 = typeof b.ayah === "string" && KEY.test(b.ayah) ? b.ayah : "1:1";
  const goal = parseGoal(b.goal) ?? { kind: "memorise", ayah: ayah1, ayahTo: ayah1 };
  if (!name || !you) return Response.json({ error: "Give the circle a name and your name." }, { status: 400 });
  const { sql, ready } = db();
  await ready;
  const code = newCode();
  const token = newToken();
  const member = newToken().slice(0, 16);
  await sql.transaction([
    sql`insert into circles (code, name, ayah, ayah_to, goal, admin_hash, set_at)
        values (${code}, ${name}, ${goal.ayah}, ${goal.ayahTo}, ${goal.kind}, ${hash(token)}, now())`,
    sql`insert into circle_members (id, code, name) values (${member}, ${code}, ${you})`,
  ]);
  return Response.json({ code, token, member });
}
