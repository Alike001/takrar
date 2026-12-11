"use client";

import { useState } from "react";
import { ChevronDown, Target } from "lucide-react";
import type { Chapter } from "@/lib/types";

// Ayahs where the reader slipped while reciting. Each one stays here until it
// is recited clean, so the words that need care come back to them.
export default function WeakSpots({
  weak,
  chapters,
  current,
  onPick,
}: {
  weak: Record<string, number[]>;
  chapters: Chapter[];
  current: string;
  onPick: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const keys = Object.keys(weak).filter((k) => weak[k]?.length);
  if (!keys.length) return null;
  const words = keys.reduce((n, k) => n + weak[k].length, 0);

  return (
    <div className="rounded-2xl bg-wrong-soft/60 ring-1 ring-wrong/15">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-12 w-full items-center gap-3 px-4 text-left"
      >
        <Target className="h-5 w-5 shrink-0 text-wrong" />
        <span className="flex-1 text-sm">
          <span className="font-semibold text-wrong">
            {keys.length} {keys.length === 1 ? "ayah" : "ayat"} to review
          </span>
          <span className="text-muted">
            {" "}· {words} {words === 1 ? "word" : "words"} you slipped on while reciting
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-wrong/10 px-4 pb-3 pt-2">
          <p className="mb-2 text-xs text-muted">
            Recite one again. Its tricky words are outlined, and it leaves this list once you recite it clean.
          </p>
          <ul className="flex flex-wrap gap-2">
            {keys.map((k) => {
              const ch = chapters.find((c) => c.id === Number(k.split(":")[0]));
              return (
                <li key={k}>
                  <button
                    onClick={() => {
                      onPick(k);
                      setOpen(false);
                    }}
                    className={`flex min-h-11 items-center gap-2 rounded-full px-3 text-sm ring-1 ${
                      k === current ? "bg-wrong text-paper ring-wrong" : "bg-paper text-ink ring-wrong/20 hover:ring-wrong"
                    }`}
                  >
                    <span className="font-semibold">{ch?.name ?? "Surah"} {k}</span>
                    <span className={k === current ? "text-paper/80" : "text-muted"}>
                      {weak[k].length} {weak[k].length === 1 ? "word" : "words"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
