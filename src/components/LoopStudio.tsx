"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Baby,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Headphones,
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
  Users,
  X,
} from "lucide-react";
import type { Chapter, Reciter, VersePayload } from "@/lib/types";
import { useLoopPlayer } from "@/lib/useLoopPlayer";
import { canListen, useRecitation } from "@/lib/useRecitation";
import { earDownloaded, earOn, earSupported, loadEar, setEarOn, useEar } from "@/lib/quranEar";
import { explain, type WordStatus } from "@/lib/arabic";
import { splitPhrases } from "@/lib/phrases";
import { track } from "@/lib/sync";
import { buildPlan, stepCopy, type Step } from "@/lib/practice";
import { KIDS_PICKS, RAMADAN_PICKS } from "@/lib/picks";
import { LANGUAGES, langOf } from "@/lib/languages";
import { loadPrefs, loadProgress, savePrefs, saveProgress, today, type Prefs, type Progress } from "@/lib/store";
import AyahPicker from "./AyahPicker";
import Celebration from "./Celebration";
import { StarMark } from "./Logo";
import Nights from "./Nights";
import SignInNudge from "./SignInNudge";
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

// Ayahs fetched this visit, kept in memory only (never stored on the device).
const verseCache = new Map<string, Promise<VersePayload>>();
function loadVerse(key: string, reciter: number, lang: string) {
  const url = `/api/verse?key=${key}&reciter=${reciter}&lang=${lang}`;
  let p = verseCache.get(url);
  if (!p) {
    p = fetch(url).then(async (r) => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Could not load this ayah.");
      return d as VersePayload;
    });
    p.catch(() => verseCache.delete(url));
    verseCache.set(url, p);
  }
  return p;
}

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
  // Fixing mistakes: the reader recites just the phrase with the mistake again.
  const [fix, setFix] = useState<{ from: number; to: number; tries: number } | null>(null);
  const [final, setFinal] = useState<{ status: WordStatus[]; heard: (string | null)[] } | null>(null);
  const sharedWords = useRef(start.explicit ? start.words : null);
  const [plan, setPlan] = useState<Step[]>([]); // what the screen shows
  const planRef = useRef<Step[]>([]); // what the running steps read
  const practiceRun = useRef(0);

  const player = useLoopPlayer(verse?.audioUrl ?? null);
  const expected = useMemo(
    () => (verse?.words.slice(fix ? fix.from - 1 : 0, fix ? fix.to : undefined).map((w) => w.text) ?? []),
    [verse, fix],
  );
  const [reciteResult, setReciteResult] = useState<{ mistakes: number[] } | null>(null);
  const nextKeyRef = useRef<string | null>(null);
  const goToRef = useRef<((key: string) => void) | null>(null);
  const wrongAt = (st: WordStatus) => st === "wrong" || st === "missed";
  // Words Takrar could not make out: the reader says whether they were right.
  const [ask, setAsk] = useState<{ status: WordStatus[]; heard: (string | null)[] } | null>(null);
  const onRecited = (status: WordStatus[], heard: (string | null)[]) => {
    if (status.includes("unsure")) {
      setAsk({ status, heard });
      return;
    }
    setAsk(null);
    if (fix && final) {
      // Reciting a phrase back to fix it.
      const st = [...final.status];
      const hd = [...final.heard];
      const clean = status.every((x) => !wrongAt(x));
      status.forEach((x, k) => {
        const pos = fix.from + k;
        if (clean) st[pos - 1] = wrongAt(final.status[pos - 1]) || final.status[pos - 1] === "fixed" ? "fixed" : "ok";
        else if (wrongAt(x)) {
          st[pos - 1] = x;
          hd[pos - 1] = heard[k];
        }
      });
      setFinal({ status: st, heard: hd });
      navigator.vibrate?.(clean ? [40, 60, 40] : 60);
      if (clean) {
        setProgress((p) => ({ ...p, stars: p.stars + 1 }));
        const nextMistake = st.findIndex(wrongAt);
        if (nextMistake >= 0) {
          setTimeout(() => recitingRef.current && startFixRef.current?.(nextMistake + 1), 900);
        } else {
          setFix(null);
          setReciteResult({ mistakes: [] });
          track(verseKey, 10, "clean");
          const key = nextKeyRef.current;
          if (key) setTimeout(() => recitingRef.current && goToRef.current?.(key), 1600);
        }
      } else {
        const tries = fix.tries + 1;
        setFix({ ...fix, tries });
        // Twice wrong: hear it once from the reciter, then say it again.
        if (tries >= 2) setTimeout(() => recitingRef.current && hearThenTryRef.current?.(), 700);
        else setTimeout(() => recitingRef.current && recitation.start(), 400);
      }
      return;
    }
    const mistakes = status.flatMap((st, i) => (st === "ok" && !hints.has(i + 1) ? [] : [i + 1]));
    const result = { mistakes };
    track(verseKey, 20 + status.length * 2, mistakes.length ? "recite" : "clean");
    setFinal({ status, heard });
    setReciteResult(result);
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
    if (!mistakes.length && nextKeyRef.current) {
      const key = nextKeyRef.current;
      setTimeout(() => recitingRef.current && goToRef.current?.(key), 1400);
    }
    // A slip: keep listening, so the reader puts it right by voice, the way
    // a teacher would stop them and have them say that part again.
    const firstSlip = status.findIndex(wrongAt);
    if (firstSlip >= 0) {
      // Unless the reader has moved on (Next, Stop or Fix it) in the meantime.
      setTimeout(() => recitingRef.current && resultRef.current === result && startFixRef.current?.(firstSlip + 1), 1800);
    }
  };
  const startFixRef = useRef<((pos: number) => void) | null>(null);
  const hearThenTryRef = useRef<(() => void) | null>(null);
  const resultRef = useRef<{ mistakes: number[] } | null>(null); // the result on screen now
  const onRecitedRef = useRef<typeof onRecited | null>(null);
  const finished = useCallback(
    (status: WordStatus[], heard: (string | null)[]) => onRecitedRef.current?.(status, heard),
    [],
  );
  // When fixing, the reader may start a little before the phrase, and its
  // first word is shown as a cue.
  // The same words in plain vowelled spelling, for the Quran listener to
  // check letters and vowels against.
  const vowelled = useMemo(() => {
    const w = verse?.words.slice(fix ? fix.from - 1 : 0, fix ? fix.to : undefined) ?? [];
    return w.length && w.every((x) => x.plain) ? w.map((x) => x.plain!) : undefined;
  }, [verse, fix]);
  const recitation = useRecitation(expected, finished, fix ? { lead: 8, cue: true, vowelled } : { vowelled });
  const ear = useEar();
  const canEar = useMemo(() => earSupported(), []);
  // Downloaded before on this device: start it now, from the browser's store.
  useEffect(() => {
    if (canEar && earDownloaded() && earOn()) loadEar().catch(() => {});
  }, [canEar]);
  const listens = useMemo(() => canListen() || canEar, [canEar]);
  const stopListening = recitation.stop;

  useEffect(() => savePrefs(prefs), [prefs]);
  // Kids mode repaints the whole page in its own colours (see globals.css).
  useEffect(() => {
    document.documentElement.toggleAttribute("data-kids", kids);
    return () => document.documentElement.removeAttribute("data-kids");
  }, [kids]);
  useEffect(() => saveProgress(progress), [progress]);

  useEffect(() => {
    fetch("/api/chapters").then((r) => r.json()).then((d) => Array.isArray(d) && setChapters(d));
    fetch("/api/reciters")
      .then((r) => r.json())
      .then((d: Reciter[]) => {
        if (!Array.isArray(d)) return;
        setReciters(d);
        // A saved reciter we have since taken out goes back to Mishary.
        setPrefs((p) => (d.some((r) => r.id === p.reciter) ? p : { ...p, reciter: 7 }));
      });
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadVerse(verseKey, reciter, lang)
      .then((d) => {
        if (cancelled) return;
        // Have the next ayah ready, so turning to it feels instant.
        const [nc, na] = d.verseKey.split(":").map(Number);
        loadVerse(`${nc}:${na + 1}`, reciter, lang).catch(() => {});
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
        setAsk(null);
        setFix(null);
        setFinal(null);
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

  const lastOfSurah = !!chapter && ayahNo === chapter.verses;
  const weakHere = new Set(progress.weak?.[verseKey] ?? []);
  const prevChapter = chapters.find((c) => c.id === chapterNo - 1);
  const prevKey = ayahNo > 1 ? `${chapterNo}:${ayahNo - 1}` : prevChapter ? `${prevChapter.id}:${prevChapter.verses}` : null;
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const windowFor = useCallback(
    (lo: number, hi: number) => {
      if (!verse) return null;
      // Some reciters pause and go back a word or two, so a word can be timed
      // twice. End at the first time the last word is said, and start at the
      // last saying of the first word before that, so nothing repeats.
      const last = verse.segments.find((s) => s[0] === hi);
      const first = last && verse.segments.filter((s) => s[0] === lo && s[1] <= last[1]).at(-1);
      if (!first || !last) return { startMs: verse.from, endMs: verse.to };
      const next = verse.segments.find((s) => s[0] === hi + 1 && s[1] >= last[1]);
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
    setFix(null);
    setFinal(null);
    setAsk(null);
    stopListening();
  }, [stopListening]);

  const startRecite = () => {
    stopAll();
    setSelection(null);
    setShowSettings(false);
    setHints(new Set());
    setRevealed(new Set());
    setReciteResult(null);
    setAsk(null);
    setFix(null);
    setFinal(null);
    recitingRef.current = true;
    setReciting(true);
    markPractised();
    if (listens) recitation.start();
  };

  // Recite only the phrase that holds this word, to put a mistake right.
  const startFix = (pos: number) => {
    const ph = phrases.find((p) => pos >= p.from && pos <= p.to) ?? {
      from: Math.max(1, pos - 1),
      to: Math.min(expected.length || pos, pos + 1),
    };
    player.stop();
    setHints(new Set([ph.from])); // the first word stays as a cue to start from
    setAsk(null);
    setReciteResult(null);
    setFix({ from: ph.from, to: ph.to, tries: 0 });
    recitation.start();
  };

  // Twice wrong: hear the phrase once from the reciter, then say it again.
  const hearThenTry = () => {
    const w = fix && windowFor(fix.from, fix.to);
    if (!w) return recitation.start();
    player.play({ ...w, repeats: 1, gapMs: 0, rate }, () =>
      setTimeout(() => recitingRef.current && recitation.start(), 300),
    );
  };

  // The reader knows best: they said it right, whatever Takrar heard.
  const saidRight = () => {
    recitation.stop();
    player.stop();
    const n = fix ? fix.to - fix.from + 1 : (verse?.words.length ?? 0);
    setHints(new Set());
    onRecited(Array.from({ length: n }, () => "ok" as const), Array.from({ length: n }, () => null));
  };
  const sayAgain = () => {
    setAsk(null);
    recitation.start();
  };

  // Hear the phrase being fixed once, then try again.
  const hearFix = () => {
    if (!fix) return;
    recitation.stop();
    const w = windowFor(fix.from, fix.to);
    if (w) player.play({ ...w, repeats: 1, gapMs: 0, rate });
  };

  const loop = (lo: number | null, hi: number | null) => {
    if (!verse) return;
    const w = lo !== null && hi !== null && hasTimings ? windowFor(lo, hi) : { startMs: verse.from, endMs: verse.to };
    if (!w) return;
    markPractised();
    track(verseKey, Math.max(5, (w.endMs - w.startMs) / 1000) * Math.min(repeats, 5), "listen");
    player.play({ ...w, repeats, gapMs, rate });
  };

  const goTo = useCallback(
    (key: string) => {
      stopAll();
      stopListening();
      setCelebrate(null);
      setPicker(false);
      set("key", key);
    },
    [stopAll, set, stopListening],
  );

  useEffect(() => {
    nextKeyRef.current = nextKey;
    goToRef.current = goTo;
    startFixRef.current = startFix;
    hearThenTryRef.current = hearThenTry;
    onRecitedRef.current = onRecited;
    resultRef.current = reciteResult;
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
    track(verseKey, 60 + phrases.length * 20, "memorise");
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

  // Settings close with Done, Escape, or a tap anywhere outside the dock.
  const dockRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!showSettings) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (dockRef.current?.contains(t) || t.closest("[data-settings-toggle]")) return;
      setShowSettings(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShowSettings(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [showSettings]);

  // Space bar plays and stops, for people practising at a desk.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (picker || celebrate !== null) return;
      const t = e.target as HTMLElement;
      if (["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName)) return;
      // Arrow keys turn to the next or previous ayah.
      if (e.code === "ArrowRight" || e.code === "ArrowLeft") {
        document.getElementById(e.code === "ArrowRight" ? "ayah-next" : "ayah-prev")?.click();
        return;
      }
      if (e.code !== "Space" || t.tagName === "BUTTON") return;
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

  // The mistake to explain: the newest one while reciting, else the first left.
  const mistakeNote = (() => {
    if (!reciting || !listens || !verse || ask) return null;
    const at = (pos: number, st: WordStatus, said: string | null) => {
      const e = explain(st, said, verse.words[pos - 1]?.text ?? "", verse.words[pos - 1]?.plain);
      return e && { ...e, word: verse.words[pos - 1]?.text ?? "" };
    };
    const live = recitation.status;
    const offset = fix ? fix.from : 1;
    for (let k = live.length - 1; k >= 0; k--) {
      if (live[k] === "wrong" || live[k] === "missed") return at(k + offset, live[k], recitation.heardFor[k]);
    }
    if (final) {
      const from = fix ? fix.from : 1;
      const to = fix ? fix.to : final.status.length;
      for (let pos = from; pos <= to; pos++) {
        const st = final.status[pos - 1];
        if (st === "wrong" || st === "missed") return at(pos, st, final.heard[pos - 1]);
      }
    }
    return null;
  })();

  return (
    <div className="space-y-4 pb-4">
      {/* Where you are: one button opens search, arrows step through ayat */}
      <section className="flex items-center gap-2">
        <button
          aria-label="Previous ayah"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-green hover:bg-green-soft disabled:opacity-30"
          id="ayah-prev"
          disabled={!prevKey}
          onClick={() => prevKey && goTo(prevKey)}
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
          id="ayah-next"
          disabled={!nextKey}
          onClick={() => nextKey && goTo(nextKey)}
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </section>

      {kids && (
        <KidsPath
          chapters={chapters}
          memorised={progress.memorised}
          current={chapterNo}
          stars={progress.stars}
          onPick={goTo}
          onExit={toggleKids}
        />
      )}

      {/* The ayah, grouped into phrases at the mushaf's pause marks */}
      <section
        className="frame-illuminated relative touch-pan-y select-none rounded-[28px] bg-paper p-4 shadow-sm sm:p-8"
        onPointerDown={(e) => (swipe.current = { x: e.clientX, y: e.clientY })}
        onPointerUp={(e) => {
          const s0 = swipe.current;
          swipe.current = null;
          if (!s0 || practising) return;
          const dx = e.clientX - s0.x;
          const dy = e.clientY - s0.y;
          if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
          if (dx < 0 && nextKey) goTo(nextKey);
          if (dx > 0 && prevKey) goTo(prevKey);
        }}
      >
        <div className="-mt-1 mb-1 flex items-center justify-between gap-2">
          {memorised ? (
            <span className="mr-auto inline-flex items-center gap-1 rounded-full bg-green-soft px-2.5 py-1 text-xs font-semibold text-green">
              <Check className="h-3.5 w-3.5" /> Memorised
            </span>
          ) : (
            <span className="mr-auto text-xs text-muted">{verse ? `Juz ${verse.juz}` : ""}</span>
          )}
          {!kids && (
          <button
            onClick={toggleKids}
            aria-pressed={kids}
            className={`flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ring-1 transition-colors ${
              kids ? "bg-gold text-night ring-gold" : "text-green ring-green/15 hover:ring-gold"
            }`}
          >
            <Baby className="h-4 w-4" /> Kids
          </button>
          )}
          <button
            onClick={() => set("sound", !sound)}
            aria-pressed={sound}
            title="Show how to say each word, in English letters (qul · huwa · l-lahu)"
            className={`flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ring-1 transition-colors ${
              sound ? "bg-gold text-night ring-gold" : "text-green ring-green/15 hover:ring-gold"
            }`}
          >
            <span aria-hidden="true" className="font-sans text-xs">abc</span> Pronounce
          </button>
          <button
            onClick={() => setShowSettings((s) => !s)}
            data-settings-toggle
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
                      kids && phrases.length > 1 ? "kid-phrase" : ""
                    } ${inStep || inSel ? "bg-gold-soft/70 ring-2 ring-gold" : ""}`}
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
                      const inFix = fix && w.position >= fix.from && w.position <= fix.to;
                      const rs = !reciting
                        ? null
                        : !listens
                          ? revealed.has(w.position) ? "ok" : "pending"
                          : ask && (!fix || inFix)
                            ? ask.status[w.position - (fix ? fix.from : 1)]
                          : inFix
                            ? recitation.status[w.position - fix.from]
                            : final
                              ? final.status[w.position - 1]
                              : recitation.status[w.position - 1];
                      const isNext =
                        reciting && listens && !reciteResult && recitation.listening &&
                        (fix ? inFix && recitation.next === w.position - fix.from : !final && recitation.next === w.position - 1);
                      const slipped = !rs && !step && weakHere.has(w.position);
                      const hidden =
                        (step?.hidden && w.position >= step.from && w.position <= step.to) ||
                        (rs === "pending" && !hints.has(w.position));
                      const tone =
                        rs === "ok"
                          ? hints.has(w.position) ? "bg-gold-soft" : "bg-green-soft/70"
                          : rs === "fixed"
                            ? "bg-gold-soft"
                            : rs === "unsure"
                              ? "outline-1 outline-dashed outline-gold"
                            : rs === "wrong" || rs === "missed"
                              ? "word-wrong bg-wrong-soft text-wrong ring-1 ring-wrong/40"
                              : "";
                      return (
                        <button
                          key={w.position}
                          onClick={() => tapWord(w.position)}
                          aria-label={
                            rs && rs !== "pending"
                              ? `Word ${w.position}: ${rs === "ok" ? "correct" : rs === "fixed" ? "corrected" : rs === "missed" ? "missed" : rs === "unsure" ? "not heard clearly" : "mistake"}`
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
                                  : slipped
                                    ? "outline-1 outline-dashed outline-wrong/60 hover:bg-green-soft/60"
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
      <section ref={dockRef} className="pattern-night sticky bottom-[84px] z-20 rounded-[28px] sm:bottom-3 p-3 text-paper shadow-2xl shadow-black/25 sm:p-4">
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
          <div id="loop-settings" className="mb-3 grid max-h-[55vh] gap-4 overflow-y-auto border-b border-paper/10 px-1 pb-4 sm:grid-cols-3">
            <div className="flex items-center justify-between sm:col-span-3">
              <p className="font-display text-lg font-semibold text-gold">Settings</p>
              <button
                onClick={() => setShowSettings(false)}
                className="flex min-h-11 items-center gap-1.5 rounded-full bg-paper px-4 text-sm font-semibold text-green"
              >
                <Check className="h-4 w-4" /> Done
              </button>
            </div>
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
            {reciteResult?.mistakes.length === 0 ? (
              <div className="flex items-center gap-3">
                <StarMark className="pop h-9 w-9 shrink-0 text-gold" />
                <div>
                  <p className="font-display text-xl font-semibold text-gold">
                    {final?.status.some((x) => x === "fixed") ? "All put right. MashaAllah!" : "MashaAllah, every word!"}
                  </p>
                  <p className="text-sm text-paper/80">
                    {nextKey
                      ? lastOfSurah
                        ? `You finished ${chapter?.name ?? "the surah"}. On to the next surah.`
                        : "On to the next ayah. Keep reciting."
                      : "You reached the end of the Quran. Saved as memorised."}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <span
                  className={`relative mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                    reciteResult ? "bg-wrong-soft text-wrong" : "bg-gold text-night"
                  } ${recitation.listening ? "mic-pulse" : ""}`}
                >
                  {reciteResult ? <RotateCcw className="relative h-5 w-5" /> : <Mic className="relative h-5 w-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-semibold leading-snug text-gold">
                    {!listens
                      ? "Recite, then tap to check"
                      : ask
                        ? "I could not hear that clearly"
                      : reciteResult
                        ? `${reciteResult.mistakes.length} ${reciteResult.mistakes.length === 1 ? "word" : "words"} to put right`
                        : fix
                          ? player.playing
                            ? "Listen once, then say it"
                            : fix.tries > 0
                              ? "Not yet. Say it once more"
                              : "Say this part again"
                          : recitation.checking
                            ? "Checking what you said…"
                          : recitation.listening
                            ? kids
                              ? "I'm listening. Go!"
                              : "Listening. Recite from memory."
                            : "Starting the microphone…"}
                  </p>
                  {mistakeNote ? (
                    <p className="text-sm text-paper/85">
                      <span className="font-quran text-lg text-wrong-soft" dir="rtl">
                        {mistakeNote.word}
                      </span>{" "}
                      {mistakeNote.why} {reciteResult && !fix ? "Get ready to say that part again." : mistakeNote.tip}
                    </p>
                  ) : null}
                  {listens && recitation.listening && recitation.heard && mistakeNote ? (
                    <p className="truncate text-xs text-paper/60" dir="rtl">
                      <span dir="ltr">Heard: </span>
                      {recitation.heard}
                    </p>
                  ) : mistakeNote ? null : (
                    <p className="truncate text-sm text-paper/75" dir={recitation.heard && !ask ? "rtl" : "ltr"}>
                      {ask
                        ? "Were the marked words right?"
                        : !listens
                        ? "Your browser can't listen, so tap each hidden word after you say it."
                        : recitation.heard || (fix ? "The words hide again. Say them from memory." : "Words appear as you say them. Pause a moment after a word you're unsure of.")}
                    </p>
                  )}
                </div>
                {listens && !reciteResult && !ask && (
                  <p className="shrink-0 pt-1 text-sm tabular-nums text-paper/70">
                    {recitation.next}/{expected.length}
                  </p>
                )}
              </div>
            )}
            {recitation.error && <p className="mt-2 text-sm text-gold-soft">{recitation.error}</p>}
            {recitation.listening && !ask && (
              <button
                type="button"
                onClick={recitation.finishNow}
                className="mt-2 min-h-10 rounded-full border border-paper/30 px-4 text-sm font-semibold hover:bg-paper/10"
              >
                I&apos;ve finished
              </button>
            )}
            {!ask && (fix || (reciteResult && reciteResult.mistakes.length > 0)) && listens && (
              <button type="button" onClick={saidRight} className="mt-2 min-h-10 rounded-full pr-3 text-sm text-paper/80 underline underline-offset-4 hover:text-paper">
                I said it right
              </button>
            )}
            {canEar && vowelled && !reciteResult && !ask && (
              <EarNote ear={ear} on={recitation.engine === "quran" && recitation.listening} />
            )}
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
            <>
              {ask ? (
                <>
                  <button
                    onClick={saidRight}
                    className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-gold px-3 text-sm font-semibold text-night"
                  >
                    <Check className="h-4 w-4" /> Yes, right
                  </button>
                  <button onClick={sayAgain} className="flex min-h-12 items-center gap-2 rounded-full border border-paper/25 px-3 text-sm hover:bg-paper/10">
                    <Mic className="h-4 w-4" /> Say it again
                  </button>
                </>
              ) : reciteResult && reciteResult.mistakes.length > 0 && listens ? (
                <button
                  onClick={() => startFix(reciteResult.mistakes[0])}
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-gold px-3 text-sm font-semibold text-night sm:text-base"
                >
                  <Mic className="h-4 w-4" /> Fix it
                </button>
              ) : (
                <button
                  id="primary-play"
                  onClick={endRecite}
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-paper px-3 font-semibold text-green"
                >
                  <Square className="h-4 w-4" /> Stop
                </button>
              )}
              {!ask && (fix || (reciteResult && reciteResult.mistakes.length > 0)) ? (
                <button
                  onClick={() => {
                    if (!fix && reciteResult) {
                      const ph = phrases[phraseOf(reciteResult.mistakes[0])];
                      const w = ph ? windowFor(ph.from, ph.to) : null;
                      if (w) player.play({ ...w, repeats: 1, gapMs: 0, rate });
                    } else hearFix();
                  }}
                  disabled={!hasTimings}
                  className="flex min-h-12 items-center gap-2 rounded-full border border-paper/25 px-3 text-sm hover:bg-paper/10 disabled:opacity-40"
                >
                  <Headphones className="h-4 w-4" /> Hear it
                </button>
              ) : (
                listens && !reciteResult && !ask && (
                  <button
                    onClick={() => setHints((h) => new Set(h).add(recitation.next + 1))}
                    className="flex min-h-12 items-center gap-2 rounded-full border border-paper/25 px-3 text-sm hover:bg-paper/10"
                  >
                    <Lightbulb className="h-4 w-4" /> Hint
                  </button>
                )
              )}
              {fix && !ask && !recitation.listening && !player.playing && (
                <button
                  onClick={() => recitation.start()}
                  className="flex min-h-12 items-center gap-2 rounded-full border border-paper/25 px-3 text-sm hover:bg-paper/10"
                >
                  <Mic className="h-4 w-4" /> Try
                </button>
              )}
              <button
                onClick={() => nextKey && goTo(nextKey)}
                disabled={!nextKey}
                aria-label={lastOfSurah ? "Next surah" : "Next ayah"}
                className="flex min-h-12 items-center gap-1 rounded-full border border-paper/25 px-3 text-sm hover:bg-paper/10 disabled:opacity-40"
              >
                {lastOfSurah ? "Next surah" : "Next"} <ChevronRight className="h-4 w-4" />
              </button>
            </>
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
              <ModeButton onClick={startRecite} disabled={!verse} tone="plain" icon={Mic} label={kids ? "Say it" : "Recite"} />
            </>
          )}
        </div>
        {player.error && <p className="mt-2 px-2 text-sm text-gold-soft">{player.error}</p>}
      </section>

      {!kids && (
        <div className="space-y-3 pt-2">
          <Nights
            days={progress.days}
            stars={progress.stars}
            review={Object.keys(progress.weak ?? {}).length}
            onReview={() => {
              // The next ayah to review after this one, else the first.
              const keys = Object.keys(progress.weak ?? {}).sort((x, y) => {
                const [a1, b1] = x.split(":").map(Number);
                const [a2, b2] = y.split(":").map(Number);
                return a1 - a2 || b1 - b2;
              });
              const [c0, v0] = verseKey.split(":").map(Number);
              const after = keys.find((k) => {
                const [c, v] = k.split(":").map(Number);
                return c > c0 || (c === c0 && v > v0);
              });
              goTo(after ?? keys[0]);
            }}
          />
          <a
            href="/circles"
            className="flex items-center gap-3 rounded-2xl bg-paper/70 px-4 py-3 ring-1 ring-green/10 hover:ring-gold"
          >
            <Users className="h-5 w-5 shrink-0 text-gold" />
            <span className="flex-1 text-sm text-ink">
              <b className="text-green">Memorise with others.</b> Start a circle for your family, halaqah or class: one
              ayah a week, and see who has learned it.
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
          </a>
          <SignInNudge />
        </div>
      )}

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

// What the Quran listener is doing, and the button to get it the first time.
function EarNote({ ear, on }: { ear: ReturnType<typeof useEar>; on: boolean }) {
  const toggle = (label: string, value: boolean) => (
    <button type="button" onClick={() => setEarOn(value)} className="min-h-9 font-semibold text-gold underline underline-offset-4">
      {label}
    </button>
  );
  if (ear.status === "ready" && !ear.on)
    return <p className="mt-2 text-xs text-paper/65">Letter and vowel check is off. {toggle("Turn it on for the next try", true)}</p>;
  if (on)
    return (
      <p className="mt-2 text-xs leading-relaxed text-paper/65">
        Letter and vowel check on. Recite slowly and clearly, then pause: words show when you stop. It does not judge tajweed.{" "}
        {toggle("Turn off", false)}
      </p>
    );
  if (ear.status === "ready") return <p className="mt-2 text-xs text-paper/65">Letter and vowel check ready. It starts on your next try.</p>;
  if (ear.status === "loading")
    return (
      <div className="mt-2">
        <p className="text-xs text-paper/70">
          Getting the Quran listener… {ear.mb} of {ear.totalMb} MB. Keep reciting meanwhile.
        </p>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-paper/15">
          <div className="h-full rounded-full bg-gold transition-[width]" style={{ width: `${ear.percent}%` }} />
        </div>
      </div>
    );
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-paper/70">
      <span>
        {ear.status === "error"
          ? "Could not get the Quran listener. Check the connection."
          : "Want your letters and vowels (i'rab) checked too? Get the Quran listener. It runs on your phone."}
      </span>
      <button
        type="button"
        onClick={() => {
          setEarOn(true);
          loadEar().catch(() => {});
        }}
        className="rounded-full border border-gold/50 px-3 py-1 font-semibold text-gold hover:bg-gold/10"
      >
        {ear.status === "error" ? "Try again" : `Get it (${ear.totalMb} MB, once)`}
      </button>
    </div>
  );
}
