"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Moon, Search, Sparkles, X } from "lucide-react";
import type { Chapter } from "@/lib/types";
import { KIDS_PICKS, RAMADAN_PICKS, matches, type Pick } from "@/lib/picks";

type Result = { key: string; label: string; note: string };

// One search box for everything: "kursi", "yasin", "36", "2:255" or "2 255".
export default function AyahPicker({
  chapters,
  kids,
  onPick,
  onClose,
}: {
  chapters: Chapter[];
  kids: boolean;
  onPick: (key: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const results = useMemo<Result[]>(() => {
    const q = query.trim();
    if (!q) return [];
    const out: Result[] = [];
    const ref = q.match(/^(\d{1,3})\s*[:\s.]\s*(\d{1,3})$/);
    if (ref) {
      const c = chapters.find((x) => x.id === Number(ref[1]));
      const n = Number(ref[2]);
      if (c && n >= 1 && n <= c.verses) out.push({ key: `${c.id}:${n}`, label: `${c.name}, ayah ${n}`, note: `${c.id}:${n}` });
    }
    if (/^\d{1,3}$/.test(q)) {
      const c = chapters.find((x) => x.id === Number(q));
      if (c) out.push({ key: `${c.id}:1`, label: c.name, note: `Surah ${c.id} · ${c.meaning}` });
    }
    for (const p of [...RAMADAN_PICKS, ...KIDS_PICKS]) {
      if (matches(`${p.label} ${p.tags ?? ""}`, q) && !out.some((r) => r.key === p.key)) out.push(p);
    }
    for (const c of chapters) {
      if (matches(`${c.name} ${c.meaning}`, q) && !out.some((r) => r.key === `${c.id}:1`)) {
        out.push({ key: `${c.id}:1`, label: c.name, note: `Surah ${c.id} · ${c.meaning} · ${c.verses} ayat` });
      }
    }
    return out.slice(0, 12);
  }, [query, chapters]);

  const groups: { title: string; icon: typeof Moon; picks: Pick[] }[] = kids
    ? [
        { title: "Short surahs to start with", icon: Sparkles, picks: KIDS_PICKS },
        { title: "Ramadan favourites", icon: Moon, picks: RAMADAN_PICKS },
      ]
    : [
        { title: "Ramadan favourites", icon: Moon, picks: RAMADAN_PICKS },
        { title: "Short surahs, great for children", icon: Sparkles, picks: KIDS_PICKS },
      ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Choose an ayah">
      <button aria-label="Close" className="absolute inset-0 bg-night/60 backdrop-blur-sm" onClick={onClose} />
      <div className="sheet relative flex max-h-[88dvh] w-full max-w-xl flex-col rounded-t-[28px] bg-parchment shadow-2xl sm:rounded-[28px]">
        <div className="flex items-center gap-2 border-b border-green/10 p-4">
          <label className="flex min-h-12 flex-1 items-center gap-2 rounded-2xl bg-paper px-4 ring-1 ring-green/15 focus-within:ring-2 focus-within:ring-gold">
            <Search className="h-5 w-5 text-muted" />
            <span className="sr-only">Search for a surah or ayah</span>
            <input
              ref={input}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && results[0] && onPick(results[0].key)}
              placeholder="Yasin, Kursi, 67, or 2:255"
              className="w-full bg-transparent text-base outline-none placeholder:text-muted/70"
              inputMode="search"
              autoComplete="off"
            />
          </label>
          <button onClick={onClose} aria-label="Close" className="flex h-12 w-12 items-center justify-center rounded-full text-green hover:bg-green-soft">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-4">
          {query.trim() ? (
            results.length ? (
              <ul className="space-y-1">
                {results.map((r) => (
                  <li key={r.key + r.label}>
                    <button
                      onClick={() => onPick(r.key)}
                      className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl px-4 text-left hover:bg-paper"
                    >
                      <span className="font-semibold text-green">{r.label}</span>
                      <span className="text-sm text-muted">{r.note}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-8 text-center text-muted">
                Nothing found. Try a surah name, a number like 36, or 2:255.
              </p>
            )
          ) : (
            <div className="space-y-6">
              {groups.map((g) => (
                <section key={g.title}>
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-gold">
                    <g.icon className="h-4 w-4" /> {g.title}
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {g.picks.map((p) => (
                      <button
                        key={p.key}
                        onClick={() => onPick(p.key)}
                        className="min-h-16 rounded-2xl bg-paper px-4 py-3 text-left ring-1 ring-green/10 transition-colors hover:ring-gold"
                      >
                        <span className="block font-semibold text-green">{p.label}</span>
                        <span className="block text-sm text-muted">{p.note}</span>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
              <section>
                <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-gold">All 114 surahs</h3>
                <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {chapters.map((c) => (
                    <li key={c.id}>
                      <button
                        onClick={() => onPick(`${c.id}:1`)}
                        className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-paper"
                      >
                        <span className="w-8 text-sm tabular-nums text-muted">{c.id}</span>
                        <span className="flex-1 text-green">{c.name}</span>
                        <span className="quran text-xl text-ink/80">{c.arabic}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
