"use client";

import Link from "next/link";
import { Pause, Play, X } from "lucide-react";
import { surahAudio, useSurahAudio } from "@/lib/surahAudio";

// The surah playing from Read, shown on every other page so it can be
// paused, carried on or reopened without going back to find it.
export default function NowPlayingBar() {
  const a = useSurahAudio();
  if (!a.chapter || (!a.playing && !a.resumeKey)) return null;
  const key = a.key ?? a.resumeKey;
  const ayah = key?.split(":")[1];
  return (
    <div className="border-t border-green/10 bg-green text-paper">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-3 py-1.5 sm:px-6">
        <button
          onClick={() => (a.playing ? surahAudio.pause() : surahAudio.resume())}
          aria-label={a.playing ? "Pause" : "Play"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold text-night"
        >
          {a.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <Link href={`/read?v=${key}`} className="min-w-0 flex-1 truncate text-sm">
          <span className="font-semibold">{a.name}</span>
          <span className="text-paper/70">
            {" · "}
            {a.basmala ? "Bismillah" : `ayah ${ayah} of ${a.total}`}
            {a.playing ? "" : " · paused"}
          </span>
        </Link>
        <Link href={`/read?v=${key}`} className="hidden min-h-9 items-center rounded-full px-3 text-sm font-semibold text-gold hover:bg-paper/10 sm:flex">
          Open
        </Link>
        <button onClick={() => surahAudio.stop()} aria-label="Close the player" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-paper/10">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
