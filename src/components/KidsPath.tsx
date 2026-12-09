import { Check } from "lucide-react";
import type { Chapter } from "@/lib/types";
import { KIDS_PICKS } from "@/lib/picks";

// A child's journey through the short surahs. Each circle fills as ayat are
// memorised and turns gold when the whole surah is done.
export default function KidsPath({
  chapters,
  memorised,
  current,
  onPick,
}: {
  chapters: Chapter[];
  memorised: Record<string, string>;
  current: number;
  onPick: (key: string) => void;
}) {
  const done = Object.keys(memorised);
  const items = KIDS_PICKS.map((p) => {
    const id = Number(p.key.split(":")[0]);
    const total = chapters.find((c) => c.id === id)?.verses ?? 0;
    const have = done.filter((k) => k.startsWith(`${id}:`)).length;
    return { ...p, id, total, have, complete: total > 0 && have >= total };
  });
  const finished = items.filter((i) => i.complete).length;
  const here = items.find((i) => i.id === current);

  return (
    <section className="rounded-3xl bg-paper/80 p-3 ring-1 ring-gold/30" aria-label="My surahs">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="font-display text-base font-semibold text-green">My surahs</h2>
        <p className="text-xs text-muted">
          {finished} of {items.length} learned{here ? ` · ${here.label} ${here.have}/${here.total || "…"}` : ""}
        </p>
      </div>
      <ol className="grid grid-cols-8 gap-1.5">
        {items.map((i, n) => {
          const pct = i.total ? Math.min(100, Math.round((i.have / i.total) * 100)) : 0;
          return (
            <li key={i.key}>
              <button
                onClick={() => onPick(i.key)}
                aria-label={`${i.label}: ${i.have} of ${i.total} ayat learned`}
                aria-current={i.id === current ? "step" : undefined}
                className={`relative flex aspect-square w-full min-w-0 items-center justify-center rounded-full p-[3px] transition-transform active:scale-95 ${
                  i.id === current ? "ring-2 ring-gold ring-offset-2 ring-offset-paper" : ""
                }`}
                style={{ background: `conic-gradient(var(--gold) ${pct}%, rgb(15 61 51 / 0.1) 0)` }}
              >
                <span
                  className={`flex h-full w-full items-center justify-center rounded-full text-sm font-bold ${
                    i.complete ? "bg-gold text-night" : "bg-paper text-green"
                  }`}
                >
                  {i.complete ? <Check className="h-4 w-4" /> : n + 1}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
