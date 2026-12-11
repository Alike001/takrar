import { Check, LogOut } from "lucide-react";
import type { Chapter } from "@/lib/types";
import { KIDS_PICKS } from "@/lib/picks";
import { StarMark } from "./Logo";

// A child's journey through the short surahs: one big tile per surah, a ring
// that fills as ayat are learned, gold when the whole surah is done.
export default function KidsPath({
  chapters,
  memorised,
  current,
  stars,
  onPick,
  onExit,
}: {
  chapters: Chapter[];
  memorised: Record<string, string>;
  current: number;
  stars: number;
  onPick: (key: string) => void;
  onExit: () => void;
}) {
  const done = Object.keys(memorised);
  const items = KIDS_PICKS.map((p) => {
    const id = Number(p.key.split(":")[0]);
    const chapter = chapters.find((c) => c.id === id);
    const total = chapter?.verses ?? 0;
    const have = done.filter((k) => k.startsWith(`${id}:`)).length;
    return { ...p, id, arabic: chapter?.arabic ?? "", total, have, complete: total > 0 && have >= total };
  });
  const finished = items.filter((i) => i.complete).length;

  return (
    <section className="kids-hero relative overflow-hidden rounded-[32px] p-4 sm:p-5" aria-label="My surahs">
      <Lantern className="pointer-events-none absolute -right-2 -top-3 h-28 w-20 sm:h-32" />
      <div className="relative flex items-start justify-between gap-3 pr-16">
        <div>
          <p className="font-display text-2xl font-bold text-green">My surahs</p>
          <p className="text-sm font-medium text-green/75">
            {finished} of {items.length} learned. Pick one and press <b>Learn it</b>!
          </p>
        </div>
      </div>
      <div className="relative mt-2 flex items-center gap-2">
        <span className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-paper px-3 text-lg font-bold text-green shadow-sm">
          <StarMark className="h-5 w-5 text-gold" /> {stars}
        </span>
        <button
          onClick={onExit}
          className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-green/70 ring-1 ring-green/15 hover:bg-paper/60"
        >
          <LogOut className="h-3.5 w-3.5" /> Grown-up mode
        </button>
      </div>
      <ol className="relative -mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5">
        {items.map((i, n) => {
          const pct = i.total ? Math.min(100, Math.round((i.have / i.total) * 100)) : 0;
          const here = i.id === current;
          return (
            <li key={i.key} className="snap-start">
              <button
                onClick={() => onPick(i.key)}
                aria-label={`${i.label}: ${i.have} of ${i.total} ayat learned`}
                aria-current={here ? "step" : undefined}
                className={`flex w-24 flex-col items-center gap-1 rounded-3xl bg-paper p-2 pb-2.5 shadow-sm transition-transform active:scale-95 ${
                  here ? "ring-4 ring-gold" : ""
                }`}
                style={{ ["--tile" as string]: TILE[n % TILE.length] }}
              >
                <span
                  className="flex aspect-square w-full items-center justify-center rounded-full p-1"
                  style={{ background: `conic-gradient(var(--gold) ${pct}%, var(--tile) 0)` }}
                >
                  <span
                    className={`flex h-full w-full items-center justify-center rounded-full ${
                      i.complete ? "bg-gold text-night" : "bg-paper text-green"
                    }`}
                  >
                    {i.complete ? (
                      <Check className="h-7 w-7" strokeWidth={3} />
                    ) : (
                      <span className="quran text-xl leading-none">{i.arabic.replace(/^سورة\s*/, "")}</span>
                    )}
                  </span>
                </span>
                <span className="w-full truncate text-center text-xs font-bold text-green">{i.label}</span>
                <span className="text-[11px] font-medium text-green/60">
                  {i.have}/{i.total || "…"}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const TILE = ["#ffd6e4", "#cdf3dc", "#d4e9ff", "#ffe9b3", "#e6dcff", "#ffdcc7", "#c9f1f1", "#f6d8ff"];

// A Ramadan lantern (fanous), drawn simply.
function Lantern({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 128" className={className} aria-hidden="true">
      <path d="M40 0v14" stroke="#b07d1a" strokeWidth="3" />
      <circle cx="40" cy="17" r="5" fill="none" stroke="#b07d1a" strokeWidth="3" />
      <path d="M22 34 40 22l18 12Z" fill="#ffb02e" />
      <rect x="18" y="34" width="44" height="6" rx="3" fill="#e0901a" />
      <path d="M22 40h36l-4 54H26Z" fill="#fff4cf" stroke="#e0901a" strokeWidth="3" />
      <path d="M40 40v54M31 40l-2 54M49 40l2 54" stroke="#e0901a" strokeWidth="2" opacity=".6" />
      <circle cx="40" cy="66" r="9" fill="#ffd25e" opacity=".9" />
      <rect x="22" y="94" width="36" height="7" rx="3.5" fill="#e0901a" />
      <path d="M30 101h20l-4 10H34Z" fill="#ffb02e" />
      <path d="M40 111v10" stroke="#b07d1a" strokeWidth="3" />
    </svg>
  );
}
