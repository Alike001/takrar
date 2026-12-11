import { ChevronRight, Moon, Target } from "lucide-react";
import { hijri } from "@/lib/hijri";
import { StarMark } from "./Logo";

const key = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Thirty nights as a row of stars, lit on nights you practised.
// In Ramadan they are the nights of Ramadan, counted from the 1st; the rest
// of the year they are the last 30 nights, with a countdown to Ramadan.
export default function Nights({
  days,
  stars,
  review = 0,
  onReview,
}: {
  days: string[];
  stars: number;
  review?: number; // ayat with words slipped on while reciting
  onReview?: () => void;
}) {
  const set = new Set(days);
  const h = hijri();
  const ramadan = h?.month === 9;

  const nights = Array.from({ length: 30 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (ramadan ? h!.day - 1 - i : 29 - i));
    return { on: set.has(key(d)), future: ramadan && i > h!.day - 1, today: ramadan ? i === h!.day - 1 : i === 29 };
  });
  const lit = nights.filter((n) => n.on).length;

  let untilRamadan: number | null = null;
  if (!ramadan && h && (h.month === 7 || h.month === 8)) {
    for (let n = 1; n <= 70; n++) {
      const d = new Date();
      d.setDate(d.getDate() + n);
      if (hijri(d)?.month === 9) {
        untilRamadan = n;
        break;
      }
    }
  }

  return (
    <div className="rounded-2xl bg-paper/70 px-4 py-2.5 ring-1 ring-green/10">
      <div className="flex items-center gap-3">
        <div className="flex shrink-0 items-center gap-1.5 font-semibold text-green">
          <StarMark className="h-5 w-5 text-gold" />
          <span className="tabular-nums">{stars}</span>
          <span className="sr-only">stars</span>
        </div>
        <div
          className="flex flex-1 items-center justify-between gap-0.5"
          role="img"
          aria-label={ramadan ? `Practised on ${lit} nights of Ramadan so far` : `Practised on ${lit} of the last 30 nights`}
        >
          {nights.map((n, i) => (
            <span
              key={i}
              className={`aspect-square w-full max-w-3 rotate-45 rounded-[2px] ${
                n.on ? "bg-gold" : n.future ? "bg-green/5" : "bg-green/10"
              } ${n.today ? "ring-2 ring-gold/50" : ""} ${ramadan && i === 26 && !n.on ? "ring-1 ring-gold/40" : ""}`}
            />
          ))}
        </div>
        <span className="shrink-0 text-xs text-muted">
          {ramadan ? `Night ${h!.day}` : `${lit}/30 nights`}
        </span>
      </div>
      {review > 0 && onReview && (
        <button
          onClick={onReview}
          className="mt-1.5 flex min-h-8 w-full items-center gap-1.5 text-left text-xs text-muted hover:text-green"
        >
          <Target className="h-3.5 w-3.5 shrink-0 text-gold" />
          <span>
            <b className="font-semibold text-green">Practise again:</b> {review} {review === 1 ? "ayah" : "ayat"} with a word to
            polish
          </span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        </button>
      )}
      {(ramadan || untilRamadan) && (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
          <Moon className="h-3.5 w-3.5 text-gold" />
          {ramadan
            ? `Ramadan Mubarak. Night ${h!.day} of Ramadan${h!.day >= 21 ? ": the last ten nights, seek Laylat al-Qadr" : ""}.`
            : `Ramadan is about ${untilRamadan} days away. Start an ayah a night now.`}
        </p>
      )}
    </div>
  );
}
