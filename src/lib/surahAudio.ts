"use client";

import { useSyncExternalStore } from "react";
import type { SurahPayload } from "./types";
import { track } from "./sync";
import { loadProgress, saveProgress, today } from "./store";

// One reader for the whole app. A surah keeps playing while the reader moves
// to Circles or the Mushaf, and a pause remembers the ayah to go on from.

const LAST_READ = "takrar:read";

// Surahs fetched this visit, kept in memory only.
const surahCache = new Map<string, Promise<SurahPayload>>();
export function loadSurah(ch: number, reciter: number, lang: string) {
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

export type NowPlaying = {
  chapter: number | null;
  name: string;
  total: number;
  playing: boolean;
  loading: boolean;
  basmala: boolean;
  positionMs: number | null;
  key: string | null; // the ayah being recited
  word: number | null;
  resumeKey: string | null; // where a pause stopped
  error: string | null;
};

const IDLE: NowPlaying = {
  chapter: null,
  name: "",
  total: 0,
  playing: false,
  loading: false,
  basmala: false,
  positionMs: null,
  key: null,
  word: null,
  resumeKey: null,
  error: null,
};

let state = IDLE;
const listeners = new Set<() => void>();
function set(patch: Partial<NowPlaying>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

let audio: HTMLAudioElement | null = null;
let bism: HTMLAudioElement | null = null;
let surah: SurahPayload | null = null;
let frame: number | null = null;
let run = 0;
let lastTracked: string | null = null;
let lastLang = "en";
let resumeMs: number | null = null; // the exact moment a pause stopped

function stopFrames() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
}

function stopBasmala() {
  if (bism) {
    bism.pause();
    bism.removeAttribute("src");
  }
  bism = null;
}

// The ayah and word at a moment of the surah's audio.
function locate(ms: number) {
  const v = surah?.verses.find((x) => ms >= x.from && ms < x.to);
  if (!v) return { key: null, word: null };
  return { key: v.key, word: v.segments.find((s) => ms >= s[1] && ms < s[2])?.[0] ?? null };
}

function watch(myRun: number) {
  if (myRun !== run || !audio || !surah) return;
  const ms = audio.currentTime * 1000;
  const last = surah.verses[surah.verses.length - 1];
  if (ms >= last.to - 40 || audio.ended) {
    audio.pause();
    stopFrames();
    set({ playing: false, positionMs: null, key: null, word: null, resumeKey: null });
    mediaState("paused");
    return;
  }
  const { key, word } = locate(ms);
  if (key && key !== lastTracked) {
    lastTracked = key;
    const v = surah.verses.find((x) => x.key === key)!;
    track(key, Math.max(1, (v.to - v.from) / 1000));
    try {
      localStorage.setItem(LAST_READ, key);
    } catch {}
    mediaMeta(key);
  }
  if (ms !== state.positionMs) set({ positionMs: ms, key: key ?? state.key, word });
  frame = requestAnimationFrame(() => watch(myRun));
}

async function playSurah(myRun: number, fromMs: number) {
  if (!surah || myRun !== run) return;
  if (!audio || audio.dataset.src !== surah.audioUrl) {
    audio?.pause();
    audio = new Audio(surah.audioUrl);
    audio.dataset.src = surah.audioUrl;
    audio.preload = "auto";
  }
  set({ loading: true, basmala: false });
  audio.currentTime = fromMs / 1000;
  try {
    await audio.play();
  } catch {
    // An interrupted start can reject even though the audio goes on playing.
    if (myRun === run && audio.paused) {
      set({ playing: false, loading: false, error: "Tap play again: the browser blocked the audio." });
      return;
    }
  }
  if (myRun !== run) return audio.pause();
  set({ loading: false });
  mediaState("playing");
  watch(myRun);
}

// The bismillah from the same reciter's Al-Fatihah. It stops at the earliest
// of: its last word's end, the ayah's end, and where "Al-hamdu lillah"
// starts, since some reciters' timings run one into the other. The stop is
// written into the address too (#t=start,end), so the browser itself stops
// there even when the tab is in the background and timers are slowed.
async function playBasmala(myRun: number, reciter: number, lang: string) {
  const f = await loadSurah(1, reciter, lang);
  if (myRun !== run) return;
  const v = f.verses[0];
  const next = f.verses[1];
  const ends = [v.to];
  if (v.segments.length) ends.push(Math.max(...v.segments.map((s) => s[2])));
  if (next) ends.push(next.from, ...(next.segments.length ? [Math.min(...next.segments.map((s) => s[1]))] : []));
  const end = Math.max(v.from + 1500, Math.min(...ends.filter((x) => x > v.from)) - 40);
  await new Promise<void>((resolve) => {
    const a = new Audio(`${f.audioUrl}#t=${v.from / 1000},${end / 1000}`);
    bism = a;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearInterval(timer);
      stopBasmala();
      resolve();
    };
    const check = () => {
      if (bism !== a || myRun !== run) return finish();
      const ms = a.currentTime * 1000;
      if (ms >= end || a.ended || (a.paused && ms >= end - 300)) return finish();
      const left = end - ms;
      if (left < 150) a.volume = Math.max(0, left / 150);
    };
    const timer = setInterval(check, 30);
    a.ontimeupdate = check;
    a.onpause = check;
    a.onended = finish;
    a.onerror = finish;
    a.play().catch(finish);
  });
}

