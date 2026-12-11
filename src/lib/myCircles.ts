"use client";

// The circles this device belongs to, kept on the device.
export type MyCircle = { code: string; name: string; member: string; you: string; token?: string };
const KEY = "takrar:circles";

export function myCircles(): MyCircle[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function saveCircle(c: MyCircle) {
  const list = myCircles().filter((x) => x.code !== c.code);
  localStorage.setItem(KEY, JSON.stringify([c, ...list].slice(0, 10)));
}

export function leaveCircle(code: string) {
  localStorage.setItem(KEY, JSON.stringify(myCircles().filter((x) => x.code !== code)));
}
