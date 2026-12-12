import Link from "next/link";
import { BookOpen, BookOpenText, GraduationCap, Users } from "lucide-react";
import Logo from "./Logo";
import NowPlayingBar from "./NowPlayingBar";
import ThemeToggle from "./ThemeToggle";
import Account from "./Account";

const TABS = [
  { id: "read", href: "/read", label: "Read", icon: BookOpenText },
  { id: "loop", href: "/loop", label: "Memorise", icon: GraduationCap },
  { id: "mushaf", href: "/mushaf", label: "Mushaf", icon: BookOpen },
  { id: "circles", href: "/circles", label: "Circles", icon: Users },
] as const;

type Tab = (typeof TABS)[number]["id"];

export default function SiteNav({
  dark = false,
  active,
}: {
  dark?: boolean;
  active?: Tab;
}) {
  return (
    <>
      <header
        className={
          dark
            ? "relative z-10"
            : `border-b border-green/10 bg-paper/90 backdrop-blur ${active ? "sticky top-0 z-30" : ""}`
        }
      >
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-lg focus:bg-paper focus:px-4 focus:py-2 focus:text-green"
        >
          Skip to content
        </a>
        <nav className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:px-6 sm:py-4">
          <Link
            href="/"
            aria-label="Takrar home"
            className="shrink-0 rounded-lg"
          >
            <Logo light={dark} />
          </Link>
          {active ? (
            // Inside the app: tabs at the top on wide screens, and a tab bar
            // at the bottom on phones, in reach of the thumb.
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Account back={`/${active}`} />
              <ThemeToggle />
              <div
                className="hidden rounded-full bg-green-soft p-1 sm:flex"
                role="list"
              >
                {TABS.map((t) => (
                  <Link
                    key={t.id}
                    href={t.href}
                    role="listitem"
                    aria-current={active === t.id ? "page" : undefined}
                    className={`flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors lg:px-4 ${
                      active === t.id
                        ? "bg-green text-paper shadow"
                        : "text-green hover:bg-paper/60"
                    }`}
                  >
                    <t.icon className="h-4 w-4" /> {t.label}
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1 sm:gap-2">
              <Link
                href="/#how"
                className={`hidden rounded-full px-4 py-2.5 text-sm sm:block ${dark ? "text-paper/80 hover:text-paper" : "text-muted hover:text-green"}`}
              >
                How it works
              </Link>
              <Link
                href="/#features"
                className={`hidden rounded-full px-4 py-2.5 text-sm sm:block ${dark ? "text-paper/80 hover:text-paper" : "text-muted hover:text-green"}`}
              >
                Features
              </Link>
              <Link
                href="/loop"
                className={`rounded-full px-5 py-2.5 text-sm font-semibold ${dark ? "bg-gold text-night hover:bg-gold-soft" : "bg-green text-paper hover:bg-green/90"}`}
              >
                Open Takrar
              </Link>
            </div>
          )}
        </nav>
        {active && active !== "read" && <NowPlayingBar />}
      </header>
      {active && (
        <nav
          aria-label="App"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-green/10 bg-paper/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur sm:hidden"
        >
          <div className="mx-auto flex max-w-md justify-between" role="list">
            {TABS.map((t) => (
              <Link
                key={t.id}
                href={t.href}
                role="listitem"
                aria-current={active === t.id ? "page" : undefined}
                className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-semibold ${
                  active === t.id ? "text-green" : "text-muted"
                }`}
              >
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full ${active === t.id ? "bg-green text-paper" : ""}`}
                >
                  <t.icon className="h-5 w-5" />
                </span>
                {t.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}
