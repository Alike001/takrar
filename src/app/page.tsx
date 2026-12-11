import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Baby,
  Bookmark,
  BookOpen,
  BookOpenText,
  CalendarHeart,
  GraduationCap,
  Headphones,
  Languages,
  Mic,
  MousePointerClick,
  Turtle,
  Users,
  UserRoundCheck,
} from "lucide-react";
import HeroDemo from "@/components/HeroDemo";
import DemoReel from "@/components/DemoReel";
import PhoneShowcase from "@/components/PhoneShowcase";
import SiteNav from "@/components/SiteNav";
import { StarMark } from "@/components/Logo";

const steps = [
  {
    icon: MousePointerClick,
    title: "Tap the part you keep forgetting",
    body: "Takrar splits every ayah into phrases at the pause marks printed in the mushaf. One tap on any word loops its phrase.",
  },
  {
    icon: Headphones,
    title: "Listen, then say it back",
    body: "Your reciter repeats only that phrase, then leaves you a quiet gap just long enough to say it yourself.",
  },
  {
    icon: Mic,
    title: "Recite it back to Takrar",
    body: "The words hide. Recite from memory and each word appears as you say it. Slip, and Takrar tells you why, then listens while you say that part again.",
  },
];

const live = [
  { icon: Mic, title: "Recite and get corrected", body: "Recite from memory; words appear as you say them. A slip is explained, and you put it right by saying it again." },
  { icon: BookOpenText, title: "Read along with the reciter", body: "A whole surah that scrolls itself, the word being recited lit up, the meaning under each ayah." },
  { icon: Bookmark, title: "Weak spots", body: "Words you slipped on while reciting are saved and outlined, until you recite that ayah clean." },
  { icon: GraduationCap, title: "Memorise mode", body: "A guided lesson for any ayah: listen, say it back, recite with the words covered, join the phrases." },
  { icon: MousePointerClick, title: "One-tap phrases", body: "Phrases follow the mushaf's own pause marks. Want something finer? Pick exact words." },
  { icon: UserRoundCheck, title: "Quran ID sign-in", body: "Optional. Sign in with your Quran.com account and what you read, memorise and recite here counts toward your streak there." },
  { icon: Baby, title: "Kids mode", body: "Its own bright look, big letters, each phrase in its own colour, short surahs first and stars for every step." },
  { icon: Turtle, title: "Slow it down", body: "Slow speed, longer pauses, and 17 reciters whose timings we checked against their audio." },
  { icon: Languages, title: "Meaning under every word", body: "Word-by-word English and the full translation, so you know what you're saying." },
  { icon: Users, title: "Circles", body: "A family, halaqah or class shares an ayah of the week and sees who has practised it and who can recite it." },
  { icon: BookOpen, title: "Paper mushaf log", body: "Read from your own mushaf? Log where you stopped in two taps. Any print: Madinah, South Asian or your own." },
  { icon: CalendarHeart, title: "A khatam plan that bends", body: "Pick a finish date. Miss a day and the rest is spread out gently, never piled up." },
];


