"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Baby,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Languages,
  Lightbulb,
  Mic,
  Play,
  RotateCcw,
  Scissors,
  Share2,
  SkipForward,
  SlidersHorizontal,
  Square,
  X,
} from "lucide-react";
import type { Chapter, Reciter, VersePayload } from "@/lib/types";
import { useLoopPlayer } from "@/lib/useLoopPlayer";
import { canListen, useRecitation } from "@/lib/useRecitation";
import { splitPhrases } from "@/lib/phrases";
import { buildPlan, stepCopy, type Step } from "@/lib/practice";
import { KIDS_PICKS, RAMADAN_PICKS } from "@/lib/picks";
import { LANGUAGES, langOf } from "@/lib/languages";
import { loadPrefs, loadProgress, savePrefs, saveProgress, today, type Prefs, type Progress } from "@/lib/store";
import AyahPicker from "./AyahPicker";
import Celebration from "./Celebration";
import { StarMark } from "./Logo";
import Nights from "./Nights";
import KidsPath from "./KidsPath";

const REPEAT_OPTIONS = [3, 5, 10, Infinity];
const GAP_OPTIONS = [0, 1000, 2000];
const RATE_OPTIONS = [0.75, 1];
// After the last word of an ayah the reciter pauses, so a little extra keeps
// the final letter whole. Mid-ayah we stop where the next word begins.
const AYAH_END_TAIL_MS = 250;

type Selection = { a: number; b: number; open: boolean } | null;

export type LoopStart = {
  key: string;
  reciter: number;
  words: number[] | null;
  kids: boolean;
  explicit: boolean; // came from a shared link rather than a plain visit
};

const PICK_NAMES = new Map([...RAMADAN_PICKS, ...KIDS_PICKS].map((p) => [p.key, p.label]));

