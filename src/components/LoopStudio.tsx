"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Chapter, Reciter, VersePayload } from "@/lib/types";
import { useLoopPlayer } from "@/lib/useLoopPlayer";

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
    const url = new URL(window.location.origin);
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
            className="rounded-xl border border-green/15 bg-paper px-3 py-2.5"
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
              className="rounded-lg px-2 py-2 text-green hover:bg-green-soft disabled:opacity-30"
              disabled={ayahNo <= 1}
              onClick={() => goTo(`${chapterNo}:${ayahNo - 1}`)}
            >
              ‹
            </button>
            <select
              className="w-20 rounded-xl border border-green/15 bg-paper px-3 py-2.5"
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
              className="rounded-lg px-2 py-2 text-green hover:bg-green-soft disabled:opacity-30"
              disabled={!!chapter && ayahNo >= chapter.verses}
              onClick={() => goTo(`${chapterNo}:${ayahNo + 1}`)}
            >
              ›
            </button>
          </div>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Reciter</span>
          <select
            className="rounded-xl border border-green/15 bg-paper px-3 py-2.5"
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
      <section className="rounded-3xl border border-gold/30 bg-paper p-5 shadow-sm sm:p-8">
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
                    className={[
                      "flex flex-col items-center rounded-2xl px-2 py-1 transition-colors",
                      selected ? "bg-gold-soft" : "hover:bg-green-soft/60",
                      live ? "word-live bg-gold text-paper" : "",
                    ].join(" ")}
                  >
                    <span className="text-3xl sm:text-4xl">{w.text}</span>
                    {showMeaning && (
                      <span
                        dir="ltr"
                        className={`mt-1 max-w-28 font-sans text-xs ${live ? "text-paper" : "text-muted"}`}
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
          <button className="ml-2 text-green underline" onClick={() => setSelection(null)}>
            Clear
          </button>
        )}
      </p>

      {/* Loop controls */}
      <section className="rounded-3xl bg-green p-5 text-paper sm:p-6">
        <div className="grid gap-4 sm:grid-cols-3">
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
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {player.playing ? (
            <button
              onClick={player.stop}
              className="rounded-full bg-paper px-6 py-3 font-semibold text-green"
            >
              Stop
            </button>
          ) : (
            <button
              onClick={startLoop}
              disabled={!verse}
              className="rounded-full bg-gold px-6 py-3 font-semibold text-green disabled:opacity-50"
            >
              ▶ Loop {range?.label ?? ""}
            </button>
          )}
          {player.playing && (
            <span className="text-sm text-paper/80">
              {player.loading
                ? "Loading audio…"
                : `Repeat ${player.round}${repeats === Infinity ? "" : ` of ${repeats}`}`}
            </span>
          )}
          <div className="ml-auto flex gap-2">
            <button
              onClick={() => setShowMeaning((s) => !s)}
              className="rounded-full border border-paper/30 px-4 py-2 text-sm"
            >
              {showMeaning ? "Hide meanings" : "Show meanings"}
            </button>
            <button
              onClick={share}
              className="rounded-full border border-paper/30 px-4 py-2 text-sm"
            >
              {copied ? "Link copied" : "Share loop"}
            </button>
          </div>
        </div>
        {player.error && <p className="mt-3 text-sm text-gold-soft">{player.error}</p>}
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
            className={`rounded-full px-3 py-1.5 text-sm ${
              value === o ? "bg-paper text-green" : "bg-paper/10 text-paper"
            }`}
          >
            {format(o)}
          </button>
        ))}
      </div>
    </div>
  );
}