export default function Home() {
  return (
    <>
      {/* Hero */}
      <div className="pattern-night relative overflow-hidden text-paper">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-gold/10 blur-3xl"
        />
        <SiteNav dark />
        <main id="main">
          <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-28 lg:pt-16">
            <div className="rise">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-gold/30 px-3 py-1 text-sm text-gold">
                <StarMark className="h-4 w-4" /> For Ramadan, and every day after
              </p>
              <h1 className="font-display text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
                Repeat the hard part.
                <span className="block text-gold">Not the whole ayah.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-paper/80">
                <bdi className="quran text-xl">تكرار</bdi> means repetition. Takrar loops exactly the
                words you&apos;re struggling with, in the voice of your favourite reciter, until they
                stick.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/loop"
                  className="flex min-h-12 items-center gap-2 rounded-full bg-gold px-6 font-semibold text-night transition-colors hover:bg-gold-soft"
                >
                  Start memorising <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/read"
                  className="flex min-h-12 items-center gap-2 rounded-full border border-paper/25 px-6 text-paper transition-colors hover:bg-paper/10"
                >
                  <BookOpenText className="h-4 w-4" /> Read a surah
                </Link>
                <Link
                  href="/loop?v=112:1&kids=1"
                  className="flex min-h-12 items-center gap-2 rounded-full border border-paper/25 px-6 text-paper transition-colors hover:bg-paper/10"
                >
                  <Baby className="h-4 w-4" /> For kids
                </Link>
              </div>
              <p className="mt-6 text-sm text-paper/60">
                Free. No sign-up. All 114 surahs and 17 reciters. Logs your paper mushaf too.
              </p>
            </div>
            <HeroDemo />
          </section>
        </main>
      </div>

      <PhoneShowcase />

      {/* The problem, in people's own words */}
      <section className="pattern-paper border-b border-green/10">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-gold">The problem</p>
            <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight text-green">
              Quran apps repeat the whole verse. Hifz doesn&apos;t work that way.
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-muted">
              When you memorise, one phrase trips you up, not the whole ayah. Long ayat like Ayat
              al-Kursi or the end of Al-Baqarah take minutes to replay just to hear three words again.
              We checked the popular hifz apps: they loop whole verses or ranges of verses, not a
              phrase inside one.
            </p>
          </div>
          <div className="space-y-4">
            <figure className="rounded-3xl border border-green/10 bg-paper p-6 shadow-sm">
              <blockquote className="text-xl leading-relaxed text-ink">
                &ldquo;I&apos;m still looking for the Quran app that has the ability to repeat a line in
                a verse and not necessarily the whole verse.&rdquo;
              </blockquote>
              <figcaption className="mt-3 text-sm text-muted">@Blvck_zikaly on X · 7 Dec 2026</figcaption>
            </figure>
            <figure className="ml-6 rounded-3xl border border-green/10 bg-paper p-6 shadow-sm sm:ml-12">
              <blockquote className="text-xl leading-relaxed text-ink">
                &ldquo;Same for hifz. Repeating half an ayah until it sticks. Hope a builder sees this
                one.&rdquo;
              </blockquote>
              <figcaption className="mt-3 text-sm text-muted">@faithtechguy_ on X · reply</figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* Real recordings of each feature */}
      <section id="demo" className="mx-auto w-full max-w-6xl scroll-mt-8 px-4 pt-20 sm:px-6">
        <p className="text-sm font-semibold uppercase tracking-wider text-gold">See it in action</p>
        <h2 className="mt-3 mb-10 max-w-2xl font-display text-4xl font-semibold tracking-tight text-green">
          Five ways Takrar helps the Quran stay with you.
        </h2>
        <DemoReel />
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto w-full max-w-6xl scroll-mt-8 px-4 py-20 sm:px-6">
        <p className="text-sm font-semibold uppercase tracking-wider text-gold">How it works</p>
        <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold tracking-tight text-green">
          Three taps from &ldquo;I keep forgetting this&rdquo; to &ldquo;I&apos;ve got it.&rdquo;
        </h2>
        <ol className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="relative rounded-3xl bg-paper p-7 shadow-sm">
              <span className="font-display text-6xl font-semibold text-gold/30">{i + 1}</span>
              <s.icon className="mt-2 h-7 w-7 text-green" />
              <h3 className="mt-4 text-xl font-semibold text-green">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-8 bg-green text-paper">
        <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
          <p className="text-sm font-semibold uppercase tracking-wider text-gold">What you can do today</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold tracking-tight">
            Built for the way people really memorise.
          </h2>
          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {live.map((f) => (
              <li key={f.title} className="rounded-3xl bg-paper/5 p-6 ring-1 ring-paper/10">
                <f.icon className="h-6 w-6 text-gold" />
                <h3 className="mt-4 font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-paper/70">{f.body}</p>
              </li>
            ))}
          </ul>

        </div>
      </section>

      {/* For children */}
      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-gold">For children too</p>
          <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight text-green">
            Children learn the Quran by ear. Takrar is built for that.
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-muted">
            Young children memorise by listening and repeating, often before they can read. Kids
            mode starts with the short surahs, shows bigger letters, cheers them on with simple
            prompts, and gives a star for every ayah they finish. Parents can share a loop
            straight to a child&apos;s tablet.
          </p>
          <div className="mt-8 flex items-end gap-3">
            <Image src="/people/kids.webp" alt="A young child with a mushaf on a wooden stand" width={720} height={900} sizes="160px" className="aspect-[4/5] w-36 rounded-3xl object-cover shadow-lg ring-1 ring-gold/25" />
            <Image src="/people/boy.webp" alt="A boy in a white thobe reading from a large mushaf" width={720} height={900} sizes="128px" className="aspect-[4/5] w-28 rounded-3xl object-cover shadow-lg ring-1 ring-gold/25" />
          </div>
          <Link
            href="/loop?v=112:1&kids=1"
            className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-green px-6 font-semibold text-paper hover:bg-green/90"
          >
            <Baby className="h-5 w-5" /> Try Kids mode with Al-Ikhlas
          </Link>
        </div>
        <ol className="space-y-3" aria-label="A Kids mode lesson">
          {[
            ["Listen", "Just listen carefully."],
            ["Your turn!", "Say it in the quiet after the reciter."],
            ["No peeking!", "The words are hiding. Can you say it?"],
            ["MashaAllah, you did it!", "+4 stars"],
          ].map(([t, b], i) => (
            <li key={t} className="flex items-center gap-4 rounded-3xl bg-paper p-5 shadow-sm" style={{ marginInlineStart: `${i * 12}px` }}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-soft">
                <StarMark className={`h-6 w-6 ${i === 3 ? "text-gold" : "text-green"}`} />
              </span>
              <span>
                <span className="block font-display text-xl font-semibold text-green">{t}</span>
                <span className="block text-muted">{b}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* Circles */}
      <section className="bg-parchment">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_auto]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-gold">Circles</p>
            <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight text-green">
              Memorise together, one ayah a week.
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
              Start a circle for your family, halaqah or class and send the link. Everyone practises the same ayah, and
              the circle sees who has listened, memorised and recited it. Takrar counts it from their own practice, so
              nobody has to report anything.
            </p>
            <ol className="mt-8 grid max-w-xl gap-3 sm:grid-cols-3">
              {[
                { icon: Headphones, t: "Listened", b: "Looped the ayah" },
                { icon: GraduationCap, t: "Memorised", b: "Finished the lesson" },
                { icon: Mic, t: "Recited", b: "Every word heard right" },
              ].map((x) => (
                <li key={x.t} className="rounded-3xl bg-paper p-4 shadow-sm">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gold text-night">
                    <x.icon className="h-5 w-5" />
                  </span>
                  <span className="mt-3 block font-display text-lg font-semibold text-green">{x.t}</span>
                  <span className="block text-sm text-muted">{x.b}</span>
                </li>
              ))}
            </ol>
            <Link
              href="/circles"
              className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-green px-6 font-semibold text-paper hover:bg-green/90"
            >
              <Users className="h-5 w-5" /> Start a circle
            </Link>
          </div>
          <Link href="/circles" className="group mx-auto block w-64 sm:w-72 lg:rotate-[3deg]">
            <div className="rounded-[2.6rem] bg-night p-2.5 shadow-2xl shadow-green/30 ring-1 ring-gold/30 transition-transform duration-300 group-hover:-translate-y-2">
              <div className="relative overflow-hidden rounded-[2.1rem] bg-paper pt-8">
                <span className="absolute left-1/2 top-2 z-10 h-5 w-16 -translate-x-1/2 rounded-full bg-night" aria-hidden="true" />
                <Image
                  src="/screens/circle.webp"
                  alt="A Takrar circle called Our family: the ayah of the week, Al-Kawthar 108:1, and each member's steps with it."
                  width={520}
                  height={1125}
                  className="h-auto w-full"
                  sizes="288px"
                />
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* For the whole ummah */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
        <div className="pattern-night grid items-center gap-8 overflow-hidden rounded-[36px] p-6 text-paper sm:p-10 lg:grid-cols-[auto_1fr]">
          <Image src="/people/elder.webp" alt="An elder reading the Quran on a stand in the masjid" width={720} height={900} sizes="(min-width: 1024px) 280px, 90vw" className="aspect-[4/5] w-full rounded-3xl object-cover lg:w-72" />
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-gold">For the whole ummah</p>
            <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight">
              From a child&apos;s first surah to a grandfather&apos;s revision.
            </h2>
            <ul className="mt-6 grid gap-3 text-paper/85 sm:grid-cols-2">
              <li><strong className="text-gold">Can&apos;t read Arabic yet?</strong> Pronounce shows each word in English letters, and you learn by ear.</li>
              <li><strong className="text-gold">14 languages.</strong> Meanings in Urdu, Hausa, Yoruba, Bahasa, Bengali, Turkish, French and more.</li>
              <li><strong className="text-gold">No teacher nearby?</strong> Recite to Takrar. It hears your slips and helps you put them right.</li>
              <li><strong className="text-gold">Free, no account, no install.</strong> Open the link on any phone and start.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Ramadan */}
      <section className="pattern-night text-paper">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-gold">Made for Ramadan</p>
            <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight">
              Learn one ayah a night. Watch thirty stars light up.
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-paper/75">
              Every night you practise lights a star. Ramadan favourites are one tap away: Ayat
              al-Kursi, the fasting ayat, Laylat al-Qadr, the end of Al-Baqarah. Learn the ayat
              your imam recites in taraweeh, and keep going after Eid.
            </p>
          </div>
          <div className="rounded-[28px] bg-paper/5 p-6 ring-1 ring-paper/10">
            <div className="grid grid-cols-10 gap-1" role="img" aria-label="Thirty nights, nineteen lit">
              {Array.from({ length: 30 }, (_, i) => (
                <span key={i} className="flex aspect-square items-center justify-center">
                  <span
                    className={`h-[62%] w-[62%] rotate-45 rounded-[3px] ${i < 19 ? "bg-gold" : "bg-paper/10"} ${i === 26 ? "ring-2 ring-gold ring-offset-2 ring-offset-night" : ""}`}
                  />
                </span>
              ))}
            </div>
            <p className="mt-5 text-sm text-paper/70">19 of 30 nights. The ringed one is the 27th night.</p>
          </div>
        </div>
      </section>

      {/* Closing call to action */}
      <section className="pattern-paper">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center px-4 py-24 text-center sm:px-6">
          <StarMark className="h-12 w-12 text-gold" />
          <h2 className="mt-6 max-w-2xl font-display text-4xl font-semibold tracking-tight text-green">
            Thirty nights. One phrase at a time.
          </h2>
          <p className="mt-4 max-w-xl text-lg text-muted">
            Pick the ayah you&apos;re working on tonight and loop the part that won&apos;t stay.
          </p>
          <Link
            href="/loop"
            className="mt-8 flex min-h-12 items-center gap-2 rounded-full bg-green px-7 font-semibold text-paper transition-colors hover:bg-green/90"
          >
            Start looping <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-green/10 bg-paper">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted sm:flex-row sm:justify-between sm:px-6">
          <p>Quran text, translations and recitations from the Quran Foundation.</p>
          <p>Built for BuildGood, the Ramadan Global Buildathon.</p>
        </div>
      </footer>
    </>
  );
}
