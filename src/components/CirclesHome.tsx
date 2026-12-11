"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus, Users } from "lucide-react";
import { myCircles, saveCircle } from "@/lib/myCircles";
import { loadPrefs } from "@/lib/store";

const KINDS = ["Family", "Halaqah", "Class", "Friends"];

// Start a circle, join one with a code, or open one you're in.
export default function CirclesHome() {
  const router = useRouter();
  const [mine] = useState(myCircles);
  const [name, setName] = useState("");
  const [you, setYou] = useState(() => mine[0]?.you ?? "");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const ayah = loadPrefs().key;
    const r = await fetch("/api/circles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, you, ayah }),
    }).catch(() => null);
    const d = r && (await r.json());
    setBusy(false);
    if (!r?.ok) return setError(d?.error ?? "Could not start the circle. Try again.");
    saveCircle({ code: d.code, name, member: d.member, you, token: d.token });
    router.push(`/c/${d.code}?new=1`);
  };

  return (
    <div className="space-y-6">
      <header className="pattern-night overflow-hidden rounded-[28px] p-6 text-paper sm:p-8">
        <Users className="h-8 w-8 text-gold" />
        <h1 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Circles</h1>
        <p className="mt-2 max-w-lg text-paper/80">
          Memorise together. A family, halaqah or class shares one ayah of the week, and everyone sees who has
          practised it and who can recite it.
        </p>
      </header>

      {mine.length > 0 && (
        <section>
          <h2 className="mb-2 px-1 font-display text-lg font-semibold text-green">Your circles</h2>
          <ul className="space-y-2">
            {mine.map((c) => (
              <li key={c.code}>
                <a href={`/c/${c.code}`} className="flex min-h-14 items-center gap-3 rounded-2xl bg-paper px-4 ring-1 ring-green/10 hover:ring-gold">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-green-soft font-semibold text-green">
                    {c.name[0]?.toUpperCase()}
                  </span>
                  <span className="flex-1 font-semibold text-green">{c.name}</span>
                  <span className="font-mono text-xs text-muted">{c.code}</span>
                  <ArrowRight className="h-4 w-4 text-muted" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <form onSubmit={create} className="rounded-3xl bg-paper p-5 ring-1 ring-green/10">
          <h2 className="font-display text-xl font-semibold text-green">Start a circle</h2>
          <p className="mt-1 text-sm text-muted">The ayah you are on now becomes the ayah of the week. You can change it.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => setName(k === "Family" ? `${you ? you + "'s" : "Our"} family` : k === "Halaqah" ? "Our halaqah" : k === "Class" ? "Our class" : "Friends")}
                className="min-h-9 rounded-full px-3 text-sm text-green ring-1 ring-green/15 hover:ring-gold"
              >
                {k}
              </button>
            ))}
          </div>
          <label className="mt-3 block text-sm font-medium text-green">
            Circle name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required placeholder="Our family" className="mt-1 block min-h-11 w-full rounded-xl bg-parchment px-3 text-ink ring-1 ring-green/15 focus:outline-none focus:ring-gold" />
          </label>
          <label className="mt-3 block text-sm font-medium text-green">
            Your name
            <input value={you} onChange={(e) => setYou(e.target.value)} maxLength={40} required placeholder="Ali" className="mt-1 block min-h-11 w-full rounded-xl bg-parchment px-3 text-ink ring-1 ring-green/15 focus:outline-none focus:ring-gold" />
          </label>
          {error && <p className="mt-2 text-sm text-wrong">{error}</p>}
          <button disabled={busy} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-green font-semibold text-paper disabled:opacity-50">
            <Plus className="h-4 w-4" /> {busy ? "Starting…" : "Start the circle"}
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const c = code.trim().toUpperCase();
            if (c) router.push(`/c/${c}`);
          }}
          className="rounded-3xl bg-paper p-5 ring-1 ring-green/10"
        >
          <h2 className="font-display text-xl font-semibold text-green">Join with a code</h2>
          <p className="mt-1 text-sm text-muted">Got a link? Just open it. Or type the 6-letter code you were given.</p>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={6}
            placeholder="ABC123"
            className="mt-3 block min-h-12 w-full rounded-xl bg-parchment px-3 text-center font-mono text-2xl tracking-[0.3em] text-ink ring-1 ring-green/15 focus:outline-none focus:ring-gold"
          />
          <button className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gold font-semibold text-night">
            Join <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>

      <p className="px-1 text-xs text-muted">
        Circles only keep the names you choose and which days each person practised. No emails, no accounts.
      </p>
    </div>
  );
}
