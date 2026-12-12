import "server-only";
import { neon } from "@neondatabase/serverless";

// Circles live in Postgres (Neon). Only what a circle needs is stored: its
// name, the ayah of the week, members' chosen display names, and which days
// they practised which ayah. No emails, no accounts.
let ready: Promise<unknown> | null = null;
export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const sql = neon(url);
  ready ??= sql.transaction([
    sql`create table if not exists circles (
      code text primary key,
      name text not null,
      ayah text not null,
      note text not null default '',
      admin_hash text not null,
      created_at timestamptz not null default now()
    )`,
    sql`create table if not exists circle_members (
      id text primary key,
      code text not null references circles(code) on delete cascade,
      name text not null,
      created_at timestamptz not null default now()
    )`,
    sql`create table if not exists circle_logs (
      member_id text not null references circle_members(id) on delete cascade,
      day date not null,
      ayah text not null,
      kind text not null,
      primary key (member_id, day, ayah, kind)
    )`,
    sql`alter table circle_logs add column if not exists at timestamptz not null default now()`,
    sql`alter table circles add column if not exists goal text not null default 'memorise'`,
    sql`alter table circles add column if not exists ayah_to text`,
    sql`alter table circles add column if not exists set_at timestamptz`,
    sql`update circles set set_at = created_at where set_at is null`,
  ]).catch((e) => {
    ready = null;
    throw e;
  });
  return { sql, ready };
}
