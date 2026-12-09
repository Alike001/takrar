import { StarMark } from "./Logo";

// The last 30 nights as a row of stars, lit on nights you practised. In
// Ramadan that is the whole month; after Ramadan it keeps the habit visible.
export default function Nights({ days, stars }: { days: string[]; stars: number }) {
  const set = new Set(days);
  const nights = Array.from({ length: 30 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (29 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return set.has(key);
  });
  const lit = nights.filter(Boolean).length;
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-paper/70 px-4 py-2.5 ring-1 ring-green/10">
      <div className="flex shrink-0 items-center gap-1.5 font-semibold text-green">
        <StarMark className="h-5 w-5 text-gold" />
        <span className="tabular-nums">{stars}</span>
        <span className="sr-only">stars</span>
      </div>
      <div className="flex flex-1 items-center justify-between gap-0.5" aria-label={`Practised on ${lit} of the last 30 nights`} role="img">
        {nights.map((on, i) => (
          <span
            key={i}
            className={`aspect-square w-full max-w-3 rotate-45 rounded-[2px] ${on ? "bg-gold" : "bg-green/10"} ${i === 29 ? "ring-2 ring-gold/40" : ""}`}
          />
        ))}
      </div>
      <span className="shrink-0 text-xs text-muted">{lit}/30 nights</span>
    </div>
  );
}