export const surahAudio = {
  // Play a surah from one of its ayat. From the first ayah (not Al-Fatihah or
  // At-Tawbah) the reciter's bismillah comes first.
  async start(payload: SurahPayload, name: string, key: string, lang: string, atMs?: number) {
    const i = payload.verses.findIndex((v) => v.key === key);
    if (i < 0) return;
    run += 1;
    lastLang = lang;
    const myRun = run;
    stopFrames();
    stopBasmala();
    audio?.pause();
    surah = payload;
    lastTracked = null;
    const withBasmala = atMs === undefined && i === 0 && payload.chapter !== 1 && payload.chapter !== 9;
    resumeMs = null;
    set({
      chapter: payload.chapter,
      name,
      total: payload.verses.length,
      playing: true,
      loading: !withBasmala,
      basmala: withBasmala,
      key,
      word: null,
      positionMs: null,
      resumeKey: key,
      error: null,
    });
    mediaMeta(key);
    // Reading counts as a day with the Quran in the 30 nights.
    const p = loadProgress();
    if (!p.days.includes(today())) saveProgress({ ...p, days: [...p.days, today()].slice(-400) });
    if (withBasmala) await playBasmala(myRun, payload.reciterUsed, lang).catch(() => {});
    await playSurah(myRun, atMs ?? payload.verses[i].from);
  },
  pause() {
    if (!state.playing) return;
    run += 1;
    stopFrames();
    stopBasmala();
    // Keep the exact place (a second back, to catch the word again).
    resumeMs = audio && !state.basmala ? Math.max(0, audio.currentTime * 1000 - 800) : null;
    audio?.pause();
    set({ playing: false, loading: false, basmala: false, positionMs: null, resumeKey: state.key ?? state.resumeKey });
    mediaState("paused");
  },
  // Go on from where it was paused.
  resume() {
    if (surah && state.resumeKey) void this.start(surah, state.name, state.resumeKey, lastLang, resumeMs ?? undefined);
  },
  stop() {
    this.pause();
    set({ ...IDLE });
    surah = null;
  },
};

// Other audio in the app (a phrase loop) pauses the reader first.
export function pauseSurahAudio() {
  surahAudio.pause();
}

// Lock-screen and headphone controls.
function mediaMeta(key: string) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: `${state.name} · ayah ${key.split(":")[1]}`,
    artist: "Takrar",
  });
  navigator.mediaSession.setActionHandler("pause", () => surahAudio.pause());
  navigator.mediaSession.setActionHandler("play", () => surahAudio.resume());
}
function mediaState(s: "playing" | "paused") {
  if (typeof navigator !== "undefined" && "mediaSession" in navigator) navigator.mediaSession.playbackState = s;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
export function useSurahAudio() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => IDLE,
  );
}
