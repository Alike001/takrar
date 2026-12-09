import Link from "next/link";
import Logo from "./Logo";

export default function SiteNav({ dark = false }: { dark?: boolean }) {
  return (
    <header className={dark ? "relative z-10" : "border-b border-green/10 bg-paper/70 backdrop-blur"}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-lg focus:bg-paper focus:px-4 focus:py-2 focus:text-green"
      >
        Skip to content
      </a>
      <nav className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" aria-label="Takrar home" className="rounded-lg">
          <Logo light={dark} />
        </Link>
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
      </nav>
    </header>
  );
}
