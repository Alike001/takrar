"use client";

import { useEffect, useRef } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { StarMark } from "./Logo";

const BURST = Array.from({ length: 10 }, (_, i) => i);

export default function Celebration({
  kids,
  stars,
  surahDone,
  ayahLabel,
  hasNext,
  onNext,
  onAgain,
  onClose,
}: {
  kids: boolean;
  stars: number;
  surahDone?: string | null;
  ayahLabel: string;
  hasNext: boolean;
  onNext: () => void;
  onAgain: () => void;
  onClose: () => void;
}) {
  const primary = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="done-title">
      <button aria-label="Close" className="absolute inset-0 bg-night/70 backdrop-blur-sm" onClick={onClose} />
      <div className="pop pattern-night relative w-full max-w-sm overflow-hidden rounded-[32px] p-8 text-center text-paper shadow-2xl">
        <div className="relative mx-auto h-28 w-28">
          {BURST.map((i) => (
            <StarMark
              key={i}
              className="burst absolute left-1/2 top-1/2 h-5 w-5 text-gold"
              style={{ "--a": `${i * 36}deg` } as React.CSSProperties}
            />
          ))}
          <StarMark className="pop absolute inset-0 m-auto h-24 w-24 text-gold" />
        </div>
        <h2 id="done-title" className="mt-4 font-display text-3xl font-semibold">
          {kids ? "MashaAllah, you did it!" : "MashaAllah!"}
        </h2>
        <p className="mt-2 text-paper/80">
          {surahDone
            ? `You have learned all of ${surahDone}. Recite it in your salah tonight!`
            : `You went through ${ayahLabel}, phrase by phrase, and recited it from memory.`}
        </p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-gold/15 px-4 py-2 font-semibold text-gold" aria-live="polite">
          <StarMark className="h-4 w-4" /> +{stars} stars
        </p>
        <div className="mt-6 grid gap-2">
          {hasNext && (
            <button
              ref={primary}
              onClick={onNext}
              className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-gold font-semibold text-night hover:bg-gold-soft"
            >
              Next ayah <ArrowRight className="h-4 w-4" />
            </button>
          )}
          <button
            ref={hasNext ? undefined : primary}
            onClick={onAgain}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-paper/25 hover:bg-paper/10"
          >
            <RotateCcw className="h-4 w-4" /> Practise again
          </button>
        </div>
      </div>
    </div>
  );
}
