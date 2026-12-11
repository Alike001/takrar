// Reciters whose word timings do not match their audio files (checked
// against the audio: wrong file length and no pause where each ayah starts),
// so a loop would land on the wrong words. Also the "with kids" track,
// which repeats every line itself and clashes with Takrar's own repeats.
// 158 Abdullah Ali Jabir · 174 Yasser ad-Dussary · 168 Minshawi with kids
// 173 is a streaming copy of Mishary.
export const UNRELIABLE_RECITERS = new Set([158, 174, 168, 173]);
export const DEFAULT_RECITER = 7; // Mishari al-Afasy: full coverage, verified timings
