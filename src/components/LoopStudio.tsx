"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Chapter, Reciter, VersePayload } from "@/lib/types";
import { useLoopPlayer } from "@/lib/useLoopPlayer";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Languages,
  Play,
  Share2,
  SlidersHorizontal,
  Square,
  X,
} from "lucide-react";

const REPEAT_OPTIONS = [3, 5, 10, Infinity];
const GAP_OPTIONS = [0, 1000, 2000];
const RATE_OPTIONS = [0.75, 1];
// Word timings end exactly where the next word starts; a little extra keeps
// the last letter from being clipped.
const TAIL_MS = 150;

type Selection = { a: number; b: number; open: boolean } | null;

export type LoopStart = {
  key: string;
  reciter: number;
  words: number[] | null;
};

export default function LoopStudio({ start }: { start: LoopStart }) {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const [verseKey, setVerseKey] = useState(start.key);
  const [reciter, setReciter] = useState(start.reciter);
  const [verse, setVerse] = useState<VersePayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [repeats, setRepeats] = useState(5);
  const [gapMs, setGapMs] = useState(1000);
  const [rate, setRate] = useState(1);
  const [showMeaning, setShowMeaning] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [copied, setCopied] = useState(false);
  // Words from a shared link, applied once when that ayah first loads.
  const sharedWords = useRef(start.words);

  const player = useLoopPlayer(verse?.audioUrl ?? null);

  useEffect(() => {
    fetch("/api/chapters").then((r) => r.json()).then((d) => Array.isArray(d) && setChapters(d));
    fetch("/api/reciters").then((r) => r.json()).then((d) => Array.isArray(d) && setReciters(d));
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/verse?key=${verseKey}&reciter=${reciter}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Could not load this ayah.");
        return d as VersePayload;
      })
      .then((d) => {
        if (cancelled) return;
        setLoadError(null);
        setVerse(d);
        const words = sharedWords.current;
        sharedWords.current = null;
        const [a, b = a] = words ?? [];
        const max = d.words.length;
        if (words && a >= 1 && b >= 1 && a <= max && b <= max) {
          setSelection({ a, b, open: false });
        } else {
          setSelection(null);
        }
      })
      .catch((e: Error) => !cancelled && setLoadError(e.message));
    return () => {
      cancelled = true;
    };
  }, [verseKey, reciter]);

  const [chapterNo, ayahNo] = verseKey.split(":").map(Number);
  const chapter = chapters.find((c) => c.id === chapterNo);
  const hasTimings = (verse?.segments.length ?? 0) > 0;
  const fellBack = !!verse && verse.reciterUsed !== reciter;

  const range = useMemo(() => {
    if (!verse) return null;
    if (!selection || !hasTimings) {
      return { startMs: verse.from, endMs: verse.to, label: "the whole ayah" };
    }
    const lo = Math.min(selection.a, selection.b);
    const hi = Math.max(selection.a, selection.b);
    const first = verse.segments.find((s) => s[0] === lo);
    const last = verse.segments.find((s) => s[0] === hi);
    if (!first || !last) return { startMs: verse.from, endMs: verse.to, label: "the whole ayah" };
    const count = hi - lo + 1;
    return {
      startMs: first[1],
      endMs: Math.min(last[2] + TAIL_MS, verse.to || last[2] + TAIL_MS),
      label: count === 1 ? `word ${lo}` : `words ${lo}–${hi}`,
    };
  }, [verse, selection, hasTimings]);

  const liveWord = useMemo(() => {
    if (player.positionMs === null || !verse) return null;
    const seg = verse.segments.find((s) => player.positionMs! >= s[1] && player.positionMs! < s[2]);
    return seg ? seg[0] : null;
  }, [player.positionMs, verse]);

  const goTo = useCallback(
    (key: string) => {
      player.stop();
      setVerseKey(key);
    },
    [player],
  );

  const tapWord = (position: number) => {
    if (!hasTimings) return;
    player.stop();
    setSelection((s) => {
      if (s && s.open) return { a: s.a, b: position, open: false };
      return { a: position, b: position, open: true };
    });
  };

  const isSelected = (position: number) => {
    if (!selection) return false;
    const lo = Math.min(selection.a, selection.b);
    const hi = Math.max(selection.a, selection.b);
    return position >= lo && position <= hi;
  };

  const startLoop = () => {
    if (!range) return;
    player.play({ startMs: range.startMs, endMs: range.endMs, repeats, gapMs, rate });
  };

  const share = async () => {
    const url = new URL("/loop", window.location.origin);
    url.searchParams.set("v", verseKey);
    url.searchParams.set("r", String(reciter));
    if (selection) {
      const lo = Math.min(selection.a, selection.b);
      const hi = Math.max(selection.a, selection.b);
      url.searchParams.set("w", lo === hi ? `${lo}` : `${lo}-${hi}`);
    }
    const text = `Loop this part of ${chapter?.name ?? "the Quran"} ${verseKey} with me on Takrar`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Takrar", text, url: url.toString() });
        return;
      } catch {
        // fall back to copying
      }
    }
    await navigator.clipboard.writeText(url.toString());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Choose what to practise */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <label className="col-span-2 flex flex-col gap-1 text-sm sm:col-span-1">
          <span className="text-muted">Surah</span>
          <select
            className="min-h-11 rounded-xl border border-green/15 bg-paper px-3"
            value={chapterNo}
            onChange={(e) => goTo(`${e.target.value}:1`)}
          >
            {chapters.length === 0 && <option value={chapterNo}>Surah {chapterNo}</option>}
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id}. {c.name} ({c.meaning})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Ayah</span>
          <div className="flex items-center gap-1">
            <button
              aria-label="Previous ayah"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-green hover:bg-green-soft disabled:opacity-30"
              disabled={ayahNo <= 1}
              onClick={() => goTo(`${chapterNo}:${ayahNo - 1}`)}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <select
              className="min-h-11 w-20 rounded-xl border border-green/15 bg-paper px-3"
              value={ayahNo}
              onChange={(e) => goTo(`${chapterNo}:${e.target.value}`)}
            >
              {Array.from({ length: chapter?.verses ?? ayahNo }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
            <button
              aria-label="Next ayah"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-green hover:bg-green-soft disabled:opacity-30"
              disabled={!!chapter && ayahNo >= chapter.verses}
              onClick={() => goTo(`${chapterNo}:${ayahNo + 1}`)}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Reciter</span>
          <select
            className="min-h-11 rounded-xl border border-green/15 bg-paper px-3"
            value={reciter}
            onChange={(e) => {
              player.stop();
              setReciter(Number(e.target.value));
            }}
          >
            {reciters.length === 0 && <option value={reciter}>Reciter</option>}
            {reciters.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
                {r.style && r.style !== "Murattal" ? ` (${r.style})` : ""}
              </option>
            ))}
          </select>
        </label>
      </section>

      {/* The ayah */}
      <section className="frame-illuminated rounded-[28px] bg-paper p-5 shadow-sm sm:p-8">
        <div className="mb-4 flex items-center justify-between text-sm text-muted">
          <span>
            {chapter?.name ?? "Surah"} · {verseKey}
          </span>
          {verse && (
            <span>
              Page {verse.page} · Juz {verse.juz}
            </span>
          )}
        </div>

        {loadError && <p className="py-10 text-center text-red-700">{loadError}</p>}
        {!verse && !loadError && <p className="py-10 text-center text-muted">Loading the ayah…</p>}

        {verse && (
          <>
            <div className="quran flex flex-wrap justify-center gap-x-2 gap-y-4 leading-loose">
              {verse.words.map((w) => {
                const selected = isSelected(w.position);
                const live = liveWord === w.position;
                return (
                  <button
                    key={w.position}
                    onClick={() => tapWord(w.position)}
                    aria-pressed={selected}
                    aria-label={`Word ${w.position}: ${w.meaning}`}
                    className={[
                      "flex min-h-11 flex-col items-center rounded-2xl px-2 py-1 transition-colors duration-200",
                      selected ? "bg-gold-soft" : "hover:bg-green-soft/60",
                      live ? "word-live bg-gold text-paper" : "",
                    ].join(" ")}
                  >
                    <span className="block text-3xl leading-[2.1] sm:text-4xl">{w.text}</span>
                    {showMeaning && (
                      <span
                        dir="ltr"
                        className={`max-w-28 pb-1 font-sans text-xs leading-tight ${live ? "text-paper" : "text-muted"}`}
                      >
                        {w.meaning}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="mt-6 text-center text-sm text-muted">{verse.translation}</p>
          </>
        )}
      </section>

      {fellBack && (
        <p className="text-center text-sm text-gold">
          This reciter isn&apos;t available for this surah yet, so you&apos;re hearing Mishari al-Afasy.
        </p>
      )}

      {/* What is selected */}
      <p className="text-center text-sm text-muted">
        {!hasTimings && verse
          ? "This reciter has no word timings for this ayah, so the whole ayah will loop."
          : selection?.open
            ? "Now tap the last word of the part you want."
            : selection
              ? `Looping ${range?.label}. Tap a word to start a new selection.`
              : "Tap the first word of the hard part, then the last word."}
        {selection && (
          <button
            className="ml-2 inline-flex min-h-11 items-center gap-1 text-green underline"
            onClick={() => setSelection(null)}
          >
            <X className="h-4 w-4" /> Clear
          </button>
        )}
      </p>

      {/* Loop controls: a compact dock that stays in reach of the thumb */}
      <section className="pattern-night sticky bottom-3 z-20 rounded-[28px] p-3 text-paper shadow-2xl shadow-black/25 sm:p-4">
        {showSettings && (
          <div id="loop-settings" className="mb-3 grid gap-4 border-b border-paper/10 px-1 pb-4 sm:grid-cols-3">
            <Chips
              label="Repeat"
              options={REPEAT_OPTIONS}
              value={repeats}
              format={(n) => (n === Infinity ? "∞" : `${n}×`)}
              onChange={setRepeats}
            />
            <Chips
              label="Pause"
              options={GAP_OPTIONS}
              value={gapMs}
              format={(n) => (n === 0 ? "None" : `${n / 1000}s`)}
              onChange={setGapMs}
            />
            <Chips
              label="Speed"
              options={RATE_OPTIONS}
              value={rate}
              format={(n) => (n === 1 ? "Normal" : "Slow")}
              onChange={setRate}
            />
            <button
              onClick={() => setShowMeaning((s) => !s)}
              aria-pressed={showMeaning}
              className="flex min-h-11 items-center gap-2 justify-self-start rounded-full border border-paper/30 px-4 text-sm hover:bg-paper/10 sm:col-span-3"
            >
              <Languages className="h-4 w-4" /> {showMeaning ? "Hide word meanings" : "Show word meanings"}
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          {player.playing ? (
            <button
              onClick={player.stop}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-paper px-5 font-semibold text-green sm:flex-none"
            >
              <Square className="h-4 w-4" /> Stop
              <span className="font-normal tabular-nums text-muted" aria-live="polite">
                {player.loading
                  ? "· loading"
                  : `· ${player.round}${repeats === Infinity ? "" : `/${repeats}`}`}
              </span>
            </button>
          ) : (
            <button
              onClick={startLoop}
              disabled={!verse}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-gold px-5 font-semibold text-night transition-colors hover:bg-gold-soft disabled:opacity-50 sm:flex-none"
            >
              <Play className="h-4 w-4" /> Loop {range?.label ?? ""}
            </button>
          )}
          <button
            onClick={() => setShowSettings((s) => !s)}
            aria-expanded={showSettings}
            aria-controls="loop-settings"
            aria-label="Loop settings"
            className="flex min-h-12 items-center gap-2 rounded-full border border-paper/25 px-4 text-sm hover:bg-paper/10 sm:ml-auto"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden tabular-nums sm:inline">
              {repeats === Infinity ? "∞" : `${repeats}×`} · {gapMs ? `${gapMs / 1000}s` : "no"} pause
              {rate !== 1 ? " · slow" : ""}
            </span>
          </button>
          <button
            onClick={share}
            aria-label={copied ? "Link copied" : "Share this loop"}
            className="flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full border border-paper/25 px-3 text-sm hover:bg-paper/10"
          >
            {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            <span className="hidden sm:inline">{copied ? "Copied" : "Share"}</span>
          </button>
        </div>
        {player.error && <p className="mt-2 px-2 text-sm text-gold-soft">{player.error}</p>}
      </section>

      <p className="text-center text-xs text-muted">
        Quran text, translation and recitation from the Quran Foundation.
      </p>
    </div>
  );
}

function Chips({
  label,
  options,
  value,
  format,
  onChange,
}: {
  label: string;
  options: number[];
  value: number;
  format: (n: number) => string;
  onChange: (n: number) => void;
}) {
  return (
    <div>
      <div className="mb-2 text-xs uppercase tracking-wider text-paper/60">{label}</div>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            onClick={() => onChange(o)}
            aria-pressed={value === o}
            className={`min-h-11 min-w-11 rounded-full px-3 text-sm transition-colors ${
              value === o ? "bg-paper text-green" : "bg-paper/10 text-paper hover:bg-paper/20"
            }`}
          >
            {format(o)}
          </button>
        ))}
      </div>
    </div>
  );
}
