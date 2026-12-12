"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Headphones, GraduationCap, Mic, Plus, Users } from "lucide-react";
import { leaveCircle, saveCircle, useMyCircles, type MyCircle } from "@/lib/myCircles";
import { goalSize, goalText, type Goal } from "@/lib/goal";
import GoalPicker from "./GoalPicker";
import { loadPrefs } from "@/lib/store";
import { StarMark } from "./Logo";

const KINDS = ["Family", "Halaqah", "Class", "Friends"];
type Summary = { goal: Goal; members: { name: string; heard: number; recited: number }[] };

// Your circles first; starting or joining another underneath.
export default function CirclesHome() {
  const mine = useMyCircles();
  const [open, setOpen] = useState<"start" | "join" | null>(null);
  const has = mine.length > 0;

  return (
    <div className="space-y-5">
      <header className="pattern-night overflow-hidden rounded-[28px] p-6 text-paper sm:p-8">
        <Users className="h-8 w-8 text-gold" />
        <h1 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Circles</h1>
        <p className="mt-2 max-w-lg text-paper/80">
          Learn the Quran together. A family, halaqah or class picks what to learn (an ayah, a page or a whole surah), and
          everyone sees who has listened, memorised and recited it.
        </p>
        {!has && (
          <ol className="mt-5 grid max-w-lg grid-cols-3 gap-2 text-center text-xs text-paper/80">
            {[
              { icon: Plus, t: "Start a circle" },
              { icon: Users, t: "Send the link" },
              { icon: Mic, t: "Practise together" },
            ].map((s, i) => (
              <li key={i} className="rounded-2xl bg-paper/10 px-2 py-3">
                <s.icon className="mx-auto mb-1 h-5 w-5 text-gold" />
                {s.t}
              </li>
            ))}
          </ol>
        )}
      </header>

      {has && (
        <section>
          <h2 className="mb-2 px-1 font-display text-lg font-semibold text-green">Your circles</h2>
          <ul className="space-y-3">
            {mine.map((c) => (
              <CircleCard key={c.code} circle={c} />
            ))}
          </ul>
        </section>
      )}

      {has ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setOpen(open === "start" ? null : "start")}
            aria-expanded={open === "start"}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-full font-semibold ring-1 ${
              open === "start" ? "bg-green text-paper ring-green" : "text-green ring-green/15 hover:ring-gold"
            }`}
          >
            <Plus className="h-4 w-4" /> Start another
          </button>
          <button
            onClick={() => setOpen(open === "join" ? null : "join")}
            aria-expanded={open === "join"}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-full font-semibold ring-1 ${
              open === "join" ? "bg-green text-paper ring-green" : "text-green ring-green/15 hover:ring-gold"
            }`}
          >
            Join with a code
          </button>
        </div>
      ) : null}

      {(!has || open) && (
        <div className={has ? "" : "grid gap-4 sm:grid-cols-2"}>
          {(!has || open === "start") && <StartForm defaultYou={mine[0]?.you ?? ""} onDone={() => setOpen(null)} />}
          {(!has || open === "join") && <JoinForm onDone={() => setOpen(null)} />}
        </div>
      )}

      <p className="px-1 text-xs text-muted">
        Circles keep only the names people choose and which days they practised. No emails, no accounts.
      </p>
    </div>
  );
}

// Surah names, fetched once for every card.
let chapterNames: Promise<Map<number, string>> | null = null;
const namesOf = () =>
  (chapterNames ??= fetch("/api/chapters")
    .then((r) => r.json())
    .then((d: { id: number; name: string }[]) => new Map(d.map((c) => [c.id, c.name])))
    .catch(() => {
      chapterNames = null;
      return new Map<number, string>();
    }));

