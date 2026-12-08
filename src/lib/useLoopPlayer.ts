"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type LoopSettings = {
  startMs: number;
  endMs: number;
  repeats: number; // Infinity loops until stopped
  gapMs: number;
  rate: number;
};

// Audio files are whole surahs, so a phrase is a time window inside the file.
// We watch the playhead every animation frame (timeupdate fires too rarely to
// stop cleanly at the end of a word).
export function useLoopPlayer(audioUrl: string | null) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const gapRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runRef = useRef(0); // invalidates an old loop when a new one starts

  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [round, setRound] = useState(0);
  const [positionMs, setPositionMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clearTimers = () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    if (gapRef.current !== null) clearTimeout(gapRef.current);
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
    audio.preload = "metadata";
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
      stop();
      const run = runRef.current;
      setError(null);
      setPlaying(true);
      audio.playbackRate = settings.rate;

      let done = 0;
      setRound(1);

      const startRound = async () => {
        if (run !== runRef.current) return;
        setLoading(true);
        audio.currentTime = settings.startMs / 1000;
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
        watch();
      };

      const watch = () => {
        if (run !== runRef.current) return;
        const now = audio.currentTime * 1000;
        setPositionMs(now);
        if (now >= settings.endMs) {
          audio.pause();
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
      };

      await startRound();
    },
    [stop],
  );

  return { play, stop, playing, loading, round, positionMs, error };
}
