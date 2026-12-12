"use client";

import { useEffect, useState } from "react";
import { BookOpenText, GraduationCap } from "lucide-react";
import type { Chapter } from "@/lib/types";
import { goalSize, type Goal } from "@/lib/goal";
import { loadSurah } from "@/lib/surahAudio";

// Choose what the circle learns: memorise or read, which surah, and which
// part of it (the whole surah, one page, one ayah, or ayat from–to).
export default function GoalPicker({ value, onChange }: { value: Goal; onChange: (g: Goal) => void }) {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [pages, setPages] = useState<{ page: number; from: number; to: number }[]>([]);
  useEffect(() => {
    fetch("/api/chapters").then((r) => r.json()).then((d) => Array.isArray(d) && setChapters(d));
  }, []);

  const chapter = chapters.find((c) => c.id === value.chapter);
  const total = chapter?.verses ?? 286;
  const ch = value.chapter;

  // Which ayat sit on which page of this surah.
  useEffect(() => {
    let off = false;
    loadSurah(ch, 7, "en")
      .then((d) => {
        if (off) return;
        const by = new Map<number, { page: number; from: number; to: number }>();
        for (const v of d.verses) {
          const p = by.get(v.page);
          if (p) p.to = v.number;
          else by.set(v.page, { page: v.page, from: v.number, to: v.number });
        }
        setPages([...by.values()]);
      })
      .catch(() => !off && setPages([]));
    return () => {
      off = true;
    };
  }, [ch]);

  const set = (patch: Partial<Goal>) => {
    const g = { ...value, ...patch };
    const max = chapters.find((c) => c.id === g.chapter)?.verses ?? 286;
    g.from = Math.min(Math.max(1, g.from), max);
    g.to = Math.min(Math.max(g.from, g.to), max);
    onChange(g);
  };
  const whole = value.from === 1 && value.to === total;
  const one = value.from === value.to;
  const chip = (on: boolean) =>
    `min-h-9 shrink-0 rounded-full px-3 text-sm ring-1 ${on ? "bg-green text-paper ring-green" : "text-green ring-green/15 hover:ring-gold"}`;

  return (
    <div className="min-w-0 space-y-3">
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Goal">
        {(
          [
            { k: "memorise", label: "Memorise", icon: GraduationCap },
            { k: "read", label: "Read", icon: BookOpenText },
          ] as const
        ).map((o) => (
          <button
            type="button"
            key={o.k}
            role="radio"
            aria-checked={value.kind === o.k}
            onClick={() => set({ kind: o.k })}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-2xl text-sm font-semibold ring-1 ${
              value.kind === o.k ? "bg-gold text-night ring-gold" : "text-green ring-green/15 hover:ring-gold"
            }`}
          >
            <o.icon className="h-4 w-4" /> {o.label}
          </button>
        ))}
      </div>

      <label className="block text-sm font-medium text-green">
        Surah
        <select
          value={value.chapter}
          onChange={(e) => {
            const c = Number(e.target.value);
            set({ chapter: c, from: 1, to: value.kind === "read" ? (chapters.find((x) => x.id === c)?.verses ?? 1) : 1 });
          }}
          className="mt-1 block min-h-11 w-full rounded-xl bg-parchment px-3 text-ink ring-1 ring-green/15 focus:outline-none focus:ring-gold"
        >
          {chapters.length === 0 && <option value={value.chapter}>Surah {value.chapter}</option>}
          {chapters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id}. {c.name} · {c.verses} ayat
            </option>
          ))}
        </select>
      </label>

      <div>
        <p className="text-sm font-medium text-green">Which part</p>
        <div className="mt-1 flex gap-2 overflow-x-auto pb-1">
          <button type="button" className={chip(whole)} onClick={() => set({ from: 1, to: total })}>
            Whole surah
          </button>
          <button type="button" className={chip(one && !whole)} onClick={() => set({ to: value.from })}>
            One ayah
          </button>
          {pages.length > 1 &&
            pages.map((p) => (
              <button
                type="button"
                key={p.page}
                className={chip(value.from === p.from && value.to === p.to && !whole)}
                onClick={() => set({ from: p.from, to: p.to })}
              >
                Page {p.page}
              </button>
            ))}
        </div>
        <div className="mt-2 flex items-center gap-2 text-sm text-muted">
          Ayah
          <input
            type="number"
            min={1}
            max={total}
            value={value.from}
            onChange={(e) => set({ from: Number(e.target.value) || 1, to: Math.max(Number(e.target.value) || 1, value.to) })}
            aria-label="From ayah"
            className="min-h-10 w-20 rounded-xl bg-parchment px-2 text-center text-ink ring-1 ring-green/15 focus:outline-none focus:ring-gold"
          />
          to
          <input
            type="number"
            min={value.from}
            max={total}
            value={value.to}
            onChange={(e) => set({ to: Number(e.target.value) || value.from })}
            aria-label="To ayah"
            className="min-h-10 w-20 rounded-xl bg-parchment px-2 text-center text-ink ring-1 ring-green/15 focus:outline-none focus:ring-gold"
          />
          <span>
            {goalSize(value)} {goalSize(value) === 1 ? "ayah" : "ayat"}
          </span>
        </div>
      </div>
    </div>
  );
}
