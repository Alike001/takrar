"use client";

import { useEffect, useRef, useState } from "react";
import { Baby, BookOpen, GraduationCap, Mic, MousePointerClick } from "lucide-react";

// Real screen recordings of Takrar, one per feature, in a phone frame.
const DEMOS = [
  {
    id: "phrase",
    icon: MousePointerClick,
    label: "One tap",
    title: "Tap a word, hear its phrase on repeat",
    body: "Takrar splits the ayah at the mushaf's own pause marks. One tap loops that phrase, and each word lights up as the reciter says it.",
  },
  {
    id: "recite",
    icon: Mic,
    label: "Recite",
    title: "Recite it back. Takrar listens.",
    body: "The words are hidden. As you recite, each one appears. A wrong word is marked, you fix it and carry on, and a clean ayah flows into the next.",
  },
  {
    id: "memorise",
    icon: GraduationCap,
    label: "Memorise",
    title: "A lesson like a hifz teacher gives",
    body: "Listen, say it back in the pause, then recite with the words covered. Phrase by phrase, then the whole ayah.",
  },
  {
    id: "kids",
    icon: Baby,
    label: "Kids",
    title: "Made for children who learn by ear",
    body: "Short phrases, slower audio, friendly prompts and a star for every step, starting with the short surahs.",
  },
  {
    id: "mushaf",
    icon: BookOpen,
    label: "Mushaf",
    title: "Log your paper mushaf in two taps",
    body: "Save where you stopped, tap a juz you finished, and see today's portion to reach your khatam on time.",
  },
] as const;

export default function DemoReel() {
  const [active, setActive] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);

  // Only play while the reel is on screen, to save data on phones.
  useEffect(() => {
    const v = video.current;
    const el = box.current;
    if (!v || !el) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [active]);

  const d = DEMOS[active];
  return (
    <div ref={box} className="grid items-center gap-10 lg:grid-cols-[1fr_auto]">
      <div>
        <div role="tablist" aria-label="Features" className="flex flex-wrap gap-2">
          {DEMOS.map((x, i) => (
            <button
              key={x.id}
              role="tab"
              aria-selected={i === active}
              aria-controls="demo-panel"
              onClick={() => setActive(i)}
              className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 transition-colors ${
                i === active ? "bg-green text-paper ring-green" : "bg-paper text-green ring-green/15 hover:ring-gold"
              }`}
            >
              <x.icon className="h-4 w-4" /> {x.label}
            </button>
          ))}
        </div>
        <div id="demo-panel" role="tabpanel" className="mt-8 max-w-lg" aria-live="polite">
          <h3 className="font-display text-3xl font-semibold tracking-tight text-green">{d.title}</h3>
          <p className="mt-3 text-lg leading-relaxed text-muted">{d.body}</p>
          <p className="mt-6 text-sm text-muted">Real recordings of Takrar on a phone. Nothing is mocked up.</p>
        </div>
      </div>

      <div className="mx-auto w-[min(300px,80vw)] rounded-[44px] bg-night p-3 shadow-2xl shadow-black/30 ring-1 ring-gold/30">
        <div className="relative overflow-hidden rounded-[34px] bg-parchment" style={{ aspectRatio: "390 / 844" }}>
          <video
            ref={video}
            key={d.id}
            src={`/demos/${d.id}.mp4`}
            poster={`/demos/${d.id}.jpg`}
            muted
            loop
            playsInline
            autoPlay
            preload="metadata"
            aria-label={d.title}
            className="h-full w-full object-cover"
          />
        </div>
      </div>
    </div>
  );
}
