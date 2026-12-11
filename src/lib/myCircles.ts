"use client";

import { useSyncExternalStore } from "react";

// The circles this device belongs to, kept on the device. Read through a
// store so every page sees the same list, even one kept alive in the
// background and shown again on Back.
export type MyCircle = { code: string; name: string; member: string; you: string; token?: string };
const KEY = "takrar:circles";
const EMPTY: MyCircle[] = [];
const listeners = new Set<() => void>();
let raw: string | null = null;
let value: MyCircle[] = EMPTY;

export function myCircles(): MyCircle[] {
  let now = "[]";
  try {
    now = localStorage.getItem(KEY) ?? "[]";
  } catch {}
  if (now !== raw) {
    raw = now;
    try {
      const v = JSON.parse(now);
      value = Array.isArray(v) ? v : EMPTY;
    } catch {
      value = EMPTY;
    }
  }
  return value;
}

function write(list: MyCircle[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
  listeners.forEach((l) => l());
}

export function saveCircle(c: MyCircle) {
  const old = myCircles().find((x) => x.code === c.code);
  write([{ ...old, ...c }, ...myCircles().filter((x) => x.code !== c.code)].slice(0, 10));
}

export function leaveCircle(code: string) {
  write(myCircles().filter((x) => x.code !== code));
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useMyCircles() {
  return useSyncExternalStore(subscribe, myCircles, () => EMPTY);
}
