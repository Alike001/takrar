"use client";

import { useEffect, useRef, useState } from "react";
import { Flame, LogOut, UserRound } from "lucide-react";
import { flush, setSignedIn } from "@/lib/sync";

type Me = { signedIn: boolean; name?: string; streak?: number; env?: string };

// Optional Quran ID sign-in. Takrar works fully without it; signed in, what
// you read and memorise here also counts on your Quran.com streak.
export default function Account({ back }: { back: string }) {
  const [me, setMe] = useState<Me | null>(null);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    fetch(`/api/me?tz=${encodeURIComponent(tz)}`)
      .then((r) => r.json())
      .then((d: Me) => {
        setMe(d);
        setSignedIn(d.signedIn);
      })
      .catch(() => setMe({ signedIn: false }));
    const url = new URL(window.location.href);
    const s = url.searchParams.get("signin");
    if (s) {
      url.searchParams.delete("signin");
      window.history.replaceState(null, "", url.toString());
      const msg =
        s === "ok"
          ? "Signed in. What you read and memorise now counts on your Quran.com streak."
          : "Sign-in didn't finish. You can keep going without it, or try again.";
      setTimeout(() => setNote(msg), 0);
      setTimeout(() => setNote(null), 6500);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, [open]);

  const signOut = async () => {
    flush();
    await fetch("/api/auth/logout", { method: "POST" });
    setSignedIn(false);
    setMe({ signedIn: false });
    setOpen(false);
  };

  return (
    <div ref={box} className="relative">
      {me?.signedIn ? (
        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex h-10 items-center gap-1 rounded-full bg-green-soft px-2.5 text-sm font-semibold text-green"
          title="Signed in with Quran ID"
          aria-label={`${me.name ?? "You"}: ${me.streak ?? 0}-day Quran.com streak. Open your account`}
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-green text-xs text-paper">
            {(me.name ?? "R")[0].toUpperCase()}
          </span>
          <Flame className="h-4 w-4 text-gold" />
          {me.streak ?? 0}
          <span className="hidden font-normal sm:inline">{me.streak === 1 ? "day" : "days"}</span>
        </button>
      ) : (
        <a
          href={`/api/auth/login?back=${back}`}
          className="flex h-10 items-center gap-1.5 rounded-full bg-gold px-3 text-sm font-semibold text-night shadow-sm hover:bg-gold-soft"
          title="Sign in with Quran ID (optional)"
          aria-label="Sign in with Quran ID"
        >
          <UserRound className="h-4 w-4" />
          <span>Sign in</span>
        </a>
      )}
      {open && me?.signedIn && (
        <div className="sheet absolute right-0 top-12 z-40 w-64 rounded-2xl bg-paper p-4 text-sm shadow-xl ring-1 ring-green/10">
          <p className="font-display text-base font-semibold text-green">Assalamu alaikum, {me.name}</p>
          <p className="mt-1 text-muted">
            Your Quran.com streak: <b className="text-green">{me.streak ?? 0} {me.streak === 1 ? "day" : "days"}</b>. Ayat you
            read, memorise and recite here count toward it.
          </p>
          {me.env === "prelive" && <p className="mt-2 text-xs text-muted">Using the Quran Foundation test server.</p>}
          <button onClick={signOut} className="mt-3 flex min-h-10 items-center gap-1.5 rounded-full px-3 font-semibold text-green ring-1 ring-green/15 hover:ring-gold">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
      {note && (
        <p role="status" className="sheet fixed inset-x-3 top-20 z-50 mx-auto max-w-md rounded-2xl bg-green px-4 py-3 text-sm text-paper shadow-xl">
          {note}
        </p>
      )}
    </div>
  );
}
