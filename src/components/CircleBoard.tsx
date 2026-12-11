"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpenText, Check, GraduationCap, Headphones, LogOut, Mic, Pencil, Share2 } from "lucide-react";
import type { Chapter, VersePayload } from "@/lib/types";
import { leaveCircle, saveCircle, useMyCircles } from "@/lib/myCircles";
import AyahPicker from "./AyahPicker";
import { StarMark } from "./Logo";

type Member = {
  id: string;
  name: string;
  days: number;
  listened: boolean;
  memorised: boolean;
  tried: boolean;
  recited: boolean;
  lastAt: string | null;
};
type Board = {
  code: string;
  name: string;
  ayah: string;
  note: string;
  members: Member[];
  feed: { name: string; kind: string; ayah: string; n: number; at: string }[];
};

function ago(iso: string | null) {
  if (!iso) return "not yet";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 2) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

function feedText(f: Board["feed"][number]) {
  switch (f.kind) {
    case "clean":
      return `recited ${f.ayah} with every word right`;
    case "recite":
      return `practised reciting ${f.ayah}`;
    case "memorise":
      return `finished the lesson for ${f.ayah}`;
    case "listen":
      return `listened to ${f.ayah} on repeat`;
    default:
      return f.n > 1 ? `read ${f.n} ayat` : `read ${f.ayah}`;
  }
}
const FEED_ICON: Record<string, typeof Mic> = { clean: Mic, recite: Mic, memorise: GraduationCap, listen: Headphones, read: BookOpenText };

const STEPS = [
  { key: "listened", label: "Listened", icon: Headphones, how: "looped the ayah in Takrar" },
  { key: "memorised", label: "Memorised", icon: GraduationCap, how: "finished the guided lesson" },
  { key: "recited", label: "Recited", icon: Mic, how: "Takrar listened and heard every word right" },
] as const;

