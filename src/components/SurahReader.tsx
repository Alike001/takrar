"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, GraduationCap, Languages, LocateFixed, Mic2, Pause, Play, X } from "lucide-react";
import type { Chapter, Reciter, SurahPayload } from "@/lib/types";
import { useLoopPlayer } from "@/lib/useLoopPlayer";
import { langOf } from "@/lib/languages";
import { loadPrefs, loadProgress, savePrefs, saveProgress, today } from "@/lib/store";
import AyahPicker from "./AyahPicker";
import { track } from "@/lib/sync";
import SignInNudge from "./SignInNudge";

const LAST_READ = "takrar:read"; // the last ayah read, to open where the reader stopped
const arabicDigits = (n: number) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);

// Surahs fetched this visit, kept in memory only.
const surahCache = new Map<string, Promise<SurahPayload>>();
function loadSurah(ch: number, reciter: number, lang: string) {
  const url = `/api/surah?ch=${ch}&reciter=${reciter}&lang=${lang}`;
  let p = surahCache.get(url);
  if (!p) {
    p = fetch(url).then(async (r) => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Could not load this surah.");
      return d as SurahPayload;
    });
    p.catch(() => surahCache.delete(url));
    surahCache.set(url, p);
  }
  return p;
}

export default function SurahReader({ startKey }: { startKey: string | null }) {
  const [prefs, setPrefs] = useState(loadPrefs);
  const { reciter, lang, sound } = prefs;
  const language = langOf(lang);
  const [meaning, setMeaning] = useState(() => {
    try {
      return localStorage.getItem("takrar:read-meaning") !== "0";
    } catch {
      return true;
    }
  });
  const [target, setTarget] = useState(() => {
    const k = startKey ?? (typeof localStorage !== "undefined" ? localStorage.getItem(LAST_READ) : null) ?? "18:1";
    return /^\d{1,3}:\d{1,3}$/.test(k) ? k : "18:1";
  });
  const chapterNo = Number(target.split(":")[0]);

  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [surah, setSurah] = useState<SurahPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const [menu, setMenu] = useState<string | null>(null); // ayah whose actions are open
  const [follow, setFollow] = useState(true);
  const [current, setCurrent] = useState<string | null>(null); // ayah to play from
  const [attempt, setAttempt] = useState(0);
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const player = useLoopPlayer(surah?.audioUrl ?? null);
  // The surah files start at ayah 1, so the bismillah is played first from
  // the same reciter's Al-Fatihah, as a reciter starts a surah.
  const basmalaAudio = useRef<HTMLAudioElement | null>(null);
  const [basmala, setBasmala] = useState(false);
  const showBasmala = chapterNo !== 1 && chapterNo !== 9;

  useEffect(() => savePrefs(prefs), [prefs]);
  useEffect(() => {
    fetch("/api/chapters").then((r) => r.json()).then((d) => Array.isArray(d) && setChapters(d));
    fetch("/api/reciters")
      .then((r) => r.json())
      .then((d: Reciter[]) => {
        if (!Array.isArray(d)) return;
        setReciters(d);
        setPrefs((p) => (d.some((r) => r.id === p.reciter) ? p : { ...p, reciter: 7 }));
      });
    return () => basmalaAudio.current?.pause();
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadSurah(chapterNo, reciter, lang)
      .then((d) => {
        if (cancelled) return;
        setError(null);
        setSurah(d);
        if (chapterNo < 114) loadSurah(chapterNo + 1, reciter, lang).catch(() => {});
        if (chapterNo !== 1) loadSurah(1, d.reciterUsed, lang).catch(() => {});
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [chapterNo, reciter, lang, attempt]);

  // Open at the ayah asked for (or where the reader stopped last time).
  const scrolledFor = useRef<string | null>(null);
  useEffect(() => {
    if (!surah || surah.chapter !== chapterNo || scrolledFor.current === target) return;
    scrolledFor.current = target;
    const el = document.getElementById(`a-${target}`);
    if (el && !target.endsWith(":1")) el.scrollIntoView({ block: "center" });
    else window.scrollTo({ top: 0 });
  }, [surah, target, chapterNo]);

  const chapter = chapters.find((c) => c.id === chapterNo);
  const verses = useMemo(() => (surah && surah.chapter === chapterNo ? surah.verses : []), [surah, chapterNo]);

  // Where the reciter is: the ayah, and the word inside it.
  const live = useMemo(() => {
    const t = player.positionMs;
    if (t === null) return null;
    const v = verses.find((x) => t >= x.from && t < x.to);
    if (!v) return null;
    const w = v.segments.find((s) => t >= s[1] && t < s[2])?.[0] ?? null;
    return { key: v.key, word: w };
  }, [player.positionMs, verses]);

  // Each ayah heard counts as read on Quran.com, for a signed-in reader.
  const liveKey = live?.key ?? null;
  useEffect(() => {
    if (!liveKey) return;
    const v = verses.find((x) => x.key === liveKey);
    if (v) track(v.key, Math.max(1, (v.to - v.from) / 1000));
  }, [liveKey, verses]);

  // Remember the ayah being recited, to open there next time.
  useEffect(() => {
    if (!live) return;
    try {
      localStorage.setItem(LAST_READ, live.key);
    } catch {}
  }, [live]);

  // Follow the reciter down the page, the way a finger follows the lines.
  const autoScrolling = useRef(0);
  useEffect(() => {
    if (!live || !follow) return;
    const el =
      (live.word && document.getElementById(`w-${live.key}-${live.word}`)) || document.getElementById(`a-${live.key}`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const top = 90;
    const bottom = window.innerHeight - 200;
    if (r.top < top || r.bottom > bottom) {
      autoScrolling.current = Date.now();
      window.scrollBy({ top: r.top - window.innerHeight * 0.3, behavior: "smooth" });
    }
  }, [live, follow]);

  // Scrolling by hand while it plays stops the following, until asked again.
  useEffect(() => {
    if (!player.playing) return;
    const off = () => Date.now() - autoScrolling.current > 900 && setFollow(false);
    window.addEventListener("wheel", off, { passive: true });
    window.addEventListener("touchmove", off, { passive: true });
    return () => {
      window.removeEventListener("wheel", off);
      window.removeEventListener("touchmove", off);
    };
  }, [player.playing]);

  const nextChapter = chapters.find((c) => c.id === chapterNo + 1);
  const stopBasmala = () => {
    const a = basmalaAudio.current;
    basmalaAudio.current = null;
    if (a) {
      a.onended = a.ontimeupdate = null;
      a.pause();
    }
    setBasmala(false);
  };

  const playFrom = (key: string) => {
    const i = verses.findIndex((v) => v.key === key);
    if (i < 0) return;
    const last = verses[verses.length - 1];
    setMenu(null);
    setFollow(true);
    setCurrent(key);
    stopBasmala();
    const surahAudio = () => player.play({ startMs: verses[i].from, endMs: last.to, repeats: 1, gapMs: 0, rate: 1 });
    if (i === 0 && showBasmala && surah) {
      setBasmala(true);
      loadSurah(1, surah.reciterUsed, lang)
        .then((f) => {
          const b = f.verses[0];
          const a = new Audio(`${f.audioUrl}#t=${b.from / 1000}`);
          basmalaAudio.current = a;
          const done = () => {
            if (basmalaAudio.current !== a) return;
            stopBasmala();
            surahAudio();
          };
          a.ontimeupdate = () => a.currentTime * 1000 >= b.to - 80 && done();
          a.onended = done;
          return a.play();
        })
        .catch(() => {
          setBasmala(false);
          surahAudio();
        });
    } else surahAudio();
    // Reading counts as a day with the Quran in the 30 nights.
    const p = loadProgress();
    if (!p.days.includes(today())) saveProgress({ ...p, days: [...p.days, today()].slice(-400) });
  };

  const goToSurah = (ch: number, key?: string) => {
    player.stop();
    stopBasmala();
    setMenu(null);
    setCurrent(null);
    setTarget(key ?? `${ch}:1`);
  };

  const toggle = () => {
    if (basmala) return stopBasmala();
    if (player.playing) {
      if (live) setCurrent(live.key);
      return player.stop();
    }
    playFrom(current ?? verses[0]?.key ?? `${chapterNo}:1`);
  };

  const playing = player.playing || basmala;

  return (
    <div className="pb-40 sm:pb-32">
      {/* Which surah: one button opens search, arrows go to the surah before or after */}
      <div className="flex items-center gap-2">
        <button
          aria-label="Previous surah"
          disabled={chapterNo <= 1}
          onClick={() => goToSurah(chapterNo - 1)}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-green hover:bg-green-soft disabled:opacity-30"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <button
          onClick={() => setPicker(true)}
          aria-haspopup="dialog"
          className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-2 rounded-2xl bg-paper px-4 text-left ring-1 ring-green/15 hover:ring-gold"
        >
          <span className="min-w-0">
            <span className="block truncate font-display text-lg font-semibold text-green">
              {chapter?.name ?? "Surah"} <span className="font-sans text-base font-normal text-muted">{chapterNo}</span>
            </span>
            <span className="block truncate text-xs text-muted">
              {chapter ? `${chapter.meaning} · ${chapter.verses} ayat · pages ${chapter.pages[0]}–${chapter.pages[1]}` : "Loading…"}
            </span>
          </span>
          <ChevronDown className="h-5 w-5 shrink-0 text-muted" />
        </button>
        <button
          aria-label="Next surah"
          disabled={chapterNo >= 114}
          onClick={() => goToSurah(chapterNo + 1)}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-green hover:bg-green-soft disabled:opacity-30"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <Toggle
          on={meaning}
          onClick={() => {
            setMeaning((m) => {
              try {
                localStorage.setItem("takrar:read-meaning", m ? "0" : "1");
              } catch {}
              return !m;
            });
          }}
        >
          <Languages className="h-4 w-4" /> Meaning
        </Toggle>
        <Toggle on={sound} onClick={() => setPrefs((p) => ({ ...p, sound: !p.sound }))}>
          <span aria-hidden="true" className="text-xs">abc</span> Pronounce
        </Toggle>
        <label className="flex min-h-11 max-w-full items-center gap-1.5 rounded-full pl-4 pr-2 text-sm font-semibold text-green ring-1 ring-green/15 focus-within:ring-gold hover:ring-gold">
          <Mic2 className="h-4 w-4 shrink-0" />
          <span className="sr-only">Reciter</span>
          <select
            value={reciter}
            onChange={(e) => {
              player.stop();
              stopBasmala();
              if (live) setCurrent(live.key);
              setPrefs((p) => ({ ...p, reciter: Number(e.target.value) }));
            }}
            className="min-h-10 max-w-52 truncate bg-transparent pr-1 focus:outline-none"
          >
            {reciters.length === 0 && <option value={reciter}>Mishari Rashid al-Afasy</option>}
            {reciters.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
                {r.style && r.style !== "Murattal" ? ` (${r.style})` : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* The page: an illuminated surah heading, then the ayat */}
      <article className="frame-illuminated mt-4 rounded-[28px] bg-paper px-4 py-6 shadow-sm sm:px-10 sm:py-10">
        <header className="mx-auto mb-6 max-w-md text-center">
          {/* Surah title between two gold rules, as in a printed mushaf */}
          <div className="flex items-center justify-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold" />
            <span className="text-lg text-gold">۞</span>
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold" />
          </div>
          <h2 className="quran my-1 text-4xl leading-[1.8] text-green sm:text-5xl">{chapter ? `سُورَةُ ${chapter.arabic}` : "…"}</h2>
          <div className="flex items-center justify-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold" />
            <span className="h-1.5 w-1.5 rotate-45 bg-gold" />
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold" />
          </div>
          <p className="mt-2 text-sm text-muted">
            {chapter ? `${chapter.name} · ${chapter.meaning}` : ""}
          </p>
          {showBasmala && (
            <p
              className={`quran mt-4 rounded-2xl text-3xl leading-loose transition-colors sm:text-4xl ${
                basmala ? "bg-gold-soft/60 text-green" : "text-green"
              }`}
            >
              بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
            </p>
          )}
        </header>

        {error && (
          <div className="py-10 text-center">
            <p className="text-wrong">{error}</p>
            <button onClick={() => setAttempt((n) => n + 1)} className="mt-3 min-h-11 rounded-full bg-green px-5 text-paper">
              Try again
            </button>
          </div>
        )}
        {!verses.length && !error && (
          <div className="space-y-4" aria-label="Loading the surah">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-2xl bg-green-soft" />
            ))}
          </div>
        )}

        <div
          className={meaning ? "space-y-2" : "quran text-justify text-[1.9rem] leading-[2.4] [text-align-last:center] sm:text-[2.2rem]"}
          dir="rtl"
        >
          {verses.map((v, vi) => {
            const here = live?.key === v.key || (!live && current === v.key);
            // While the reciter plays, the other ayat step back so the eye stays on one.
            const dim = player.playing && live && live.key !== v.key ? "opacity-40" : "";
            const newPage = vi > 0 && verses[vi - 1].page !== v.page;
            const divider = newPage && (
              <span dir="ltr" className="my-3 flex items-center gap-3 font-sans text-xs font-medium text-muted" aria-hidden="true">
                <span className="h-px flex-1 bg-gold/40" />
                page {v.page}
                {verses[vi - 1].juz !== v.juz ? ` · juz ${v.juz}` : ""}
                <span className="h-px flex-1 bg-gold/40" />
              </span>
            );
            const arabic = (
              <>
                {v.words.map((w) => {
                  const on = live?.key === v.key && live.word === w.position;
                  return (
                    <span
                      key={w.position}
                      id={`w-${v.key}-${w.position}`}
                      className={`inline-flex flex-col items-center rounded-xl px-0.5 align-top transition-colors duration-150 ${
                        on ? "bg-gold text-paper" : ""
                      }`}
                    >
                      <span>{w.text}</span>
                      {sound && w.sound && (
                        <span dir="ltr" className={`-mt-2 pb-1 font-sans text-xs italic leading-tight ${on ? "text-paper" : "text-green/80"}`}>
                          {w.sound}
                        </span>
                      )}
                    </span>
                  );
                })}{" "}
                <span className="ayah-mark" aria-label={`ayah ${v.number}`}>
                  {arabicDigits(v.number)}
                </span>{" "}
              </>
            );
            const actions = menu === v.key && (
              <span
                dir="ltr"
                className="sheet mx-auto my-2 flex w-fit flex-wrap items-center justify-center gap-2 rounded-2xl bg-green p-2 font-sans text-sm text-paper shadow-lg"
              >
                <button onClick={() => playFrom(v.key)} className="flex min-h-10 items-center gap-1.5 rounded-full bg-gold px-3 font-semibold text-night">
                  <Play className="h-4 w-4" /> Play from here
                </button>
                <Link
                  href={`/loop?v=${v.key}&r=${reciter}`}
                  className="flex min-h-10 items-center gap-1.5 rounded-full bg-paper/10 px-3 font-semibold hover:bg-paper/20"
                >
                  <GraduationCap className="h-4 w-4" /> Memorise this ayah
                </Link>
                <button onClick={() => setMenu(null)} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-paper/10">
                  <X className="h-4 w-4" />
                </button>
              </span>
            );
            return meaning ? (
              <section
                key={v.key}
                id={`a-${v.key}`}
                className={`scroll-mt-28 rounded-3xl px-2 py-3 transition-[opacity,background-color] duration-500 sm:px-4 ${here ? "bg-gold-soft/50" : ""} ${dim}`}
              >
                {divider}
                <button
                  onClick={() => setMenu(menu === v.key ? null : v.key)}
                  className="quran block w-full text-right text-[1.75rem] leading-[2.3] text-ink sm:text-[2rem]"
                  aria-label={`Ayah ${v.number}: actions`}
                >
                  {arabic}
                </button>
                {actions}
                <p dir={language.rtl ? "rtl" : "ltr"} lang={language.code} className="mt-1 font-sans text-sm leading-relaxed text-muted">
                  <span className="mr-1 font-semibold text-gold">{v.number}.</span>
                  {v.translation}
                </p>
              </section>
            ) : (
              <span key={v.key} id={`a-${v.key}`} className={`scroll-mt-28 transition-opacity duration-500 ${dim}`}>
                {divider && <span className="block">{divider}</span>}
                <span role="button" tabIndex={0} onClick={() => setMenu(menu === v.key ? null : v.key)} className="cursor-pointer">
                  {arabic}
                </span>
                {actions && <span className="block">{actions}</span>}
              </span>
            );
          })}
        </div>

        {verses.length > 0 && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 border-t border-gold/30 pt-6 text-center">
            <p className="w-full text-sm text-muted">
              End of {chapter?.name ?? "the surah"}. صَدَقَ ٱللَّهُ ٱلْعَظِيمُ
            </p>
            {nextChapter && (
              <button
                onClick={() => goToSurah(nextChapter.id)}
                className="flex min-h-12 items-center gap-2 rounded-full bg-green px-5 font-semibold text-paper"
              >
                Next: {nextChapter.name} <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </article>

      <div className="mt-4">
        <SignInNudge back="/read" />
      </div>
      <p className="mt-4 text-center text-xs text-muted">Quran text, translation and recitation from the Quran Foundation.</p>

      {/* Player: thumb-reach, always the same place */}
      <div className="fixed inset-x-0 bottom-[84px] z-20 px-3 sm:bottom-3">
        <div className="pattern-night mx-auto flex max-w-xl items-center gap-2 rounded-[28px] p-2.5 text-paper shadow-2xl shadow-black/25">
          <button
            id="read-play"
            onClick={toggle}
            disabled={!verses.length}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-gold px-4 font-semibold text-night disabled:opacity-40"
          >
            {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            {playing
              ? player.loading && !basmala
                ? "Loading…"
                : "Pause"
              : current && current !== verses[0]?.key
                ? `Play from ayah ${current.split(":")[1]}`
                : "Play the surah"}
          </button>
          {player.playing && !follow && (
            <button
              onClick={() => setFollow(true)}
              className="flex min-h-12 items-center gap-1.5 rounded-full border border-paper/25 px-3 text-sm hover:bg-paper/10"
            >
              <LocateFixed className="h-4 w-4" /> Follow
            </button>
          )}
          <span className="hidden px-2 text-sm text-paper/70 sm:block">
            {live ? `Ayah ${live.key.split(":")[1]} of ${verses.length}` : `${verses.length || "…"} ayat`}
          </span>
        </div>
        {player.error && <p className="mt-2 text-center text-sm text-wrong">{player.error}</p>}
      </div>

      {picker && (
        <AyahPicker
          chapters={chapters}
          kids={false}
          onPick={(key) => {
            setPicker(false);
            goToSurah(Number(key.split(":")[0]), key);
          }}
          onClose={() => setPicker(false)}
        />
      )}
    </div>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 transition-colors ${
        on ? "bg-gold text-night ring-gold" : "text-green ring-green/15 hover:ring-gold"
      }`}
    >
      {children}
    </button>
  );
}
