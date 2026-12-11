"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Baby, BookOpen, GraduationCap, Mic, MousePointerClick } from "lucide-react";

// Real screen recordings of Takrar, one per feature, in a phone frame.
const DEMOS = [
  {
    id: "phrase",
    icon: MousePointerClick,
    label: "One tap",
    title: "Tap a word, hear its phrase on repeat",
    who: "For anyone stuck on one line: the reciter repeats just that part until it sticks.",
    photo: "phrase",
    alt: "A man following a line of the mushaf with his eyes",
    body: "Takrar splits the ayah at the mushaf's own pause marks. One tap loops that phrase, and each word lights up as the reciter says it.",
  },
  {
    id: "recite",
    icon: Mic,
    label: "Recite",
    title: "Recite it back. Takrar listens.",
    body: "The words are hidden. As you recite, each one appears. A slip is marked and explained, you recite that part again to fix it, and a clean ayah flows into the next.",
    who: "For the hafiz revising alone, with no teacher to listen.",
    photo: "recite",
    alt: "A man sitting on a masjid carpet reciting from a mushaf",
  },
  {
    id: "memorise",
    icon: GraduationCap,
    label: "Memorise",
    title: "A lesson like a hifz teacher gives",
    who: "For the busy student who wants a new ayah a day, guided step by step.",
    photo: "memorise",
    alt: "A woman following the lines of the mushaf with her finger",
    body: "Listen, say it back in the pause, then recite with the words covered. Phrase by phrase, then the whole ayah.",
  },
  {
    id: "kids",
    icon: Baby,
    label: "Kids",
    title: "Made for children who learn by ear",
    who: "For the little one learning Al-Fatihah before they can read.",
    photo: "kids",
    alt: "A young child with a mushaf on a wooden stand",
    body: "Short phrases, slower audio, friendly prompts and a star for every step, starting with the short surahs.",
  },
  {
    id: "mushaf",
    icon: BookOpen,
    label: "Mushaf",
    title: "Log your paper mushaf in two taps",
    who: "For the reader who loves the paper mushaf and still wants a khatam plan.",
    photo: "mushaf",
    alt: "A woman reading a paper mushaf on a wooden stand in the masjid",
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
          <p className="mt-6 text-sm text-muted">The phone shows real recordings of Takrar. Nothing is mocked up.</p>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[520px] pb-6 lg:w-[520px]">
        {/* The person this feature is for, with the app beside them */}
        <figure className="relative ml-auto w-[68%] overflow-hidden rounded-[32px] shadow-xl ring-1 ring-gold/25">
          <Image
            key={d.photo}
            src={`/people/${d.photo}.webp`}
            alt={d.alt}
            width={720}
            height={900}
            sizes="(min-width: 1024px) 360px, 68vw"
            className="rise aspect-[4/5] w-full object-cover"
          />
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-night/90 via-night/60 to-transparent py-4 pl-[26%] pr-4 pt-16 text-sm leading-snug text-paper">
            {d.who}
          </figcaption>
        </figure>
        <div className="absolute bottom-0 left-0 w-[46%] rounded-[36px] bg-night p-2 shadow-2xl shadow-black/40 ring-1 ring-gold/30">
          <div className="relative overflow-hidden rounded-[28px] bg-parchment" style={{ aspectRatio: "390 / 844" }}>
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
              aria-label={`Screen recording: ${d.title}`}
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