function CircleCard({ circle }: { circle: MyCircle }) {
  const [s, setS] = useState<Summary | null>(null);
  const [surah, setSurah] = useState<string | undefined>();
  useEffect(() => {
    fetch(`/api/circles/${circle.code}`)
      .then((r) => {
        // Ended by the person who started it: take it off this device's list.
        if (r.status === 404) leaveCircle(circle.code);
        return r.ok ? r.json() : null;
      })
      .then((d) => {
        if (!d) return;
        setS(d);
        namesOf().then((m) => setSurah(m.get(d.goal.chapter)));
      })
      .catch(() => {});
  }, [circle.code]);
  const size = s ? goalSize(s.goal) : 1;
  const step = s?.goal.kind === "read" ? "read" : "recited";
  const progress = (m: Summary["members"][number]) => Math.min(size, s?.goal.kind === "read" ? m.heard : m.recited);
  const finished = (m: Summary["members"][number]) => progress(m) >= size;
  const done = s?.members.filter(finished).length ?? 0;
  const total = s?.members.length ?? 0;
  return (
    <li>
      <a href={`/c/${circle.code}`} className="block rounded-3xl bg-paper p-4 ring-1 ring-green/10 transition hover:ring-gold">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green font-display text-lg font-semibold text-paper">
            {circle.name[0]?.toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-semibold text-green">{circle.name}</p>
            <p className="truncate text-sm text-muted">{s ? goalText(s.goal, surah) : "Loading…"}</p>
          </div>
          <span className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-green sm:flex">
            Open <ArrowRight className="h-4 w-4" />
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-muted sm:hidden" />
        </div>
        {s && (
          <>
            <div className="mt-3 flex items-center gap-2">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-green-soft" aria-hidden="true">
                <div className="h-full rounded-full bg-gold" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
              </div>
              <span className="shrink-0 text-xs font-semibold text-green">
                {done} of {total} {step === "read" ? "have read it" : "have recited it"}
              </span>
            </div>
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Members">
              {s.members.slice(0, 12).map((m, i) => (
                <li
                  key={i}
                  className={`flex min-h-8 items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-sm ${
                    finished(m) ? "bg-gold-soft text-green" : "bg-green-soft/60 text-green"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      finished(m) ? "bg-gold text-night" : "bg-paper text-green"
                    }`}
                  >
                    {finished(m) ? <StarMark className="h-3.5 w-3.5" /> : m.name[0]?.toUpperCase()}
                  </span>
                  <span className="max-w-32 truncate font-medium">{m.name}</span>
                  <span className="text-xs text-muted">
                    {finished(m) ? "done" : size > 1 ? `${progress(m)}/${size}` : "not yet"}
                  </span>
                </li>
              ))}
              {s.members.length > 12 && <li className="self-center text-xs text-muted">+{s.members.length - 12} more</li>}
            </ul>
          </>
        )}
      </a>
    </li>
  );
}

function StartForm({ defaultYou, onDone }: { defaultYou: string; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [goal, setGoal] = useState<Goal>(() => {
    const [c, a] = loadPrefs().key.split(":").map(Number);
    return { kind: "memorise", chapter: c || 1, from: a || 1, to: a || 1 };
  });
  const [you, setYou] = useState(defaultYou);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await fetch("/api/circles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, you, goal }),
    }).catch(() => null);
    const d = r && (await r.json().catch(() => null));
    setBusy(false);
    if (!r?.ok || !d) return setError(d?.error ?? "Could not start the circle. Try again.");
    saveCircle({ code: d.code, name, member: d.member, you, token: d.token });
    setName("");
    onDone();
    router.push(`/c/${d.code}?new=1`);
  };

  return (
    <form onSubmit={create} className="min-w-0 rounded-3xl bg-paper p-5 ring-1 ring-green/10">
      <h2 className="font-display text-xl font-semibold text-green">Start a circle</h2>
      <p className="mt-1 text-sm text-muted">Name it, then choose what everyone will learn. You can change it later.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <button
            type="button"
            key={k}
            onClick={() =>
              setName(k === "Family" ? (you ? `${you}'s family` : "Our family") : k === "Friends" ? "Friends" : `Our ${k.toLowerCase()}`)
            }
            className="min-h-9 rounded-full px-3 text-sm text-green ring-1 ring-green/15 hover:ring-gold"
          >
            {k}
          </button>
        ))}
      </div>
      <label className="mt-3 block text-sm font-medium text-green">
        Circle name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          required
          placeholder="Our family"
          className="mt-1 block min-h-11 w-full rounded-xl bg-parchment px-3 text-ink ring-1 ring-green/15 focus:outline-none focus:ring-gold"
        />
      </label>
      <label className="mt-3 block text-sm font-medium text-green">
        Your name
        <input
          value={you}
          onChange={(e) => setYou(e.target.value)}
          maxLength={40}
          required
          placeholder="Your name"
          className="mt-1 block min-h-11 w-full rounded-xl bg-parchment px-3 text-ink ring-1 ring-green/15 focus:outline-none focus:ring-gold"
        />
      </label>
      <div className="mt-4 rounded-2xl bg-parchment/60 p-3 ring-1 ring-green/10">
        <p className="mb-2 text-sm font-semibold text-green">What will you learn together?</p>
        <GoalPicker value={goal} onChange={setGoal} />
      </div>
      {error && <p className="mt-2 text-sm text-wrong">{error}</p>}
      <button
        disabled={busy}
        className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-green font-semibold text-paper disabled:opacity-50"
      >
        <Plus className="h-4 w-4" /> {busy ? "Starting…" : "Start the circle"}
      </button>
    </form>
  );
}

function JoinForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const c = code.trim().toUpperCase();
        if (!c) return;
        setCode("");
        onDone();
        router.push(`/c/${c}`);
      }}
      className="min-w-0 rounded-3xl bg-paper p-5 ring-1 ring-green/10"
    >
      <h2 className="font-display text-xl font-semibold text-green">Join with a code</h2>
      <p className="mt-1 text-sm text-muted">Got a link? Just open it. Or type the 6-letter code you were given.</p>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        maxLength={6}
        placeholder="ABC123"
        aria-label="Circle code"
        className="mt-3 block min-h-12 w-full rounded-xl bg-parchment px-3 text-center font-mono text-2xl tracking-[0.3em] text-ink ring-1 ring-green/15 focus:outline-none focus:ring-gold"
      />
      <button className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gold font-semibold text-night">
        Join <ArrowRight className="h-4 w-4" />
      </button>
      <div className="mt-4 flex justify-center gap-4 text-xs text-muted" aria-hidden="true">
        <span className="flex items-center gap-1">
          <Headphones className="h-3.5 w-3.5 text-gold" /> Listen
        </span>
        <span className="flex items-center gap-1">
          <GraduationCap className="h-3.5 w-3.5 text-gold" /> Memorise
        </span>
        <span className="flex items-center gap-1">
          <Mic className="h-3.5 w-3.5 text-gold" /> Recite
        </span>
      </div>
    </form>
  );
}
