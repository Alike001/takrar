"use client";

import { useEffect, useState } from "react";
import { Flame, X } from "lucide-react";

const DISMISSED = "takrar:signin-nudge";

// A quiet invitation, never a wall: Takrar works fully without an account.
export default function SignInNudge({ back = "/loop" }: { back?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISSED) === "1";
    } catch {}
    if (dismissed) return;
    fetch("/api/me")
      .then((r) => r.json())
      .then((d: { signedIn: boolean }) => setShow(!d.signedIn))
      .catch(() => {});
  }, []);
  if (!show) return null;
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-gold-soft/70 px-4 py-3 ring-1 ring-gold/40">
      <Flame className="h-5 w-5 shrink-0 text-gold" />
      <p className="flex-1 text-sm text-ink">
        <b className="text-green">Keep your streak on Quran.com.</b> Sign in with Quran ID and what you read and memorise here counts there too. Optional.
      </p>
      <a
        href={`/api/auth/login?back=${back}`}
        className="flex min-h-10 shrink-0 items-center rounded-full bg-green px-4 text-sm font-semibold text-paper"
      >
        Sign in
      </a>
      <button
        aria-label="Not now"
        onClick={() => {
          setShow(false);
          try {
            localStorage.setItem(DISMISSED, "1");
          } catch {}
        }}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-paper/60"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
