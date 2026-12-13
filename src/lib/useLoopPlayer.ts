"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pauseSurahAudio } from "./surahAudio";

export type LoopSettings = {
  startMs: number;
  endMs: number;
  repeats: number; // Infinity loops until stopped
  gapMs: number;
  rate: number;
};

// A frame is ~16ms and the audio output runs a little ahead of currentTime,
// so stop slightly early rather than let the next word slip through.
const STOP_EARLY_MS = 45;
const FADE_MS = 90;

// Audio files are whole surahs, so a phrase is a time window inside the file.
// We watch the playhead every animation frame (timeupdate fires too rarely to
// stop cleanly at the end of a word).
export function useLoopPlayer(audioUrl: string | null) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const gapRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backupRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const runRef = useRef(0); // invalidates an old loop when a new one starts

  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [round, setRound] = useState(0);
  const [positionMs, setPositionMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clearTimers = () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    if (gapRef.current !== null) clearTimeout(gapRef.current);
    clearTimeout(backupRef.current);
    frameRef.current = null;
    gapRef.current = null;
  };

  const stop = useCallback(() => {
    runRef.current += 1;
    clearTimers();
    audioRef.current?.pause();
    setPlaying(false);
    setLoading(false);
    setPositionMs(null);
  }, []);

  useEffect(() => {
    if (!audioUrl) return;
    const audio = new Audio();
    audio.preload = "auto";
    audio.crossOrigin = "anonymous";
    audio.src = audioUrl;
    audioRef.current = audio;
    return () => {
      runRef.current += 1;
      clearTimers();
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
      setPlaying(false);
      setPositionMs(null);
    };
  }, [audioUrl]);

  const play = useCallback(
    async (settings: LoopSettings, onDone?: () => void) => {
      const audio = audioRef.current;
      if (!audio) return;
      pauseSurahAudio(); // a surah playing in the background gives way
      stop();
      const run = runRef.current;
      setError(null);
      setPlaying(true);
      audio.playbackRate = settings.rate;

      let done = 0;
      setRound(1);
      const stopAt = settings.endMs - STOP_EARLY_MS * settings.rate;

      // Move the playhead and wait until the browser has really got there,
      // otherwise it can play a moment of the old position first.
      const seekTo = (ms: number) =>
        new Promise<void>((resolve) => {
          const target = ms / 1000;
          if (Math.abs(audio.currentTime - target) < 0.01 && audio.readyState >= 3) return resolve();
          const finish = () => {
            audio.removeEventListener("seeked", finish);
            clearTimeout(timer);
            resolve();
          };
          const timer = setTimeout(finish, 2500);
          audio.addEventListener("seeked", finish);
          audio.currentTime = target;
        });

      // Where the playhead was, and since when, to notice audio that stopped
      // by itself at the very end of the file (the last ayah of a surah).
      let last = { at: -1, since: Date.now() };
      const startRound = async () => {
        if (run !== runRef.current) return;
        setLoading(true);
        audio.volume = 1;
        await seekTo(settings.startMs);
        if (run !== runRef.current) return;
        try {
          await audio.play();
        } catch {
          if (run === runRef.current) {
            setError("Tap play again: the browser blocked the audio.");
            setPlaying(false);
            setLoading(false);
          }
          return;
        }
        setLoading(false);
        last = { at: -1, since: Date.now() };
        watch();
      };

      const watch = () => {
        // One check at a time, whichever of the two timers fires first.
        if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
        clearTimeout(backupRef.current);
        if (run !== runRef.current) return;
        const now = audio.currentTime * 1000;
        if (now !== last.at) last = { at: now, since: Date.now() };
        const stuckAtEnd = now >= settings.endMs - 600 * settings.rate && Date.now() - last.since > 1000;
        setPositionMs(now);
        // Fade the last few milliseconds so the cut is soft (ignored on iOS,
        // where the early stop alone keeps the next word out).
        const left = stopAt - now;
        if (left < FADE_MS) audio.volume = Math.max(0, Math.min(1, left / FADE_MS));
        if (now >= stopAt || audio.ended || stuckAtEnd) {
          audio.pause();
          audio.volume = 1;
          done += 1;
          if (done >= settings.repeats) {
            setPlaying(false);
            setPositionMs(null);
            onDone?.();
            return;
          }
          setRound(done + 1);
          setPositionMs(null);
          gapRef.current = setTimeout(startRound, settings.gapMs);
          return;
        }
        frameRef.current = requestAnimationFrame(watch);
        // Animation frames stop in a background tab; keep checking anyway.
        backupRef.current = setTimeout(watch, 250);
      };

      await startRound();
    },
    [stop],
  );

  return { play, stop, playing, loading, round, positionMs, error };
}
