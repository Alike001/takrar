import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  CalendarHeart,
  EyeOff,
  GraduationCap,
  Languages,
  Layers,
  Link2,
  MousePointerClick,
  Repeat,
  Turtle,
  Users,
} from "lucide-react";
import HeroDemo from "@/components/HeroDemo";
import SiteNav from "@/components/SiteNav";
import { StarMark } from "@/components/Logo";

const steps = [
  {
    icon: MousePointerClick,
    title: "Tap the hard part",
    body: "Tap the first word you keep stumbling on, then the last. Half a line, one word, or the whole ayah.",
  },
  {
    icon: Repeat,
    title: "Hear only those words",
    body: "Your chosen reciter repeats just that phrase, as many times as you need, with a pause to repeat it back.",
  },
  {
    icon: Layers,
    title: "Join it back together",
    body: "Once it sticks, link it to the next phrase, then the whole ayah. The way a hifz teacher would drill you.",
  },
];

const live = [
  { icon: Repeat, title: "Loop any part of an ayah", body: "Word-accurate timing, so the loop starts and stops exactly on the words you picked." },
  { icon: Turtle, title: "Slow it down", body: "Slow speed and a pause between repeats, so you can say it back." },
  { icon: Languages, title: "Meaning under every word", body: "Word-by-word English and a full translation, so you know what you're memorising." },
  { icon: Link2, title: "Share a loop", body: "Send a link that opens straight on that phrase, to a friend, a student or your halaqah." },
];

const coming = [
  { icon: Layers, title: "Chain mode", body: "Phrase A, then B, then A+B, then the whole ayah, automatically." },
  { icon: EyeOff, title: "Fade to memory", body: "Each repeat hides one more word until you recite it alone." },
  { icon: Bookmark, title: "Weak spots", body: "Every phrase you loop comes back for review on the right day." },
  { icon: BookOpen, title: "Paper mushaf log", body: "Log pages read in your own mushaf in two taps, synced to Quran ID." },
  { icon: CalendarHeart, title: "A khatam plan that bends", body: "Missed days are spread gently instead of piling up." },
  { icon: Users, title: "Family khatam circle", body: "Split the 30 juz between family and friends and finish together." },
  { icon: GraduationCap, title: "Teacher mode", body: "Assign phrases to students and see who practised." },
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
                  Start looping <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="#how"
                  className="flex min-h-12 items-center rounded-full border border-paper/25 px-6 text-paper transition-colors hover:bg-paper/10"
                >
                  How it works
                </Link>
              </div>
              <p className="mt-6 text-sm text-paper/60">
                Free. No sign-up needed. All 114 surahs, from trusted Quran Foundation content.
              </p>
            </div>
            <HeroDemo />
          </section>
        </main>
      </div>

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

          <p className="mt-16 text-sm font-semibold uppercase tracking-wider text-gold">
            Arriving during build week
          </p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {coming.map((f) => (
              <li key={f.title} className="rounded-3xl border border-dashed border-paper/20 p-5">
                <f.icon className="h-5 w-5 text-gold/80" />
                <h3 className="mt-3 font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-paper/65">{f.body}</p>
              </li>
            ))}
          </ul>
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
