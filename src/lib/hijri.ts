// The Islamic (Umm al-Qura) date from the phone's own calendar support.
export function hijri(d = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "numeric" }).formatToParts(d);
    const day = Number(parts.find((p) => p.type === "day")?.value);
    const month = Number(parts.find((p) => p.type === "month")?.value);
    return Number.isFinite(day) && Number.isFinite(month) ? { day, month } : null;
  } catch {
    return null;
  }
}

export const isRamadan = (d = new Date()) => hijri(d)?.month === 9;
