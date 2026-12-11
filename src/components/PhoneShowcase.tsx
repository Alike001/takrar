import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

// Three phones showing the real app, the way it looks in your hand.
const PHONES = [
  {
    src: "/screens/read.webp",
    alt: "Takrar reading Surah Ya-Sin: the word being recited is lit up and the other ayat fade back.",
    title: "Read along",
    body: "The whole surah, the word being recited lit up, the page following the reciter.",
    href: "/read?v=36:1",
  },
  {
    src: "/screens/recite.webp",
    alt: "Takrar after a recitation of Al-Fatihah 1:7, the slipped word marked and explained.",
    title: "Recite, be corrected",
    body: "Say it from memory. A slip is explained, and you put it right by saying it again.",
    href: "/loop?v=1:1",
  },
  {
    src: "/screens/kids.webp",
    alt: "Takrar Kids mode: bright colours, the short surahs as tiles, Al-Ikhlas with each phrase coloured.",
    title: "A space for children",
    body: "Bright, big letters, short surahs first, a star for every step.",
    href: "/loop?v=112:1&kids=1",
  },
];

export default function PhoneShowcase() {
  return (
    <section className="relative overflow-hidden bg-parchment">
      <p
        aria-hidden="true"
        className="quran pointer-events-none absolute inset-x-0 top-6 select-none text-center text-[9rem] leading-none text-gold/10 sm:text-[14rem]"
      >
        تكرار
      </p>
      <div className="relative mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
        <p className="text-center text-sm font-semibold uppercase tracking-wider text-gold">One app, from first word to hifz</p>
        <h2 className="mx-auto mt-3 max-w-2xl text-center font-display text-4xl font-semibold tracking-tight text-green sm:text-5xl">
          Read. Memorise. Recite.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-center text-muted">
          Real screens from Takrar on a phone. Tap one to open it there.
        </p>
        <ol className="-mx-4 mt-12 flex snap-x snap-mandatory gap-6 overflow-x-auto px-8 pb-6 sm:mx-0 sm:justify-center sm:overflow-visible sm:px-0 lg:gap-10">
          {PHONES.map((p, i) => (
            <li
              key={p.src}
              className={`w-[70%] shrink-0 snap-center sm:w-[30%] sm:max-w-[290px] ${
                i === 1 ? "sm:-translate-y-6" : i === 0 ? "sm:rotate-[-4deg] sm:translate-y-4" : "sm:rotate-[4deg] sm:translate-y-4"
              }`}
            >
              <Link href={p.href} className="group block">
                <div className="rounded-[2.6rem] bg-night p-2.5 shadow-2xl shadow-green/30 ring-1 ring-gold/30 transition-transform duration-300 group-hover:-translate-y-2">
                  <div className="relative overflow-hidden rounded-[2.1rem] bg-paper pt-8">
                    <span className="absolute left-1/2 top-2 z-10 h-5 w-16 -translate-x-1/2 rounded-full bg-night" aria-hidden="true" />
                    <Image src={p.src} alt={p.alt} width={520} height={1125} className="h-auto w-full" sizes="(min-width: 640px) 290px, 70vw" />
                  </div>
                </div>
                <h3 className="mt-5 text-center font-display text-xl font-semibold text-green">{p.title}</h3>
                <p className="mx-auto mt-1 max-w-[16rem] text-center text-sm text-muted">{p.body}</p>
                <p className="mt-2 flex items-center justify-center gap-1 text-sm font-semibold text-gold group-hover:underline">
                  Try it <ArrowRight className="h-4 w-4" />
                </p>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
