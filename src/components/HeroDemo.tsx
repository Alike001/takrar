"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Play, Repeat, Square } from "lucide-react";
import type { VersePayload } from "@/lib/types";
import { useLoopPlayer } from "@/lib/useLoopPlayer";

const KEY = "2:255";
const RECITER = 7;
const DEMO_REPEATS = 3;
const TAIL_MS = 150;

// A live taste of the loop on the landing page: Ayat al-Kursi, with its
// opening phrase already selected. Visitors can tap other words to change it.
export default function HeroDemo() {
  const [verse, setVerse] = useState<VersePayload | null>(null);
  const [failed, setFailed] = useState(false);
  const [range, setRange] = useState<{ a: number; b: number; open: boolean }>({
    a: 1,
    b: 5,
    open: false,
  });
  const player = useLoopPlayer(verse?.audioUrl ?? null);

  useEffect(() => {
    fetch(`/api/verse?key=${KEY}&reciter=${RECITER}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setVerse)
      .catch(() => setFailed(true));
  }, []);

  const lo = Math.min(range.a, range.b);
  const hi = Math.max(range.a, range.b);

  const window_ = useMemo(() => {
    if (!verse) return null;
    const first = verse.segments.find((s) => s[0] === lo);
    const last = verse.segments.find((s) => s[0] === hi);
    if (!first || !last) return null;
    return { startMs: first[1], endMs: Math.min(last[2] + TAIL_MS, verse.to) };
  }, [verse, lo, hi]);

  const liveWord = useMemo(() => {
    if (player.positionMs === null || !verse) return null;
    const t = player.positionMs;
    return verse.segments.find((s) => t >= s[1] && t < s[2])?.[0] ?? null;
  }, [player.positionMs, verse]);

  const tap = (position: number) => {
    player.stop();
    setRange((r) => (r.open ? { ...r, b: position, open: false } : { a: position, b: position, open: true }));
  };

  const toggle = () => {
    if (player.playing) return player.stop();
    if (window_) player.play({ ...window_, repeats: DEMO_REPEATS, gapMs: 600, rate: 1 });
  };

  // Show the start of the ayah only: enough to see the idea at a glance.
  const shown = verse?.words.slice(0, 12) ?? [];

  return (
    <div className="frame-illuminated rise rounded-[28px] bg-paper p-5 text-ink shadow-2xl shadow-black/30 sm:p-7">
      <div className="mb-4 flex items-center justify-between text-xs uppercase tracking-wider text-muted">
        <span>Ayat al-Kursi · 2:255</span>
        <span className="flex items-center gap-1">
          <Repeat className="h-3.5 w-3.5" /> Live demo
        </span>
      </div>

      <div className="quran flex min-h-40 flex-wrap content-center justify-center gap-x-1.5 gap-y-3" aria-live="off">
        {failed && (
          <p dir="ltr" className="font-sans text-sm text-muted">
            The demo could not load. Open the studio to try it.
          </p>
        )}
        {!verse && !failed &&
          Array.from({ length: 8 }, (_, i) => (
            <span key={i} className="h-10 w-16 animate-pulse rounded-xl bg-green-soft" />
          ))}
        {shown.map((w) => {
          const selected = w.position >= lo && w.position <= hi;
          const live = liveWord === w.position;
          return (
            <button
              key={w.position}
              onClick={() => tap(w.position)}
              aria-pressed={selected}
              aria-label={`Word ${w.position}: ${w.meaning}`}
              className={[
                "min-h-11 rounded-xl px-2 py-1 text-3xl transition-colors duration-200",
                live ? "word-live bg-gold text-paper" : selected ? "bg-gold-soft" : "hover:bg-green-soft",
              ].join(" ")}
            >
              {w.text}
            </button>
          );
        })}
        {verse && <span className="self-center px-1 text-2xl text-muted">…</span>}
      </div>

      <p className="mt-3 text-center text-sm text-muted">
        {range.open
          ? "Now tap the last word."
          : `Selected: words ${lo}${hi > lo ? `–${hi}` : ""}. Tap any word to choose another part.`}
      </p>

      <div className="mt-5 flex items-center gap-3">
        <button
          onClick={toggle}
          disabled={!window_ || range.open}
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-green px-5 font-semibold text-paper transition-colors hover:bg-green/90 disabled:opacity-50"
        >
          {player.playing ? (
            <>
              <Square className="h-4 w-4" /> Stop
            </>
          ) : (
            <>
              <Play className="h-4 w-4" /> Hear it loop
            </>
          )}
        </button>
        <div
          className="flex h-12 w-16 items-center justify-center rounded-full border border-green/15 text-sm tabular-nums text-green"
          aria-live="polite"
        >
          {player.playing ? `${player.round}/${DEMO_REPEATS}` : `×${DEMO_REPEATS}`}
        </div>
      </div>

      <Link
        href={`/loop?v=${KEY}&w=${lo}-${hi}&r=${RECITER}`}
        className="mt-4 flex items-center justify-center gap-1 text-sm font-medium text-green hover:underline"
      >
        Open this in the full studio <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