export default function CircleBoard({ code, fresh }: { code: string; fresh: boolean }) {
  const router = useRouter();
  const mine = useMyCircles();
  const me = mine.find((c) => c.code === code) ?? null;
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [you, setYou] = useState(() => mine[0]?.you ?? "");
  const [verse, setVerse] = useState<VersePayload | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [picking, setPicking] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/circles/${code}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setBoard(d);
      })
      .catch((e: Error) => setError(e.message || "Could not open this circle."));
  }, [code]);

  // Load now, and again whenever the reader comes back to this page or tab.
  useEffect(() => {
    load();
    const again = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, [load]);

  useEffect(() => {
    fetch("/api/chapters").then((r) => r.json()).then((d) => Array.isArray(d) && setChapters(d));
  }, []);

  // Keep the saved name in step with the circle's.
  const boardName = board?.name;
  useEffect(() => {
    if (me && boardName && me.name !== boardName) saveCircle({ ...me, name: boardName });
  }, [me, boardName]);

  const ayah = board?.ayah;
  useEffect(() => {
    if (!ayah) return;
    fetch(`/api/verse?key=${ayah}&reciter=7&lang=en`).then((r) => r.json()).then((d) => d.words && setVerse(d));
  }, [ayah]);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch(`/api/circles/${code}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: you }),
    });
    const d = await r.json();
    if (!r.ok) return setError(d.error);
    saveCircle({ code, name: board?.name ?? code, member: d.member, you });
    load();
  };

  const setAyah = async (key: string) => {
    setPicking(false);
    if (!me?.token) return;
    await fetch(`/api/circles/${code}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: me.token, ayah: key }),
    });
    setVerse(null);
    load();
  };

  const inviteText = () => `Join our circle "${board?.name}" on Takrar and learn this week's ayah with us: ${window.location.origin}/c/${code}`;
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: board?.name, text: inviteText() });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(inviteText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (error && !board) {
    return (
      <div className="rounded-3xl bg-paper p-8 text-center ring-1 ring-green/10">
        <p className="text-wrong">{error}</p>
        <Link href="/circles" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-green px-5 text-paper">
          Back to Circles
        </Link>
      </div>
    );
  }
  if (!board) return <div className="h-96 animate-pulse rounded-[28px] bg-paper" aria-label="Loading" />;

  const chapter = chapters.find((c) => c.id === Number(board.ayah.split(":")[0]));
  const done = board.members.filter((m) => m.recited).length;
  const total = board.members.length;
  const meRow = board.members.find((m) => m.id === me?.member);
  const next = !meRow ? null : !meRow.listened ? 0 : !meRow.memorised ? 1 : !meRow.recited ? 2 : 3;

  return (
    <div className="space-y-4">
      <header className="pattern-night rounded-[28px] p-5 text-paper sm:p-7">
        <div className="flex items-center gap-4">
          {/* How much of the circle can recite the ayah */}
          <div
            className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full"
            style={{ background: `conic-gradient(var(--color-gold) ${(done / Math.max(1, total)) * 360}deg, rgb(255 255 255 / 0.12) 0)` }}
            aria-hidden="true"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-night font-display text-lg font-semibold">
              {done}/{total}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-gold">
              Circle · <span className="font-mono">{code}</span>
            </p>
            <h1 className="truncate font-display text-2xl font-semibold sm:text-3xl">{board.name}</h1>
            <p className="text-sm text-paper/75">
              {done} of {total} can recite this week&apos;s ayah
            </p>
          </div>
          <button onClick={share} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-gold px-4 text-sm font-semibold text-night">
            {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            <span className="hidden sm:inline">{copied ? "Copied" : "Invite"}</span>
          </button>
        </div>
        {fresh && (
          <p className="mt-4 rounded-2xl bg-paper/10 p-3 text-sm">
            Your circle is ready. Send the link, or tell people the code <b className="font-mono">{code}</b>.{" "}
            <a
              href={`https://wa.me/?text=${encodeURIComponent(inviteText())}`}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-gold underline"
            >
              Share on WhatsApp
            </a>
          </p>
        )}
      </header>

      {/* Ayah of the week, and your next step with it */}
      <section className="frame-illuminated rounded-[28px] bg-paper p-5 sm:p-7">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-gold">Ayah of the week</p>
          {me?.token && (
            <button
              onClick={() => setPicking(true)}
              className="flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-green ring-1 ring-green/15 hover:ring-gold"
            >
              <Pencil className="h-3.5 w-3.5" /> Change
            </button>
          )}
        </div>
        <p className="mt-1 font-display text-xl font-semibold text-green">
          {chapter?.name ?? "…"} <span className="font-sans text-base font-normal text-muted">{board.ayah}</span>
        </p>
        {verse ? (
          <>
            <p className="quran mt-3 text-center text-3xl leading-[2.1] text-ink">{verse.words.map((w) => w.text).join(" ")}</p>
            <p className="mt-2 text-center text-sm text-muted">{verse.translation}</p>
          </>
        ) : (
          <div className="mt-3 h-20 animate-pulse rounded-2xl bg-green-soft" />
        )}

        {me && next !== null && (
          <ol className="mt-5 grid grid-cols-3 gap-2" aria-label="Your steps">
            {STEPS.map((s, i) => {
              const ok = i < next;
              const now = i === next;
              return (
                <li
                  key={s.key}
                  className={`flex flex-col items-center gap-1 rounded-2xl px-2 py-3 text-center text-xs font-semibold ${
                    ok ? "bg-gold-soft text-green" : now ? "bg-green text-paper" : "bg-green-soft/60 text-muted"
                  }`}
                >
                  {ok ? <Check className="h-5 w-5 text-gold" /> : <s.icon className="h-5 w-5" />}
                  {s.label}
                </li>
              );
            })}
          </ol>
        )}
        <Link
          href={`/loop?v=${board.ayah}`}
          className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-full bg-green font-semibold text-paper"
        >
          {next === 3 ? (
            <>
              <StarMark className="h-5 w-5 text-gold" /> You can recite it. Revise it
            </>
          ) : (
            <>
              {next === 2 ? "Now recite it from memory" : next === 1 ? "Now memorise it" : "Practise this ayah"} <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Link>
      </section>

      {!me && (
        <form onSubmit={join} className="rounded-3xl bg-gold-soft/70 p-5 ring-1 ring-gold/40">
          <p className="font-display text-lg font-semibold text-green">Join {board.name}</p>
          <p className="text-sm text-muted">Your name is all it takes. Then your practice shows here for the circle.</p>
          <div className="mt-3 flex gap-2">
            <input
              value={you}
              onChange={(e) => setYou(e.target.value)}
              required
              maxLength={40}
              placeholder="Your name"
              className="min-h-12 min-w-0 flex-1 rounded-xl bg-paper px-3 ring-1 ring-green/15 focus:outline-none focus:ring-gold"
            />
            <button className="min-h-12 rounded-full bg-green px-5 font-semibold text-paper">Join</button>
          </div>
          {error && <p className="mt-2 text-sm text-wrong">{error}</p>}
        </form>
      )}

      {/* Everyone's steps with the ayah this week */}
      <section className="rounded-3xl bg-paper p-5 ring-1 ring-green/10">
        <h2 className="font-display text-lg font-semibold text-green">This week</h2>
        <ul className="mt-2 divide-y divide-green/10">
          {board.members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-semibold ${
                  m.recited ? "bg-gold text-night" : "bg-green-soft text-green"
                }`}
              >
                {m.recited ? <StarMark className="h-5 w-5" /> : m.name[0]?.toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-green">
                  {m.name}
                  {me?.member === m.id ? <span className="font-normal text-muted"> (you)</span> : null}
                </p>
                <p className="text-xs text-muted">
                  {m.days} {m.days === 1 ? "day" : "days"} this week · last practised {ago(m.lastAt)}
                </p>
              </div>
              <span className="flex shrink-0 gap-1">
                {STEPS.map((s) => {
                  const ok = m[s.key];
                  const half = s.key === "recited" && !ok && m.tried;
                  return (
                    <span
                      key={s.key}
                      title={`${s.label}${ok ? "" : half ? ": tried, still polishing" : ": not yet"}`}
                      className={`flex h-8 w-8 items-center justify-center rounded-full ${
                        ok ? "bg-gold text-night" : half ? "bg-gold-soft text-green ring-1 ring-gold" : "bg-green/5 text-green/30"
                      }`}
                    >
                      <s.icon className="h-4 w-4" />
                      <span className="sr-only">
                        {s.label}: {ok ? "done" : half ? "tried" : "not yet"}
                      </span>
                    </span>
                  );
                })}
              </span>
            </li>
          ))}
        </ul>

        <details className="mt-3 rounded-2xl bg-green-soft/50 px-4 py-2 text-sm">
          <summary className="cursor-pointer py-1 font-semibold text-green">How does Takrar know?</summary>
          <ul className="space-y-1.5 pb-2 pt-1 text-muted">
            {STEPS.map((s) => (
              <li key={s.key} className="flex items-start gap-2">
                <s.icon className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <span>
                  <b className="text-green">{s.label}</b>: {s.how}.
                </span>
              </li>
            ))}
            <li className="text-xs">It counts what each person does in Takrar on their own phone. Nobody types it in.</li>
          </ul>
        </details>
      </section>

      {board.feed.length > 0 && (
        <section className="rounded-3xl bg-paper p-5 ring-1 ring-green/10">
          <h2 className="font-display text-lg font-semibold text-green">Recent</h2>
          <ul className="mt-2 space-y-2.5">
            {board.feed.map((f, i) => {
              const Icon = FEED_ICON[f.kind] ?? BookOpenText;
              return (
                <li key={i} className="flex items-start gap-2.5 text-sm">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${f.kind === "clean" ? "text-gold" : "text-green/50"}`} />
                  <span className="flex-1 text-ink">
                    <b className="text-green">{f.name}</b> {feedText(f)}
                  </span>
                  <span className="shrink-0 text-xs text-muted">{ago(f.at)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {me && (
        <button
          onClick={() => {
            if (!confirm(`Leave ${board.name}? You can join again with the code.`)) return;
            fetch(`/api/circles/${code}`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ leave: me.member }),
            }).catch(() => {});
            leaveCircle(code);
            router.push("/circles");
          }}
          className="mx-auto flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm text-muted hover:text-wrong"
        >
          <LogOut className="h-4 w-4" /> Leave this circle
        </button>
      )}

      {picking && <AyahPicker chapters={chapters} kids={false} onPick={setAyah} onClose={() => setPicking(false)} />}
    </div>
  );
}
