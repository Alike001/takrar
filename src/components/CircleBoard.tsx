"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  Check,
  GraduationCap,
  Headphones,
  LogOut,
  Mic,
  Pencil,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import type { Chapter, VersePayload } from "@/lib/types";
import { goalSize, goalText, type Goal } from "@/lib/goal";
import { leaveCircle, saveCircle, useMyCircles } from "@/lib/myCircles";
import GoalPicker from "./GoalPicker";
import { StarMark } from "./Logo";

type Member = {
  id: string;
  name: string;
  days: number;
  heard: number;
  memorised: number;
  tried: number;
  recited: number;
  lastAt: string | null;
};
type Board = {
  code: string;
  name: string;
  goal: Goal;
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

type StepKey = "heard" | "memorised" | "recited";
const MEMORISE_STEPS: { key: StepKey; label: string; icon: typeof Mic; how: string }[] = [
  { key: "heard", label: "Listened", icon: Headphones, how: "looped it, or heard it played in Read" },
  { key: "memorised", label: "Memorised", icon: GraduationCap, how: "finished the guided lesson" },
  { key: "recited", label: "Recited", icon: Mic, how: "Takrar listened and heard every word right" },
];
const READ_STEPS: typeof MEMORISE_STEPS = [{ key: "heard", label: "Read", icon: BookOpenText, how: "read or listened to it in Takrar" }];

export default function CircleBoard({ code, fresh }: { code: string; fresh: boolean }) {
  const router = useRouter();
  const mine = useMyCircles();
  const me = mine.find((c) => c.code === code) ?? null;
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [you, setYou] = useState(() => mine[0]?.you ?? "");
  const [verse, setVerse] = useState<VersePayload | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [sheet, setSheet] = useState<null | "goal" | "leave" | "end">(null);
  const [draft, setDraft] = useState<Goal | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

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

  const firstKey = board ? `${board.goal.chapter}:${board.goal.from}` : null;
  useEffect(() => {
    if (!firstKey) return;
    fetch(`/api/verse?key=${firstKey}&reciter=7&lang=en`).then((r) => r.json()).then((d) => d.words && setVerse(d));
  }, [firstKey]);

  const post = (body: object) =>
    fetch(`/api/circles/${code}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await post({ name: you });
    const d = await r.json();
    if (!r.ok) return setError(d.error);
    saveCircle({ code, name: board?.name ?? code, member: d.member, you });
    load();
  };

  const saveGoal = async () => {
    if (!me?.token || !draft) return;
    setSheet(null);
    await post({ token: me.token, goal: draft });
    setVerse(null);
    load();
  };

  const leave = async () => {
    setBusy(true);
    if (me) await post({ leave: me.member }).catch(() => {});
    leaveCircle(code);
    router.push("/circles");
  };
  const end = async () => {
    setBusy(true);
    if (me?.token) await post({ token: me.token, end: true }).catch(() => {});
    leaveCircle(code);
    router.push("/circles");
  };

  const inviteText = () =>
    `Join our circle "${board?.name}" on Takrar and learn with us: ${window.location.origin}/c/${code}`;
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

  const back = (
    <Link href="/circles" className="inline-flex min-h-10 items-center gap-1.5 rounded-full pr-3 text-sm font-semibold text-green hover:text-gold">
      <ArrowLeft className="h-4 w-4" /> All circles
    </Link>
  );

  if (error && !board) {
    return (
      <div className="space-y-3">
        {back}
        <div className="rounded-3xl bg-paper p-8 text-center ring-1 ring-green/10">
          <p className="text-muted">{error}</p>
          <button
            onClick={() => {
              leaveCircle(code);
              router.push("/circles");
            }}
            className="mt-4 inline-flex min-h-11 items-center rounded-full bg-green px-5 text-paper"
          >
            Back to Circles
          </button>
        </div>
      </div>
    );
  }
  if (!board) return <div className="h-96 animate-pulse rounded-[28px] bg-paper" aria-label="Loading" />;

  const g = board.goal;
  const size = goalSize(g);
  const chapter = chapters.find((c) => c.id === g.chapter);
  const steps = g.kind === "read" ? READ_STEPS : MEMORISE_STEPS;
  const finalStep = steps[steps.length - 1].key;
  const done = board.members.filter((m) => m[finalStep] >= size).length;
  const total = board.members.length;
  const meRow = board.members.find((m) => m.id === me?.member);
  const next = meRow ? steps.findIndex((s) => meRow[s.key] < size) : -2; // -1: all done
  const href = g.kind === "read" ? `/read?v=${firstKey}` : `/loop?v=${firstKey}`;
  const doneWord = g.kind === "read" ? "have read it" : "can recite it";

  return (
    <div className="space-y-4">
      {back}
      <header className="pattern-night rounded-[28px] p-5 text-paper sm:p-7">
        <div className="flex items-center gap-4">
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
              {done} of {total} {doneWord}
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
            <a href={`https://wa.me/?text=${encodeURIComponent(inviteText())}`} target="_blank" rel="noreferrer" className="font-semibold text-gold underline">
              Share on WhatsApp
            </a>
          </p>
        )}
      </header>

      {/* The goal, and your next step with it */}
      <section className="frame-illuminated rounded-[28px] bg-paper p-5 sm:p-7">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-gold">The circle&apos;s goal</p>
          {me?.token && (
            <button
              onClick={() => {
                setDraft(g);
                setSheet("goal");
              }}
              className="flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-green ring-1 ring-green/15 hover:ring-gold"
            >
              <Pencil className="h-3.5 w-3.5" /> Change
            </button>
          )}
        </div>
        <p className="mt-1 font-display text-xl font-semibold text-green">{goalText(g, chapter?.name)}</p>
        <p className="text-sm text-muted">
          {size === 1 ? "One ayah" : `${size} ayat`}
          {chapter && size === chapter.verses ? " · the whole surah" : ""}
        </p>
        {verse ? (
          <>
            <p className="quran mt-3 text-center text-3xl leading-[2.1] text-ink">
              {verse.words.map((w) => w.text).join(" ")}
              {size > 1 ? " …" : ""}
            </p>
            <p className="mt-2 text-center text-sm text-muted">{verse.translation}</p>
          </>
        ) : (
          <div className="mt-3 h-20 animate-pulse rounded-2xl bg-green-soft" />
        )}

        {meRow && steps.length > 1 && (
          <ol className="mt-5 grid grid-cols-3 gap-2" aria-label="Your steps">
            {steps.map((s, i) => {
              const ok = meRow[s.key] >= size;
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
                  {size > 1 && <span className="font-normal opacity-80">{Math.min(meRow[s.key], size)}/{size}</span>}
                </li>
              );
            })}
          </ol>
        )}
        <Link href={href} className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-full bg-green font-semibold text-paper">
          {next === -1 ? (
            <>
              <StarMark className="h-5 w-5 text-gold" /> Done, MashaAllah. Revise it
            </>
          ) : (
            <>
              {g.kind === "read"
                ? "Read it"
                : next === 2
                  ? "Now recite it from memory"
                  : next === 1
                    ? "Now memorise it"
                    : "Start: listen and learn"}{" "}
              <ArrowRight className="h-4 w-4" />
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

      {/* Everyone's progress with the goal */}
      <section className="rounded-3xl bg-paper p-5 ring-1 ring-green/10">
        <h2 className="font-display text-lg font-semibold text-green">Everyone</h2>
        <ul className="mt-2 divide-y divide-green/10">
          {board.members.map((m) => {
            const finished = m[finalStep] >= size;
            return (
              <li key={m.id} className="flex items-center gap-3 py-3">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-semibold ${
                    finished ? "bg-gold text-night" : "bg-green-soft text-green"
                  }`}
                >
                  {finished ? <StarMark className="h-5 w-5" /> : m.name[0]?.toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-green">
                    {m.name}
                    {me?.member === m.id ? <span className="font-normal text-muted"> (you)</span> : null}
                  </p>
                  <p className="text-xs text-muted">
                    {size > 1 ? `${steps[steps.length - 1].label} ${Math.min(m[finalStep], size)} of ${size} · ` : ""}
                    last practised {ago(m.lastAt)}
                  </p>
                </div>
                <span className="flex shrink-0 gap-1">
                  {steps.map((s) => {
                    const n = Math.min(m[s.key], size);
                    const half = s.key === "recited" && n < size && m.tried > 0;
                    const pct = (n / size) * 360;
                    return (
                      <span
                        key={s.key}
                        title={`${s.label}: ${n} of ${size}${half ? " (tried, still polishing)" : ""}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full"
                        style={{
                          background:
                            n >= size
                              ? "var(--color-gold)"
                              : `conic-gradient(var(--color-gold) ${pct}deg, ${half ? "var(--color-gold-soft)" : "rgb(0 0 0 / 0.05)"} 0)`,
                        }}
                      >
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full ${
                            n >= size ? "bg-gold text-night" : n > 0 || half ? "bg-paper text-green" : "bg-paper text-green/30"
                          }`}
                        >
                          <s.icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="sr-only">
                          {s.label}: {n} of {size}
                        </span>
                      </span>
                    );
                  })}
                </span>
              </li>
            );
          })}
        </ul>

        <details className="mt-3 rounded-2xl bg-green-soft/50 px-4 py-2 text-sm">
          <summary className="cursor-pointer py-1 font-semibold text-green">How does Takrar know?</summary>
          <ul className="space-y-1.5 pb-2 pt-1 text-muted">
            {steps.map((s) => (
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
        <div className="flex justify-center">
          {me.token ? (
            <button onClick={() => setSheet("end")} className="flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm text-muted hover:text-wrong">
              <Trash2 className="h-4 w-4" /> End this circle
            </button>
          ) : (
            <button onClick={() => setSheet("leave")} className="flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm text-muted hover:text-wrong">
              <LogOut className="h-4 w-4" /> Leave this circle
            </button>
          )}
        </div>
      )}

      {sheet && (
        <Sheet onClose={() => setSheet(null)} title={sheet === "goal" ? "Change the goal" : sheet === "end" ? `End ${board.name}?` : `Leave ${board.name}?`}>
          {sheet === "goal" && draft && (
            <>
              <p className="mb-3 text-sm text-muted">Everyone starts fresh on the new goal. Past practice stays in Recent.</p>
              <GoalPicker value={draft} onChange={setDraft} />
              <button onClick={saveGoal} className="mt-4 min-h-12 w-full rounded-full bg-green font-semibold text-paper">
                Save: {goalText(draft, chapters.find((c) => c.id === draft.chapter)?.name)}
              </button>
            </>
          )}
          {sheet === "leave" && (
            <>
              <p className="text-sm text-muted">Your name comes off the circle. You can join again any time with the code {code}.</p>
              <SheetButtons busy={busy} onCancel={() => setSheet(null)} onConfirm={leave} confirm="Leave" busyText="Leaving…" />
            </>
          )}
          {sheet === "end" && (
            <>
              <p className="text-sm text-muted">
                The circle closes for everyone in it, and its progress is deleted. This can&apos;t be undone.
              </p>
              <SheetButtons busy={busy} onCancel={() => setSheet(null)} onConfirm={end} confirm="End the circle" busyText="Ending…" />
            </>
          )}
        </Sheet>
      )}
    </div>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-night/50 p-3 sm:items-center" onClick={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="sheet max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[28px] bg-paper p-5 shadow-2xl"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-semibold text-green">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-green-soft">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function SheetButtons({
  onCancel,
  onConfirm,
  confirm,
  busy,
  busyText,
}: {
  onCancel: () => void;
  onConfirm: () => void;
  confirm: string;
  busy: boolean;
  busyText: string;
}) {
  return (
    <div className="mt-5 grid grid-cols-2 gap-2">
      <button onClick={onCancel} className="min-h-12 rounded-full font-semibold text-green ring-1 ring-green/15 hover:ring-gold">
        Cancel
      </button>
      <button
        type="button"
        onClick={onConfirm}
        disabled={busy}
        className="relative z-10 min-h-12 rounded-full bg-wrong font-semibold text-paper disabled:opacity-60"
      >
        {busy ? busyText : confirm}
      </button>
    </div>
  );
}
