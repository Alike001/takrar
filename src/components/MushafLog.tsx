"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, CalendarDays, Check, Minus, Plus, RotateCcw, Settings2, Undo2, X } from "lucide-react";
import type { Chapter } from "@/lib/types";
import {
  MADINAH_PAGES,
  dailyPace,
  juzOfPage,
  juzRange,
  loadMushaf,
  pagesRead,
  saveMushaf,
  type MushafLog as Log,
} from "@/lib/mushaf";
import { loadProgress, saveProgress, today } from "@/lib/store";
import { StarMark } from "./Logo";
import Nights from "./Nights";

const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const addDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function MushafLog() {
  const [log, setLog] = useState<Log>(loadMushaf);
  const [progress, setProgress] = useState(loadProgress);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [settings, setSettings] = useState(false);
  const [toast, setToast] = useState<{ text: string; id: string } | null>(null);

  useEffect(() => saveMushaf(log), [log]);
  useEffect(() => saveProgress(progress), [progress]);
  useEffect(() => {
    fetch("/api/chapters").then((r) => r.json()).then((d) => Array.isArray(d) && setChapters(d));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const read = useMemo(() => pagesRead(log), [log]);
  const last = log.sessions.filter((x) => !x.juz).at(-1);
  const startPage = last ? Math.min(last.to + 1, log.total) : 1;
  const [to, setTo] = useState(() => Math.min(startPage + 4, log.total));
  const from = startPage;
  const end = Math.max(from, Math.min(to, log.total));
  const count = end - from + 1;
  const madinah = log.total === MADINAH_PAGES;
  const surahAt = (page: number) => chapters.filter((c) => page >= c.pages[0] && page <= c.pages[1]).map((c) => c.name);
  const pace = dailyPace(log, today());
  const pct = Math.round((read.size / log.total) * 100);
  const complete = read.size >= log.total;

  const save = (a = from, b = end, juz = false) => {
    const id = crypto.randomUUID();
    setLog((l) => ({ ...l, sessions: [...l.sessions, { id, date: today(), from: a, to: b, juz }] }));
    setProgress((p) => (p.days.includes(today()) ? p : { ...p, days: [...p.days, today()].slice(-400) }));
    if (!juz) setTo(Math.min(b + 5, log.total));
    navigator.vibrate?.(30);
    setToast({ text: juz ? `Juz marked as read.` : `Saved pages ${a}–${b}.`, id });
  };

  const undo = (id: string) => {
    setLog((l) => ({ ...l, sessions: l.sessions.filter((s) => s.id !== id) }));
    setToast(null);
  };

  const markJuz = (j: number) => {
    const [a, b] = juzRange(j, log.total);
    const missing = Array.from({ length: b - a + 1 }, (_, i) => a + i).some((p) => !read.has(p));
    if (missing) save(a, b, true);
  };

  const surahs = madinah ? surahAt(from) : [];
  const surahsEnd = madinah ? surahAt(end) : [];
  const where = madinah
    ? `${[...new Set([...surahs, ...surahsEnd])].slice(0, 3).join(", ")} · Juz ${juzOfPage(from, log.total)}${juzOfPage(end, log.total) !== juzOfPage(from, log.total) ? `–${juzOfPage(end, log.total)}` : ""}`
    : `Juz ${juzOfPage(from, log.total)}`;

  return (
    <div className="space-y-4 pb-10">
      <Nights days={progress.days} stars={progress.stars} />

      {/* The whole khatam at a glance */}
      <section className="pattern-night rounded-[28px] p-5 text-paper shadow-xl sm:p-6" aria-labelledby="khatam-title">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="khatam-title" className="text-sm font-semibold uppercase tracking-wider text-gold">
              {log.khatams > 0 ? `Khatam ${log.khatams + 1}` : "Your khatam"}
            </h2>
            <p className="mt-1 font-display text-4xl font-semibold tabular-nums">
              {read.size}
              <span className="text-xl font-normal text-paper/60"> / {log.total} pages</span>
            </p>
          </div>
          <p className="rounded-full bg-gold/15 px-3 py-1 text-lg font-semibold tabular-nums text-gold">{pct}%</p>
        </div>

        <ol className="mt-5 grid grid-cols-10 gap-1.5" aria-label="Progress by juz. Tap a juz to mark it as read.">
          {Array.from({ length: 30 }, (_, i) => {
            const j = i + 1;
            const [a, b] = juzRange(j, log.total);
            let n = 0;
            for (let p = a; p <= b; p++) if (read.has(p)) n++;
            const fill = Math.round((n / (b - a + 1)) * 100);
            return (
              <li key={j}>
                <button
                  onClick={() => markJuz(j)}
                  aria-label={`Juz ${j}: ${fill}% read${fill < 100 ? ". Tap to mark it all as read" : ""}`}
                  className="relative flex aspect-[3/4] w-full items-end overflow-hidden rounded-lg bg-paper/10 transition-transform active:scale-95"
                >
                  <span className="absolute inset-x-0 bottom-0 bg-gold transition-[height] duration-500" style={{ height: `${fill}%` }} />
                  <span className={`relative w-full pb-0.5 text-center text-[11px] font-semibold tabular-nums ${fill > 40 ? "text-night" : "text-paper/70"}`}>
                    {j}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-2 text-xs text-paper/60">Each bar is one juz. Finished a whole juz? Tap it.</p>

        {/* A plan that bends: missed days are spread over the days left */}
        <div className="mt-5 border-t border-paper/10 pt-4">
          {complete ? (
            <div className="text-center">
              <StarMark className="pop mx-auto h-12 w-12 text-gold" />
              <p className="mt-2 font-display text-2xl font-semibold">Khatam complete. MashaAllah!</p>
              <p className="mt-1 text-sm text-paper/70">May Allah accept it from you. Make dua: it is a time of acceptance.</p>
              <button
                onClick={() => setLog((l) => ({ ...l, sessions: [], target: null, khatams: l.khatams + 1 }))}
                className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-gold px-6 font-semibold text-night"
              >
                <RotateCcw className="h-4 w-4" /> Start the next khatam
              </button>
            </div>
          ) : pace ? (
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-semibold">
                  Today: {Math.min(pace.readToday, pace.perDay)} of {pace.perDay} pages
                </p>
                <button onClick={() => setLog((l) => ({ ...l, target: null }))} className="min-h-11 text-sm text-paper/70 underline-offset-4 hover:underline">
                  Change date
                </button>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper/10">
                <div className="h-full rounded-full bg-gold transition-[width] duration-500" style={{ width: `${Math.min(100, (pace.readToday / pace.perDay) * 100)}%` }} />
              </div>
              <p className="mt-2 text-sm text-paper/70">
                {pace.readToday >= pace.perDay
                  ? "Today's portion is done. Anything more is a gift."
                  : `${pace.left} pages left, ${pace.daysLeft} ${pace.daysLeft === 1 ? "day" : "days"} to ${fmt(log.target!)}. Missed a day? The rest is spread out for you.`}
              </p>
            </div>
          ) : (
            <div>
              <p className="flex items-center gap-2 font-semibold">
                <CalendarDays className="h-4 w-4 text-gold" /> When do you want to finish?
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  ["In 30 days", 29],
                  ["In 60 days", 59],
                  ["In a year", 364],
                ].map(([label, n]) => (
                  <button
                    key={label}
                    onClick={() => setLog((l) => ({ ...l, target: addDays(n as number) }))}
                    className="min-h-11 rounded-full bg-paper/10 px-4 text-sm hover:bg-paper/20"
                  >
                    {label}
                  </button>
                ))}
                <label className="flex min-h-11 items-center gap-2 rounded-full bg-paper/10 px-4 text-sm">
                  <span className="sr-only">Pick a date</span>
                  <input
                    type="date"
                    min={addDays(1)}
                    onChange={(e) => e.target.value && setLog((l) => ({ ...l, target: e.target.value }))}
                    className="bg-transparent text-paper [color-scheme:dark]"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Log a reading in two taps */}
      {!complete && (
        <section className="frame-illuminated rounded-[28px] bg-paper p-5 sm:p-7" aria-labelledby="log-title">
          <h2 id="log-title" className="flex items-center gap-2 font-display text-2xl font-semibold text-green">
            <BookOpen className="h-6 w-6 text-gold" /> What did you read?
          </h2>
          <p className="mt-1 text-sm text-muted">
            {last ? `You stopped at page ${last.to}. Where did you stop this time?` : "From page 1. Where did you stop?"}
          </p>

          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              onClick={() => setTo((t) => Math.max(from, Math.min(t, log.total) - 1))}
              aria-label="One page less"
              disabled={end <= from}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-green-soft text-green disabled:opacity-30"
            >
              <Minus className="h-6 w-6" />
            </button>
            <label className="text-center">
              <span className="block text-xs uppercase tracking-wider text-muted">Stopped at page</span>
              <input
                type="number"
                inputMode="numeric"
                min={from}
                max={log.total}
                value={end}
                onChange={(e) => setTo(Number(e.target.value) || from)}
                className="w-32 rounded-2xl bg-transparent text-center font-display text-6xl font-semibold tabular-nums text-green outline-none focus:bg-green-soft/50"
              />
            </label>
            <button
              onClick={() => setTo((t) => Math.min(log.total, Math.max(t, from) + 1))}
              aria-label="One page more"
              disabled={end >= log.total}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-green-soft text-green disabled:opacity-30"
            >
              <Plus className="h-6 w-6" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {[1, 2, 5, 10, 20].map((n) => (
              <button
                key={n}
                onClick={() => setTo(Math.min(log.total, from + n - 1))}
                aria-pressed={count === n}
                className={`min-h-11 rounded-full px-4 text-sm font-medium ring-1 transition-colors ${
                  count === n ? "bg-green text-paper ring-green" : "text-green ring-green/20 hover:ring-gold"
                }`}
              >
                {n === 20 ? "≈ 1 juz" : `${n} ${n === 1 ? "page" : "pages"}`}
              </button>
            ))}
          </div>

          <p className="mt-4 text-center text-sm text-muted">
            Pages {from}–{end} · {where}
          </p>

          <button
            onClick={() => save()}
            className="mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-gold text-lg font-semibold text-night transition-colors hover:bg-gold-soft"
          >
            <Check className="h-5 w-5" /> Save {count} {count === 1 ? "page" : "pages"}
          </button>
        </section>
      )}

      {/* Recent readings */}
      {log.sessions.length > 0 && (
        <section aria-labelledby="recent-title">
          <h2 id="recent-title" className="mb-2 px-1 text-sm font-semibold uppercase tracking-wider text-gold">
            Recent
          </h2>
          <ul className="divide-y divide-green/10 rounded-3xl bg-paper ring-1 ring-green/10">
            {log.sessions
              .slice(-6)
              .reverse()
              .map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-1 pl-5 pr-2">
                  <span>
                    <span className="font-medium text-green">
                      Pages {s.from}–{s.to}
                    </span>
                    <span className="text-sm text-muted">
                      {" "}
                      · {s.to - s.from + 1} {s.to === s.from ? "page" : "pages"} · {s.date === today() ? "today" : fmt(s.date)}
                    </span>
                  </span>
                  <button
                    onClick={() => undo(s.id)}
                    aria-label={`Remove pages ${s.from} to ${s.to}`}
                    className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-green-soft hover:text-green"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      {/* Which mushaf */}
      <section className="rounded-3xl bg-paper/70 px-5 py-3 ring-1 ring-green/10">
        <button
          onClick={() => setSettings((s) => !s)}
          aria-expanded={settings}
          className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm text-green"
        >
          <span>
            My mushaf has <strong className="tabular-nums">{log.total}</strong> pages
            {madinah ? " (Madinah print)" : ""}
          </span>
          <Settings2 className="h-4 w-4" />
        </button>
        {settings && (
          <div className="pb-2 pt-1">
            <p className="text-sm text-muted">
              Mushafs are printed differently. Choose yours, or type the number on its last page.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {[
                [604, "Madinah · 604"],
                [610, "15-line South Asian · 610"],
                [848, "13-line South Asian · 848"],
              ].map(([n, label]) => (
                <button
                  key={n}
                  onClick={() => setLog((l) => ({ ...l, total: n as number }))}
                  aria-pressed={log.total === n}
                  className={`min-h-11 rounded-full px-4 text-sm ring-1 ${log.total === n ? "bg-green text-paper ring-green" : "text-green ring-green/20"}`}
                >
                  {label}
                </button>
              ))}
              <label className="flex min-h-11 items-center gap-2 rounded-full px-4 text-sm ring-1 ring-green/20">
                Other
                <input
                  type="number"
                  inputMode="numeric"
                  min={100}
                  max={2000}
                  placeholder="pages"
                  onBlur={(e) => {
                    const n = Number(e.target.value);
                    if (n >= 100 && n <= 2000) setLog((l) => ({ ...l, total: n }));
                  }}
                  className="w-20 bg-transparent outline-none"
                />
              </label>
            </div>
          </div>
        )}
      </section>

      {toast && (
        <div
          role="status"
          className="sheet fixed inset-x-3 bottom-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-night px-5 py-3 text-paper shadow-2xl"
        >
          <span className="flex items-center gap-2">
            <Check className="h-4 w-4 text-gold" /> {toast.text}
          </span>
          <button onClick={() => undo(toast.id)} className="flex min-h-11 items-center gap-1 font-semibold text-gold">
            <Undo2 className="h-4 w-4" /> Undo
          </button>
        </div>
      )}
    </div>
  );
}
