"use client";

import { myCircles } from "./myCircles";

// When the reader is signed in with Quran ID, ayat they read, memorise or
// recite are sent to Quran.com in small batches: they count toward the
// reader's streak there, and Quran.com knows where to continue.
let signedIn = false;
const queue = new Map<string, number>(); // ayah key -> seconds spent
let last: string | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

export function setSignedIn(on: boolean) {
  signedIn = on;
}

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

// Join neighbouring ayat of a surah into ranges: 18:1-18:5.
function ranges(keys: string[]) {
  const sorted = keys.map((k) => k.split(":").map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out: [number, number, number][] = [];
  for (const [c, v] of sorted) {
    const r = out.at(-1);
    if (r && r[0] === c && v <= r[2] + 1) r[2] = Math.max(r[2], v);
    else out.push([c, v, v]);
  }
  return out.map(([c, a, b]) => `${c}:${a}-${c}:${b}`);
}

export function flush() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!signedIn || (!queue.size && !last)) return;
  const seconds = [...queue.values()].reduce((a, b) => a + b, 0);
  const body = JSON.stringify({ ranges: ranges([...queue.keys()]), seconds: Math.max(1, Math.round(seconds)), key: last, tz: tz() });
  queue.clear();
  last = null;
  if (typeof navigator.sendBeacon === "function" && document.visibilityState === "hidden") {
    navigator.sendBeacon("/api/sync", new Blob([body], { type: "application/json" }));
  } else {
    fetch("/api/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  }
}

export type Kind = "read" | "listen" | "memorise" | "recite" | "clean";

// Practice also shows in any circle (family, halaqah, class) this device joined.
const circleQueue = new Set<string>(); // "ayah|kind"
let circleTimer: ReturnType<typeof setTimeout> | null = null;
function flushCircles() {
  if (circleTimer) clearTimeout(circleTimer);
  circleTimer = null;
  const members = myCircles().map((c) => c.member);
  if (!members.length || !circleQueue.size) return circleQueue.clear();
  const items = [...circleQueue].map((x) => {
    const [ayah, kind] = x.split("|");
    return { ayah, kind };
  });
  circleQueue.clear();
  const body = JSON.stringify({ members, items });
  if (document.visibilityState === "hidden" && navigator.sendBeacon) {
    navigator.sendBeacon("/api/circles/log", new Blob([body], { type: "application/json" }));
  } else {
    fetch("/api/circles/log", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  }
}

export function track(key: string, seconds: number, kind: Kind = "read") {
  if (!/^\d{1,3}:\d{1,3}$/.test(key)) return;
  if (myCircles().length) {
    circleQueue.add(`${key}|${kind}`);
    if (!circleTimer) circleTimer = setTimeout(flushCircles, kind === "clean" ? 500 : 8000);
  }
  if (!signedIn) return;
  queue.set(key, (queue.get(key) ?? 0) + seconds);
  last = key;
  if (!timer) timer = setTimeout(flush, 15_000);
}

if (typeof window !== "undefined") {
  const both = () => {
    flush();
    flushCircles();
  };
  window.addEventListener("pagehide", both);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && both());
}