export default function LoopStudio({ start }: { start: LoopStart }) {
  // Runs only in the browser (see StudioClient), so saved settings can be read
  // straight away: a returning visitor lands exactly where they stopped.
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const saved = loadPrefs();
    if (!start.explicit) return { ...saved, kids: saved.kids || start.kids };
    return { ...saved, key: start.key, reciter: start.reciter, kids: start.kids || saved.kids };
  });
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const { key: verseKey, reciter, repeats, gapMs, rate, showMeaning, kids, lang, sound } = prefs;
  const language = langOf(lang);
  const set = useCallback(<K extends keyof Prefs>(k: K, v: Prefs[K]) => setPrefs((p) => ({ ...p, [k]: v })), []);

  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const [verse, setVerse] = useState<VersePayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [exact, setExact] = useState(false); // pick exact words instead of phrases
  const [picker, setPicker] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [copied, setCopied] = useState(false);
  const [stepIdx, setStepIdx] = useState<number | null>(null);
  const [celebrate, setCelebrate] = useState<number | null>(null);
  const [surahDone, setSurahDone] = useState<string | null>(null);
  // Recite mode: words hidden, the reader recites, Takrar listens.
  const [reciting, setReciting] = useState(false);
  const recitingRef = useRef(false);
  const [hints, setHints] = useState<Set<number>>(new Set());
  const [revealed, setRevealed] = useState<Set<number>>(new Set()); // tap-to-check when the browser can't listen
  const [keepGoing, setKeepGoing] = useState(true);
  const sharedWords = useRef(start.explicit ? start.words : null);
  const [plan, setPlan] = useState<Step[]>([]); // what the screen shows
  const planRef = useRef<Step[]>([]); // what the running steps read
  const practiceRun = useRef(0);

  const player = useLoopPlayer(verse?.audioUrl ?? null);
  const expected = useMemo(() => verse?.words.map((w) => w.text) ?? [], [verse]);
  const [reciteResult, setReciteResult] = useState<{ mistakes: number[] } | null>(null);
  const nextKeyRef = useRef<string | null>(null);
  const goToRef = useRef<((key: string) => void) | null>(null);
  const onRecited = (status: string[]) => {
    const mistakes = status.flatMap((st, i) => (st === "ok" && !hints.has(i + 1) ? [] : [i + 1]));
    setReciteResult({ mistakes });
    setProgress((p) => {
      const weak = { ...(p.weak ?? {}) };
      if (mistakes.length) weak[verseKey] = mistakes;
      else delete weak[verseKey];
      return {
        ...p,
        weak,
        stars: p.stars + (mistakes.length ? 1 : 2),
        memorised: mistakes.length || p.memorised[verseKey] ? p.memorised : { ...p.memorised, [verseKey]: today() },
      };
    });
    navigator.vibrate?.(mistakes.length ? 60 : [40, 60, 40]);
    // A clean recitation flows straight into the next ayah, like reciting a page.
    if (!mistakes.length && keepGoing && nextKeyRef.current) {
      const key = nextKeyRef.current;
      setTimeout(() => recitingRef.current && goToRef.current?.(key), 1400);
    }
  };
  const onRecitedRef = useRef(onRecited);
  const finished = useCallback((status: string[]) => onRecitedRef.current(status), []);
  const recitation = useRecitation(expected, finished);
  const listens = useMemo(() => canListen(), []);

  useEffect(() => savePrefs(prefs), [prefs]);
  useEffect(() => saveProgress(progress), [progress]);

  useEffect(() => {
    fetch("/api/chapters").then((r) => r.json()).then((d) => Array.isArray(d) && setChapters(d));
    fetch("/api/reciters").then((r) => r.json()).then((d) => Array.isArray(d) && setReciters(d));
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/verse?key=${verseKey}&reciter=${reciter}&lang=${lang}`)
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
        setSelection(words && a >= 1 && b >= 1 && a <= max && b <= max ? { a, b, open: false } : null);
        setHints(new Set());
        setRevealed(new Set());
        setReciteResult(null);
        // Reciting a page: carry straight on into the next ayah.
        if (recitingRef.current && listens) recitation.start();
      })
      .catch((e: Error) => !cancelled && setLoadError(e.message));
    return () => {
      cancelled = true;
    };
    // recitation.start is stable; listens never changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verseKey, reciter, lang]);

  const [chapterNo, ayahNo] = verseKey.split(":").map(Number);
  const chapter = chapters.find((c) => c.id === chapterNo);
  const hasTimings = (verse?.segments.length ?? 0) > 0;
  const fellBack = !!verse && verse.reciterUsed !== reciter;
  const phrases = useMemo(
    () => (verse && hasTimings ? splitPhrases(verse.words, kids ? 4 : 7) : []),
    [verse, hasTimings, kids],
  );
  const phraseOf = (pos: number) => phrases.findIndex((p) => pos >= p.from && pos <= p.to);
  const step = stepIdx !== null ? (plan[stepIdx] ?? null) : null;
  const practising = step !== null;
  const nextKey = chapter && ayahNo < chapter.verses ? `${chapterNo}:${ayahNo + 1}` : chapterNo < 114 ? `${chapterNo + 1}:1` : null;

  const windowFor = useCallback(
    (lo: number, hi: number) => {
      if (!verse) return null;
      const first = verse.segments.find((s) => s[0] === lo);
      const last = verse.segments.find((s) => s[0] === hi);
      if (!first || !last) return { startMs: verse.from, endMs: verse.to };
      const next = verse.segments.find((s) => s[0] === hi + 1);
      const endMs = next ? Math.min(last[2], next[1]) : Math.min(last[2] + AYAH_END_TAIL_MS, verse.to || Infinity);
      return { startMs: first[1], endMs };
    },
    [verse],
  );

  const sel = selection ? { lo: Math.min(selection.a, selection.b), hi: Math.max(selection.a, selection.b) } : null;
  const selLabel = (() => {
    if (!sel || !hasTimings) return "whole ayah";
    const p = phrases.findIndex((x) => x.from === sel.lo && x.to === sel.hi);
    if (p >= 0) return `phrase ${p + 1}`;
    return sel.lo === sel.hi ? `word ${sel.lo}` : `words ${sel.lo}–${sel.hi}`;
  })();

  const markPractised = useCallback(() => {
    setProgress((p) => (p.days.includes(today()) ? p : { ...p, days: [...p.days, today()].slice(-400) }));
  }, []);

  const stopAll = useCallback(() => {
    practiceRun.current += 1;
    setStepIdx(null);
    player.stop();
  }, [player]);

  const endRecite = useCallback(() => {
    recitingRef.current = false;
    setReciting(false);
    recitation.stop();
  }, [recitation]);

  const startRecite = () => {
    stopAll();
    setSelection(null);
    setShowSettings(false);
    setHints(new Set());
    setRevealed(new Set());
    setReciteResult(null);
    recitingRef.current = true;
    setReciting(true);
    markPractised();
    if (listens) recitation.start();
  };

  const loop = (lo: number | null, hi: number | null) => {
    if (!verse) return;
    const w = lo !== null && hi !== null && hasTimings ? windowFor(lo, hi) : { startMs: verse.from, endMs: verse.to };
    if (!w) return;
    markPractised();
    player.play({ ...w, repeats, gapMs, rate });
  };

  const goTo = useCallback(
    (key: string) => {
      stopAll();
      recitation.stop();
      setCelebrate(null);
      setPicker(false);
      set("key", key);
    },
    [stopAll, set, recitation],
  );

  useEffect(() => {
    nextKeyRef.current = nextKey;
    goToRef.current = goTo;
    onRecitedRef.current = onRecited;
  });

  // One tap on any word loops the phrase it belongs to. In exact mode the
  // first tap marks the start and the second marks the end.
  const tapWord = (pos: number) => {
    if (reciting) {
      if (!listens) setRevealed((r) => new Set(r).add(pos));
      return;
    }
    if (!hasTimings) return;
    if (practising) stopAll();
    if (exact) {
      player.stop();
      setSelection((s) => (s && s.open ? { a: s.a, b: pos, open: false } : { a: pos, b: pos, open: true }));
      return;
    }
    const p = phrases[phraseOf(pos)];
    if (!p) return;
    if (player.playing && sel?.lo === p.from && sel?.hi === p.to) {
      player.stop();
      return;
    }
    setSelection({ a: p.from, b: p.to, open: false });
    loop(p.from, p.to);
  };

  const finishPractice = () => {
    const earned = phrases.length + 3;
    setStepIdx(null);
    setProgress((p) => ({
      ...p,
      stars: p.stars + earned,
      memorised: p.memorised[verseKey] ? p.memorised : { ...p.memorised, [verseKey]: today() },
    }));
    const learned = new Set([...Object.keys(progress.memorised), verseKey]);
    const all = chapter && Array.from({ length: chapter.verses }, (_, i) => `${chapterNo}:${i + 1}`).every((k) => learned.has(k));
    setSurahDone(all && !progress.memorised[verseKey] ? (chapter?.name ?? null) : null);
    navigator.vibrate?.([40, 60, 40]);
    setCelebrate(earned);
  };

  const runStep = (i: number, run: number) => {
    if (run !== practiceRun.current) return;
    const steps = planRef.current;
    if (i >= steps.length) return finishPractice();
    const s = steps[i];
    const w = windowFor(s.from, s.to);
    if (!w) return;
    setStepIdx(i);
    // Children hear it a little slower.
    const r = kids ? Math.min(rate, 0.85) : rate;
    // After a "say it back" recitation, leave as much quiet as the phrase takes to say.
    const echo = Math.round(((w.endMs - w.startMs) / r) * (kids ? 1.3 : 1)) + 700;
    const gap = s.kind === "listen" ? 600 : echo;
    player.play({ ...w, repeats: s.repeats, gapMs: gap, rate: r }, () => {
      navigator.vibrate?.(25);
      setTimeout(() => runStep(i + 1, run), gap);
    });
  };

  const startPractice = () => {
    if (!hasTimings || phrases.length === 0) return;
    planRef.current = buildPlan(phrases, kids);
    setPlan(planRef.current);
    practiceRun.current += 1;
    setSelection(null);
    setCelebrate(null);
    setShowSettings(false);
    markPractised();
    runStep(0, practiceRun.current);
  };

  const skipStep = () => {
    if (stepIdx === null) return;
    practiceRun.current += 1;
    player.stop();
    runStep(stepIdx + 1, practiceRun.current);
  };

  const togglePlay = () => {
    if (player.playing || practising) return stopAll();
    loop(sel?.lo ?? null, sel?.hi ?? null);
  };

  // Space bar plays and stops, for people practising at a desk.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || picker || celebrate !== null) return;
      const t = e.target as HTMLElement;
      if (["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(t.tagName)) return;
      e.preventDefault();
      document.getElementById("primary-play")?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [picker, celebrate]);

  const share = async () => {
    const url = new URL("/loop", window.location.origin);
    url.searchParams.set("v", verseKey);
    url.searchParams.set("r", String(reciter));
    if (sel) url.searchParams.set("w", sel.lo === sel.hi ? `${sel.lo}` : `${sel.lo}-${sel.hi}`);
    if (kids) url.searchParams.set("kids", "1");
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

  const liveWord = useMemo(() => {
    if (player.positionMs === null || !verse) return null;
    const t = player.positionMs;
    return verse.segments.find((s) => t >= s[1] && t < s[2])?.[0] ?? null;
  }, [player.positionMs, verse]);

  // Turning Kids mode on takes a child straight to the first short surah
  // they haven't finished, instead of leaving them on a long ayah.
  const toggleKids = () => {
    const on = !kids;
    set("kids", on);
    if (!on || KIDS_PICKS.some((p) => p.key.split(":")[0] === String(chapterNo))) return;
    const next = KIDS_PICKS.find((p) => {
      const id = p.key.split(":")[0];
      const total = chapters.find((c) => String(c.id) === id)?.verses ?? 1;
      return Object.keys(progress.memorised).filter((k) => k.startsWith(`${id}:`)).length < total;
    });
    if (next) {
      const id = next.key.split(":")[0];
      const firstLeft = Array.from({ length: 300 }, (_, i) => `${id}:${i + 1}`).find((k) => !progress.memorised[k]);
      goTo(firstLeft ?? next.key);
    }
  };

  const copy = step ? stepCopy(step, kids) : null;
  const memorised = !!progress.memorised[verseKey];
  const arabicSize = kids ? "text-4xl sm:text-5xl" : "text-3xl sm:text-4xl";

  return (
    <div className="space-y-4 pb-4">
      {/* Where you are: one button opens search, arrows step through ayat */}
      <section className="flex items-center gap-2">
        <button
          aria-label="Previous ayah"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-green hover:bg-green-soft disabled:opacity-30"
          disabled={ayahNo <= 1}
          onClick={() => goTo(`${chapterNo}:${ayahNo - 1}`)}
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <button
          onClick={() => setPicker(true)}
          className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl bg-paper px-4 text-left ring-1 ring-green/15 transition-shadow hover:ring-gold"
          aria-haspopup="dialog"
        >
          <span className="min-w-0">
            <span className="block truncate font-display text-lg font-semibold text-green">
              {PICK_NAMES.get(verseKey) ?? chapter?.name ?? "Surah"}{" "}
              <span className="font-sans text-base font-normal text-muted">{verseKey}</span>
            </span>
            <span className="block truncate text-xs text-muted">
              {chapter ? `${chapter.name} · ayah ${ayahNo} of ${chapter.verses}` : "Loading…"}
              {verse ? ` · page ${verse.page}` : ""}
            </span>
          </span>
          <ChevronDown className="h-5 w-5 shrink-0 text-muted" />
        </button>
        <button
          aria-label="Next ayah"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-green hover:bg-green-soft disabled:opacity-30"
          disabled={!nextKey}
          onClick={() => nextKey && goTo(nextKey)}
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </section>

      {kids && (
        <KidsPath chapters={chapters} memorised={progress.memorised} current={chapterNo} onPick={goTo} />
      )}
      <Nights days={progress.days} stars={progress.stars} />

      {/* The ayah, grouped into phrases at the mushaf's pause marks */}
      <section className="frame-illuminated relative rounded-[28px] bg-paper p-4 shadow-sm sm:p-8">
        <div className="-mt-1 mb-1 flex items-center justify-between gap-2">
          {memorised ? (
            <span className="mr-auto inline-flex items-center gap-1 rounded-full bg-green-soft px-2.5 py-1 text-xs font-semibold text-green">
              <Check className="h-3.5 w-3.5" /> Memorised
            </span>
          ) : (
            <span className="mr-auto text-xs text-muted">{verse ? `Juz ${verse.juz}` : ""}</span>
          )}
          <button
            onClick={toggleKids}
            aria-pressed={kids}
            className={`flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ring-1 transition-colors ${
              kids ? "bg-gold text-night ring-gold" : "text-green ring-green/15 hover:ring-gold"
            }`}
          >
            <Baby className="h-4 w-4" /> Kids{kids ? " on" : ""}
          </button>
          <button
            onClick={() => set("sound", !sound)}
            aria-pressed={sound}
            title="Show how each word sounds, in Latin letters"
            className={`flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ring-1 transition-colors ${
              sound ? "bg-gold text-night ring-gold" : "text-green ring-green/15 hover:ring-gold"
            }`}
          >
            <span aria-hidden="true" className="font-sans">Aa</span> Read along
          </button>
          <button
            onClick={() => setShowSettings((s) => !s)}
            aria-expanded={showSettings}
            aria-controls="loop-settings"
            aria-label="Settings: repeats, pause, speed, reciter, language"
            className={`ml-auto flex h-11 w-11 items-center justify-center rounded-full text-green ring-1 ring-green/15 hover:ring-gold ${showSettings ? "bg-green-soft" : ""}`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>
        {loadError && (
          <div className="py-10 text-center">
            <p className="text-red-800">{loadError}</p>
            <button onClick={() => goTo(verseKey)} className="mt-3 min-h-11 rounded-full bg-green px-5 text-paper">
              Try again
            </button>
          </div>
        )}
        {!verse && !loadError && (
          <div className="flex flex-wrap justify-center gap-3 py-8" aria-label="Loading the ayah">
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className="h-14 w-20 animate-pulse rounded-2xl bg-green-soft" />
            ))}
          </div>
        )}

        {verse && (
          <>
            <div className="quran flex flex-wrap justify-center gap-x-1 gap-y-4 pt-5">
              {(phrases.length ? phrases : [{ from: 1, to: verse.words.length }]).map((p, pi) => {
                const inStep = step && p.from >= step.from && p.to <= step.to;
                const inSel = sel && p.from >= sel.lo && p.to <= sel.hi && !exact;
                return (
                  <span
                    key={pi}
                    className={`relative flex flex-wrap justify-center rounded-3xl px-1 transition-colors duration-200 ${
                      inStep || inSel ? "bg-gold-soft/70" : ""
                    }`}
                  >
                    {phrases.length > 1 && (
                      <span
                        dir="ltr"
                        aria-hidden="true"
                        className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-paper px-1.5 font-sans text-[11px] font-semibold text-gold ring-1 ring-gold/30"
                      >
                        {pi + 1}
                      </span>
                    )}
                    {verse.words.slice(p.from - 1, p.to).map((w) => {
                      const live = liveWord === w.position;
                      const picked = exact && sel && w.position >= sel.lo && w.position <= sel.hi;
                      const rs = reciting ? (listens ? recitation.status[w.position - 1] : revealed.has(w.position) ? "ok" : "pending") : null;
                      const isNext = reciting && listens && recitation.next === w.position - 1 && !reciteResult;
                      const hidden =
                        (step?.hidden && w.position >= step.from && w.position <= step.to) ||
                        (rs === "pending" && !hints.has(w.position));
                      const tone =
                        rs === "ok"
                          ? hints.has(w.position) ? "bg-gold-soft" : "bg-green-soft/70"
                          : rs === "fixed"
                            ? "bg-gold-soft"
                            : rs === "wrong" || rs === "missed"
                              ? "word-wrong bg-wrong-soft text-wrong ring-1 ring-wrong/40"
                              : "";
                      return (
                        <button
                          key={w.position}
                          onClick={() => tapWord(w.position)}
                          aria-label={
                            rs && rs !== "pending"
                              ? `Word ${w.position}: ${rs === "ok" ? "correct" : rs === "fixed" ? "corrected" : rs === "missed" ? "missed" : "mistake"}`
                              : rs === "pending"
                                ? `Word ${w.position}: not recited yet`
                                : `Word ${w.position}: ${w.meaning}`
                          }
                          className={[
                            "flex min-h-11 flex-col items-center rounded-2xl px-1.5 py-1 transition-colors duration-200",
                            rs
                              ? `${tone} ${isNext ? "word-next" : ""}`
                              : live && !hidden
                                ? "word-live bg-gold text-paper"
                                : picked
                                  ? "bg-gold-soft"
                                  : "hover:bg-green-soft/60",
                          ].join(" ")}
                        >
                          <span className={`block leading-[2.1] ${arabicSize} ${hidden ? "word-hidden" : ""}`}>{w.text}</span>
                          {sound && !hidden && w.sound && (
                            <span dir="ltr" className={`pb-0.5 font-sans text-[13px] italic leading-tight ${live ? "text-paper" : "text-green"}`}>
                              {w.sound}
                            </span>
                          )}
                          {showMeaning && !kids && !hidden && !reciting && (
                            <span
                              dir={language.words && language.rtl ? "rtl" : "ltr"}
                              className={`max-w-28 pb-1 font-sans text-xs leading-tight ${live ? "text-paper" : "text-muted"}`}
                            >
                              {w.meaning}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </span>
                );
              })}
            </div>
            {!practising && !reciting && (
              <p dir={language.rtl ? "rtl" : "ltr"} lang={language.code} className="mt-6 text-center text-sm leading-relaxed text-muted">
                {verse.translation}
              </p>
            )}
          </>
        )}
      </section>

      {fellBack && (
        <p className="text-center text-sm text-ink/80">
          This reciter has no recording for this surah yet, so you&apos;re hearing Mishari al-Afasy.
        </p>
      )}

      {!practising && !reciting && verse && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-sm text-muted">
          <span>
            {!hasTimings
              ? "This reciter has no word timings here, so the whole ayah loops."
              : exact
                ? selection?.open
                  ? "Now tap the last word."
                  : "Tap the first word, then the last."
                : kids
                  ? "Tap any word to hear its part again and again."
                  : `Tap any word to loop its phrase (${phrases.length} ${phrases.length === 1 ? "phrase" : "phrases"}, split at the mushaf's pause marks).`}
          </span>
          {hasTimings && !kids && (
            <button
              onClick={() => {
                player.stop();
                setExact((x) => !x);
                setSelection(null);
              }}
              aria-pressed={exact}
              className="inline-flex min-h-11 items-center gap-1 font-medium text-green underline-offset-4 hover:underline"
            >
              <Scissors className="h-4 w-4" /> {exact ? "Back to phrases" : "Pick exact words"}
            </button>
          )}
          {sel && (
            <button onClick={() => setSelection(null)} className="inline-flex min-h-11 items-center gap-1 text-green">
              <X className="h-4 w-4" /> Clear
            </button>
          )}
        </div>
      )}

      {/* The control dock stays in reach of the thumb */}
      <section className="pattern-night sticky bottom-3 z-20 rounded-[28px] p-3 text-paper shadow-2xl shadow-black/25 sm:p-4">
        {practising && copy && (
          <div className="mb-3 px-1" aria-live="polite">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-display text-xl font-semibold text-gold">{copy.title}</p>
              <p className="text-xs tabular-nums text-paper/70">
                Step {stepIdx! + 1} of {plan.length}
                {step.repeats > 1 ? ` · ${player.round}/${step.repeats}` : ""}
              </p>
            </div>
            <p className="text-sm text-paper/80">{copy.hint}</p>
            {kids && plan.length <= 16 ? (
              <ol className="mt-2 flex gap-1.5" aria-label={`Step ${stepIdx! + 1} of ${plan.length}`}>
                {plan.map((_, i) => (
                  <li key={i} className="flex-1">
                    <StarMark
                      className={`mx-auto h-5 w-5 transition-colors duration-300 ${
                        i < stepIdx! ? "text-gold" : i === stepIdx ? "pop text-gold-soft" : "text-paper/15"
                      }`}
                    />
                  </li>
                ))}
              </ol>
            ) : (
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper/10">
                <div
                  className="h-full rounded-full bg-gold transition-[width] duration-300"
                  style={{ width: `${((stepIdx! + 1) / plan.length) * 100}%` }}
                />
              </div>
            )}
          </div>
        )}

        {showSettings && !practising && !reciting && (
          <div id="loop-settings" className="mb-3 grid gap-4 border-b border-paper/10 px-1 pb-4 sm:grid-cols-3">
            <Chips label="Repeat" options={REPEAT_OPTIONS} value={repeats} format={(n) => (n === Infinity ? "∞" : `${n}×`)} onChange={(v) => set("repeats", v)} />
            <Chips label="Pause" options={GAP_OPTIONS} value={gapMs} format={(n) => (n === 0 ? "None" : `${n / 1000}s`)} onChange={(v) => set("gapMs", v)} />
            <Chips label="Speed" options={RATE_OPTIONS} value={rate} format={(n) => (n === 1 ? "Normal" : "Slow")} onChange={(v) => set("rate", v)} />
            <label className="flex flex-col gap-2 text-xs uppercase tracking-wider text-paper/60">
              Reciter
              <select
                className="min-h-11 rounded-xl bg-paper/10 px-3 text-sm normal-case tracking-normal text-paper"
                value={reciter}
                onChange={(e) => {
                  stopAll();
                  set("reciter", Number(e.target.value));
                }}
              >
                {reciters.length === 0 && <option value={reciter}>Mishari Rashid al-Afasy</option>}
                {reciters.map((r) => (
                  <option key={r.id} value={r.id} className="text-ink">
                    {r.name}
                    {r.style && r.style !== "Murattal" ? ` (${r.style})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-2 text-xs uppercase tracking-wider text-paper/60">
              Meaning in
              <select
                className="min-h-11 rounded-xl bg-paper/10 px-3 text-sm normal-case tracking-normal text-paper"
                value={lang}
                onChange={(e) => set("lang", e.target.value)}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="text-ink">
                    {l.native}
                    {l.native !== l.name ? ` (${l.name})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => set("showMeaning", !showMeaning)}
              aria-pressed={showMeaning}
              className="flex min-h-11 items-center gap-2 self-end justify-self-start rounded-full border border-paper/30 px-4 text-sm hover:bg-paper/10"
            >
              <Languages className="h-4 w-4" /> {showMeaning ? "Hide meanings" : "Show meanings"}
            </button>
            <button
              onClick={share}
              className="flex min-h-11 items-center gap-2 self-end justify-self-start rounded-full border border-paper/30 px-4 text-sm hover:bg-paper/10"
            >
              {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />} {copied ? "Link copied" : "Share this loop"}
            </button>
          </div>
        )}

        {reciting && (
          <div className="mb-3 px-1" aria-live="polite">
            {reciteResult ? (
              reciteResult.mistakes.length === 0 ? (
                <div className="flex items-center gap-3">
                  <StarMark className="pop h-9 w-9 shrink-0 text-gold" />
                  <div>
                    <p className="font-display text-xl font-semibold text-gold">MashaAllah, every word!</p>
                    <p className="text-sm text-paper/80">
                      {keepGoing && nextKey ? "On to the next ayah. Keep reciting." : "+2 stars. Saved as memorised."}
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="font-display text-xl font-semibold text-gold">
                    {reciteResult.mistakes.length} {reciteResult.mistakes.length === 1 ? "word" : "words"} to work on
                  </p>
                  <p className="text-sm text-paper/80">
                    They are marked in red and saved to your weak spots. Loop them, then try again.
                  </p>
                </div>
              )
            ) : (
              <div className="flex items-center gap-3">
                <span className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold text-night ${recitation.listening ? "mic-pulse" : ""}`}>
                  <Mic className="relative h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-semibold text-gold">
                    {!listens
                      ? "Recite, then tap to check"
                      : recitation.listening
                        ? kids
                          ? "I'm listening. Go!"
                          : "Listening. Recite from memory."
                        : "Starting the microphone…"}
                  </p>
                  <p className="truncate text-sm text-paper/75" dir={recitation.heard ? "rtl" : "ltr"}>
                    {!listens
                      ? "Your browser can't listen, so tap each hidden word after you say it."
                      : recitation.heard || "Words appear as you say them. Mistakes show in red."}
                  </p>
                </div>
                {listens && (
                  <p className="shrink-0 text-sm tabular-nums text-paper/70">
                    {recitation.next}/{expected.length}
                  </p>
                )}
              </div>
            )}
            {recitation.error && <p className="mt-2 text-sm text-gold-soft">{recitation.error}</p>}
          </div>
        )}

        <div className="flex items-center gap-2">
          {practising ? (
            <>
              <button
                id="primary-play"
                onClick={stopAll}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-paper px-5 font-semibold text-green"
              >
                <Square className="h-4 w-4" /> Stop
              </button>
              <button onClick={skipStep} className="flex min-h-12 items-center gap-2 rounded-full border border-paper/25 px-4 text-sm hover:bg-paper/10">
                <SkipForward className="h-4 w-4" /> Skip step
              </button>
            </>
          ) : reciting ? (
            reciteResult && reciteResult.mistakes.length > 0 ? (
              <>
                <button
                  onClick={() => {
                    const first = reciteResult.mistakes[0];
                    const ph = phrases[phraseOf(first)] ?? { from: first, to: first };
                    endRecite();
                    setSelection({ a: ph.from, b: ph.to, open: false });
                    loop(ph.from, ph.to);
                  }}
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-gold px-3 text-sm font-semibold text-night sm:text-base"
                >
                  <Play className="h-4 w-4" /> Loop it
                </button>
                <button onClick={startRecite} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border border-paper/25 px-3 text-sm hover:bg-paper/10">
                  <RotateCcw className="h-4 w-4" /> Again
                </button>
                <button onClick={endRecite} aria-label="Close recite" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-paper/25 hover:bg-paper/10">
                  <X className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  id="primary-play"
                  onClick={endRecite}
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-paper px-4 font-semibold text-green"
                >
                  <Square className="h-4 w-4" /> Stop
                </button>
                {listens && !reciteResult && (
                  <button
                    onClick={() => setHints((h) => new Set(h).add(recitation.next + 1))}
                    className="flex min-h-12 items-center gap-2 rounded-full border border-paper/25 px-4 text-sm hover:bg-paper/10"
                  >
                    <Lightbulb className="h-4 w-4" /> Hint
                  </button>
                )}
                <button
                  onClick={() => setKeepGoing((k) => !k)}
                  aria-pressed={keepGoing}
                  className={`flex min-h-12 items-center gap-1.5 rounded-full px-3 text-sm ${keepGoing ? "bg-paper/15" : "border border-paper/25"}`}
                >
                  {keepGoing ? <Check className="h-4 w-4" /> : null} Next ayah
                </button>
              </>
            )
          ) : (
            <>
              <ModeButton
                id="primary-play"
                onClick={togglePlay}
                disabled={!verse}
                tone={player.playing ? "on" : sel ? "primary" : "plain"}
                icon={player.playing ? Square : Play}
                label={
                  player.playing
                    ? player.loading
                      ? "Loading"
                      : `Stop · ${player.round}${repeats === Infinity ? "" : `/${repeats}`}`
                    : sel
                      ? `Loop ${selLabel}`
                      : "Listen"
                }
              />
              {hasTimings && (
                <ModeButton
                  onClick={startPractice}
                  disabled={!verse || player.playing}
                  tone={sel ? "plain" : "primary"}
                  icon={GraduationCap}
                  label={kids ? "Learn it" : "Memorise"}
                />
              )}
              <ModeButton onClick={startRecite} disabled={!verse} tone="plain" icon={Mic} label="Recite" />
            </>
          )}
        </div>
        {player.error && <p className="mt-2 px-2 text-sm text-gold-soft">{player.error}</p>}
      </section>

      <p className="text-center text-xs text-muted">Quran text, translation and recitation from the Quran Foundation.</p>

      {picker && <AyahPicker chapters={chapters} kids={kids} onPick={goTo} onClose={() => setPicker(false)} />}
      {celebrate !== null && (
        <Celebration
          kids={kids}
          stars={celebrate}
          surahDone={surahDone}
          ayahLabel={`${chapter?.name ?? ""} ${verseKey}`}
          hasNext={!!nextKey}
          onNext={() => nextKey && goTo(nextKey)}
          onAgain={startPractice}
          onClose={() => setCelebrate(null)}
        />
      )}
    </div>
  );
}

function ModeButton({
  id,
  onClick,
  disabled,
  tone,
  icon: Icon,
  label,
}: {
  id?: string;
  onClick: () => void;
  disabled?: boolean;
  tone: "primary" | "plain" | "on";
  icon: typeof Play;
  label: string;
}) {
  return (
    <button
      id={id}
      onClick={onClick}
      disabled={disabled}
      className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 sm:text-sm ${
        tone === "primary"
          ? "bg-gold text-night hover:bg-gold-soft"
          : tone === "on"
            ? "bg-paper text-green"
            : "bg-paper/10 text-paper hover:bg-paper/20"
      }`}
    >
      <Icon className="h-5 w-5" />
      <span className="max-w-full truncate">{label}</span>
    </button>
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
