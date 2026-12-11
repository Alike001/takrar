"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, GraduationCap, Mic, Pencil, Share2, Users } from "lucide-react";
import type { Chapter, VersePayload } from "@/lib/types";
import { myCircles, saveCircle, type MyCircle } from "@/lib/myCircles";
import AyahPicker from "./AyahPicker";
import { StarMark } from "./Logo";

type Board = {
  code: string;
  name: string;
  ayah: string;
  note: string;
  members: { id: string; name: string; days: number; onAyah: boolean; recited: boolean; lastDay: string | null }[];
};

export default function CircleBoard({ code, fresh }: { code: string; fresh: boolean }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<MyCircle | null>(() => myCircles().find((c) => c.code === code) ?? null);
  const [you, setYou] = useState(() => myCircles()[0]?.you ?? "");
  const [verse, setVerse] = useState<VersePayload | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [picking, setPicking] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/circles/${code}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setBoard(d);
        if (me && me.name !== d.name) saveCircle({ ...me, name: d.name });
      })
      .catch((e: Error) => setError(e.message || "Could not open this circle."));
  }, [code, me]);

  useEffect(() => {
    load();
    fetch("/api/chapters").then((r) => r.json()).then((d) => Array.isArray(d) && setChapters(d));
  }, [load]);

  const ayah = board?.ayah;
  useEffect(() => {
    if (!ayah) return;
    fetch(`/api/verse?key=${ayah}&reciter=7&lang=en`).then((r) => r.json()).then((d) => d.words && setVerse(d));
  }, [ayah]);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch(`/api/circles/${code}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: you }),
    });
    const d = await r.json();
    if (!r.ok) return setError(d.error);
    const mine = { code, name: board?.name ?? code, member: d.member, you };
    saveCircle(mine);
    setMe(mine);
    load();
  };

  const setAyah = async (key: string) => {
    setPicking(false);
    if (!me?.token) return;
    await fetch(`/api/circles/${code}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: me.token, ayah: key }),
    });
    setVerse(null);
    load();
  };

  const share = async () => {
    const url = `${window.location.origin}/c/${code}`;
    const text = `Join our circle "${board?.name}" on Takrar and memorise this week's ayah with us.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: board?.name, text, url });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (error && !board) {
    return (
      <div className="rounded-3xl bg-paper p-8 text-center ring-1 ring-green/10">
        <p className="text-wrong">{error}</p>
        <Link href="/circles" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-green px-5 text-paper">
          Back to Circles
        </Link>
      </div>
    );
  }
  if (!board) return <div className="h-96 animate-pulse rounded-[28px] bg-paper" aria-label="Loading" />;

  const chapter = chapters.find((c) => c.id === Number(board.ayah.split(":")[0]));
  const doneCount = board.members.filter((m) => m.recited).length;
  const wa = `https://wa.me/?text=${encodeURIComponent(`Join our circle "${board.name}" on Takrar: ${typeof window !== "undefined" ? window.location.origin : ""}/c/${code}`)}`;

  return (
    <div className="space-y-4">
      <header className="pattern-night rounded-[28px] p-5 text-paper sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gold">
              <Users className="h-4 w-4" /> Circle · <span className="font-mono">{code}</span>
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold">{board.name}</h1>
            <p className="mt-1 text-sm text-paper/75">
              {board.members.length} {board.members.length === 1 ? "member" : "members"} · {doneCount} can recite this week&apos;s ayah
            </p>
          </div>
          <button onClick={share} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-gold px-4 text-sm font-semibold text-night">
            {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />} {copied ? "Copied" : "Invite"}
          </button>
        </div>
        {fresh && (
          <p className="mt-4 rounded-2xl bg-paper/10 p-3 text-sm">
            Your circle is ready. Invite your family or class: send the link, or tell them the code <b className="font-mono">{code}</b>.{" "}
            <a href={wa} target="_blank" rel="noreferrer" className="font-semibold text-gold underline">
              Share on WhatsApp
            </a>
          </p>
        )}
      </header>

      {/* Ayah of the week */}
      <section className="frame-illuminated rounded-[28px] bg-paper p-5 sm:p-7">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-gold">Ayah of the week</p>
          {me?.token && (
            <button onClick={() => setPicking(true)} className="flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-green ring-1 ring-green/15 hover:ring-gold">
              <Pencil className="h-3.5 w-3.5" /> Change
            </button>
          )}
        </div>
        <p className="mt-1 font-display text-xl font-semibold text-green">
          {chapter?.name ?? "…"} <span className="font-sans text-base font-normal text-muted">{board.ayah}</span>
        </p>
        {verse ? (
          <>
            <p className="quran mt-3 text-center text-3xl leading-[2.1] text-ink">{verse.words.map((w) => w.text).join(" ")}</p>
            <p className="mt-2 text-center text-sm text-muted">{verse.translation}</p>
          </>
        ) : (
          <div className="mt-3 h-20 animate-pulse rounded-2xl bg-green-soft" />
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link href={`/loop?v=${board.ayah}`} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-green font-semibold text-paper">
            <GraduationCap className="h-4 w-4" /> Memorise it
          </Link>
          <Link href={`/loop?v=${board.ayah}`} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-gold font-semibold text-night">
            <Mic className="h-4 w-4" /> Recite it
          </Link>
        </div>
      </section>

      {!me && (
        <form onSubmit={join} className="rounded-3xl bg-gold-soft/70 p-5 ring-1 ring-gold/40">
          <p className="font-display text-lg font-semibold text-green">Join {board.name}</p>
          <p className="text-sm text-muted">Your name is all it takes. Then your practice shows here for the circle.</p>
          <div className="mt-3 flex gap-2">
            <input value={you} onChange={(e) => setYou(e.target.value)} required maxLength={40} placeholder="Your name" className="min-h-12 min-w-0 flex-1 rounded-xl bg-paper px-3 ring-1 ring-green/15 focus:outline-none focus:ring-gold" />
            <button className="min-h-12 rounded-full bg-green px-5 font-semibold text-paper">Join</button>
          </div>
          {error && <p className="mt-2 text-sm text-wrong">{error}</p>}
        </form>
      )}

      {/* Who practised */}
      <section className="rounded-3xl bg-paper p-5 ring-1 ring-green/10">
        <h2 className="font-display text-lg font-semibold text-green">This week</h2>
        <ul className="mt-3 divide-y divide-green/10">
          {board.members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-3">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-semibold ${m.recited ? "bg-gold text-night" : "bg-green-soft text-green"}`}>
                {m.recited ? <StarMark className="h-5 w-5" /> : m.name[0]?.toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-green">
                  {m.name}
                  {me?.member === m.id ? <span className="font-normal text-muted"> (you)</span> : null}
                </p>
                <p className="text-xs text-muted">
                  {m.recited ? "Recited this week's ayah" : m.onAyah ? "Practising this week's ayah" : "Not started this week's ayah"}
                  {" · "}
                  {m.days} {m.days === 1 ? "day" : "days"} this week
                </p>
              </div>
              <span className="flex gap-0.5" aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => (
                  <span key={i} className={`h-2.5 w-2.5 rotate-45 rounded-[2px] ${i < m.days ? "bg-gold" : "bg-green/10"}`} />
                ))}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
          <Copy className="h-3.5 w-3.5" /> Anything you read, memorise or recite in Takrar on this device counts here.
        </p>
      </section>

      {picking && <AyahPicker chapters={chapters} kids={false} onPick={setAyah} onClose={() => setPicking(false)} />}
    </div>
  );
}
