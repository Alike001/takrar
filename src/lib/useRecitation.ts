"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { align, normalize, type AlignOptions, type WordStatus } from "./arabic";

// The browser's own speech recognition (Chrome, Edge, Safari). Not in every
// browser's type definitions, so it is described here.
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<SpeechResult> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechResult = { isFinal: boolean; length?: number } & ArrayLike<{ transcript: string }>;

const words = (t: string) => t.trim().split(/\s+/).filter((w) => normalize(w).length > 0);

// The browser offers a few guesses for each stretch of speech. Take the one
// that fits the ayah best, so an everyday Arabic word does not win over
// the Quran word the reader actually said.
function bestGuess(res: SpeechResult, before: string[], expected: string[], opts: AlignOptions) {
  let best = words(res[0].transcript);
  let score = -1;
  for (let k = 0; k < (res.length ?? 1); k++) {
    const guess = words(res[k]?.transcript ?? "");
    const a = align([...before, ...guess], expected, opts);
    const sc = a.matched * 10 - a.status.filter((x) => x === "wrong").length;
    if (sc > score) {
      score = sc;
      best = guess;
    }
  }
  return best;
}

// Chrome on Android often sends each new result with everything said so far
// in it, not just the new words. When a result starts with what we already
// have, keep only what is new, so nothing is counted twice.
function joinOn(have: string[], next: string[]) {
  if (have.length && next.length >= have.length && have.every((w, i) => normalize(w) === normalize(next[i]))) return next;
  return [...have, ...next];
}

const SETTLE_MS = 1100; // a pause this long means the last word is finished
const GIVE_UP_MS = 2200; // after a wrong last word, a pause this long ends the try

function makeRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export const canListen = () =>
  typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

// Listens while the reader recites and lines what they say up with the words
// of the ayah. Words are revealed one by one; mistakes are marked as they happen.
export function useRecitation(
  expected: string[],
  onFinish?: (status: WordStatus[], heard: (string | null)[]) => void,
  options: { lead?: number; cue?: boolean } = {},
) {
  const { lead = 0, cue = false } = options;
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState<string[]>([]);
  const carried = useRef<string[]>([]); // words from earlier sessions (the browser restarts after silences)
  const sessionFinals = useRef(new Map<number, string[]>()); // this session's finished phrases, by result index
  const rec = useRef<Recognition | null>(null);
  const wanted = useRef(false); // the reader wants us listening
  const expectedRef = useRef(expected);
  const finishRef = useRef(onFinish);
  const optsRef = useRef({ lead, cue });
  useEffect(() => {
    expectedRef.current = expected;
    finishRef.current = onFinish;
    optsRef.current = { lead, cue };
  });

  const [settled, setSettled] = useState(true);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { status, next, heard } = useMemo(
    () => align(said, expected, { tentative: !settled, lead, cue }),
    [said, expected, settled, lead, cue],
  );
  const done = expected.length > 0 && next >= expected.length;

  const stop = useCallback(() => {
    wanted.current = false;
    if (endTimer.current) clearTimeout(endTimer.current);
    rec.current?.abort();
    rec.current = null;
    setListening(false);
  }, []);

  const start = useCallback(() => {
    const r = makeRecognition();
    if (!r) {
      setError("This browser can't listen. Try Chrome, Edge or Safari, or tap each word to check yourself.");
      return;
    }
    rec.current?.abort();
    carried.current = [];
    sessionFinals.current.clear();
    setSaid([]);
    setError(null);
    wanted.current = true;
    r.lang = "ar-SA";
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 5;
    r.onresult = (e) => {
      // Rebuild the whole transcript from every result each time, so a
      // phrase the browser sends again is never counted twice.
      const exp = expectedRef.current;
      const o = optsRef.current;
      const before = carried.current;
      let session: string[] = []; // this session's finished words
      let interim: string[] = [];
      for (let k = 0; k < e.results.length; k++) {
        const res = e.results[k];
        if (res.isFinal) {
          if (!sessionFinals.current.has(k)) sessionFinals.current.set(k, bestGuess(res, [...before, ...session], exp, o));
          session = joinOn(session, sessionFinals.current.get(k)!);
        } else {
          const guess = bestGuess(res, [...before, ...session, ...interim], exp, { ...o, tentative: true });
          interim = joinOn([...session, ...interim], guess).slice(session.length);
        }
      }
      const finals = [...before, ...session];
      const now = [...finals, ...interim];
      setSaid(now);
      // The last word may still be mid-speech: judge it only after a pause.
      setSettled(interim.length === 0);
      if (settleTimer.current) clearTimeout(settleTimer.current);
      if (interim.length) settleTimer.current = setTimeout(() => setSettled(true), SETTLE_MS);
      const result = align(now, exp, { ...o, tentative: interim.length > 0 });
      const finish = (a: typeof result) => {
        if (!wanted.current) return;
        wanted.current = false;
        rec.current = null;
        r.abort();
        setListening(false);
        finishRef.current?.(a.status, a.heard);
      };
      if (endTimer.current) clearTimeout(endTimer.current);
      if (result.next >= exp.length) finish(result);
      else {
        // The last word was said wrong and the reader has gone quiet:
        // end this try so they can put it right.
        const settledResult = align(now, exp, o);
        if (settledResult.status[exp.length - 1] === "wrong") {
          endTimer.current = setTimeout(() => finish(settledResult), GIVE_UP_MS);
        }
      }
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        wanted.current = false;
        setError("Takrar needs the microphone to hear you. Allow it in your browser and try again.");
      } else if (e.error === "network") {
        wanted.current = false;
        setError("Listening needs an internet connection.");
      }
    };
    // Browsers end a session after a silence; carry on if the reader hasn't finished.
    r.onend = () => {
      if (wanted.current && rec.current === r) {
        carried.current = [...carried.current, ...[...sessionFinals.current.entries()].sort((a, b) => a[0] - b[0]).flatMap(([, w]) => w)];
        sessionFinals.current.clear();
        try {
          r.start();
        } catch {
          setListening(false);
        }
      } else setListening(false);
    };
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setError("Could not start listening. Tap again.");
    }
  }, []);

  useEffect(
    () => () => {
      rec.current?.abort();
      if (settleTimer.current) clearTimeout(settleTimer.current);
      if (endTimer.current) clearTimeout(endTimer.current);
    },
    [],
  );

  const reset = useCallback(() => {
    carried.current = [];
    sessionFinals.current.clear();
    setSaid([]);
  }, []);

  return { start, stop, reset, listening, error, status, heardFor: heard, next, done, heard: said.slice(-6).join(" ") };
}

export type { WordStatus };
