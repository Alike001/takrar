"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PAUSE, align, normalize, onlySure, plainWord, type AlignOptions, type WordStatus } from "./arabic";
import { earOn, earReady, earSupported, hear, loadEar, openMic } from "./quranEar";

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
const QUIET_MS = 5000; // most of the ayah heard, then this long in silence: the reader has finished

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
  options: { lead?: number; cue?: boolean; vowelled?: string[] } = {},
) {
  const { lead = 0, cue = false, vowelled } = options;
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState<string[]>([]);
  const carried = useRef<string[]>([]); // words from earlier sessions (the browser restarts after silences)
  const sessionFinals = useRef(new Map<number, string[]>()); // this session's finished phrases, by result index
  const rec = useRef<Recognition | null>(null);
  const wanted = useRef(false); // the reader wants us listening
  const expectedRef = useRef(expected);
  const finishRef = useRef(onFinish);
  // With the vowelled ayah and the Quran listener ready, the reader is held
  // to the exact letters and vowels.
  const strictKey = vowelled?.map(plainWord).join(" ") ?? "";
  const strict = useMemo(() => (strictKey && strictKey.split(" ").length === expected.length ? { vowelled: strictKey.split(" ") } : undefined), [strictKey, expected.length]);
  const [checking, setChecking] = useState(false); // a phrase is being checked
  const [engine, setEngine] = useState<"quran" | "browser">("browser");
  const optsRef = useRef<AlignOptions>({ lead, cue });
  const strictRef = useRef(strict);
  useEffect(() => {
    expectedRef.current = expected;
    finishRef.current = onFinish;
    optsRef.current = { lead, cue };
    strictRef.current = strict;
  });
  const mic = useRef<{ close: (sendRest?: boolean) => void } | null>(null);
  const quranRun = useRef(0);

  const [settled, setSettled] = useState(true);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { status: judged, next, heard } = useMemo(
    () => align(said, expected, { tentative: !settled, lead, cue, strict: engine === "quran" ? strict : undefined }),
    [said, expected, settled, lead, cue, strict, engine],
  );
  const status = useMemo(() => (engine === "quran" ? onlySure(judged) : judged), [judged, engine]);
  const done = expected.length > 0 && next >= expected.length;
  const finishQuran = useRef<(() => void) | null>(null);
  const NOTHING = "Takrar did not hear you. Come closer to the microphone, then try again.";

  const stop = useCallback(() => {
    wanted.current = false;
    if (endTimer.current) clearTimeout(endTimer.current);
    rec.current?.abort();
    rec.current = null;
    mic.current?.close(false);
    mic.current = null;
    setListening(false);
  }, []);

  // ---- The Quran listener: phrases cut at pauses, written down on the device.
  const startQuran = useCallback(async () => {
    mic.current?.close(false);
    rec.current?.abort();
    carried.current = [];
    setSaid([]);
    setSettled(true);
    setError(null);
    setEngine("quran");
    wanted.current = true;
    const run = ++quranRun.current;
    let now: string[] = [];
    let chain = Promise.resolve();
    let queued = 0;
    let speaking = false;
    let asked = false; // the reader tapped "I've finished"
    setChecking(false);

    const evaluate = () => {
      if (run !== quranRun.current || !wanted.current) return;
      const exp = expectedRef.current;
      const o = { ...optsRef.current, strict: strictRef.current };
      setSaid(now);
      setSettled(queued === 0);
      setChecking(queued > 0);
      const tentative = queued > 0;
      const result = align(now, exp, { ...o, tentative });
      const finish = (a: typeof result) => {
        if (!wanted.current || run !== quranRun.current) return;
        wanted.current = false;
        mic.current?.close(false);
        mic.current = null;
        setListening(false);
        if (!now.length) return setError(NOTHING);
        // Words never reached are left out, or were said but not made out.
        finishRef.current?.(onlySure(a.status.map((s) => (s === "pending" ? "missed" : s))), a.heard);
      };
      if (endTimer.current) clearTimeout(endTimer.current);
      if (!tentative && (asked || result.next >= exp.length)) finish(result);
      else if (!tentative && result.status[exp.length - 1] === "wrong") {
        endTimer.current = setTimeout(() => finish(align(now, exp, o)), GIVE_UP_MS);
      } else if (!tentative && !speaking && now.filter((w) => w !== PAUSE).length >= exp.length * 0.6) {
        endTimer.current = setTimeout(() => finish(align(now, exp, o)), QUIET_MS);
      }
    };
    finishQuran.current = () => {
      asked = true;
      mic.current?.close(true); // sends what was still being said
      mic.current = null;
      evaluate();
    };

    try {
      const opened = await openMic((p) => {
        if (run !== quranRun.current) return;
        queued++;
        chain = chain.then(async () => {
          const text = await hear(p.audio);
          if (run !== quranRun.current) return;
          queued--;
          if (text === null) setError("Takrar could not check that part. Say it again.");
          else {
            const w = words(text);
            if (w.length) {
              now = p.paused ? [...now, ...w, PAUSE] : [...now, ...w];
              setError(null);
            }
          }
          evaluate();
        });
        evaluate();
      }, (talking) => {
        speaking = talking;
        // Still reciting: do not end on them.
        if (talking && endTimer.current) clearTimeout(endTimer.current);
      });
      // Stopped, or started again, while the browser was asking about the mic.
      if (run !== quranRun.current || !wanted.current) return opened.close(false);
      mic.current = opened;
      setListening(true);
    } catch {
      wanted.current = false;
      setError("Takrar needs the microphone to hear you. Allow it in your browser and try again.");
    }
  }, []);

  const start = useCallback(() => {
    if (earReady() && earOn() && strictRef.current) return void startQuran();
    setEngine("browser");
    const r = makeRecognition();
    if (!r && earSupported() && strictRef.current) {
      // No speech in this browser: get the Quran listener, then listen.
      setError(null);
      wanted.current = true;
      setListening(true);
      loadEar().then(
        () => {
          if (wanted.current) void startQuran();
        },
        () => {
          wanted.current = false;
          setListening(false);
          setError("Could not get the Quran listener. Check the connection and try again.");
        },
      );
      return;
    }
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
  }, [startQuran]);

  useEffect(
    () => () => {
      wanted.current = false;
      rec.current?.abort();
      mic.current?.close(false);
      if (settleTimer.current) clearTimeout(settleTimer.current);
      if (endTimer.current) clearTimeout(endTimer.current);
    },
    [],
  );

  // "I've finished": end here, whatever was or was not picked up. Words the
  // browser's listener did not get are left for the reader to judge.
  const finishNow = () => {
    if (!wanted.current) return;
    if (engine === "quran") return finishQuran.current?.();
    const a = align(said, expected, { lead, cue });
    stop();
    if (!said.length) return setError(NOTHING);
    finishRef.current?.(a.status.map((s) => (s === "ok" || s === "fixed" ? s : "unsure")), a.heard);
  };

  const reset = useCallback(() => {
    carried.current = [];
    sessionFinals.current.clear();
    setSaid([]);
  }, []);

  return {
    start,
    stop,
    finishNow,
    reset,
    listening,
    error,
    status,
    heardFor: heard,
    next,
    done,
    engine,
    checking: listening && checking,
    heard: said.filter((w) => w !== PAUSE).slice(-6).join(" "),
  };
}

export type { WordStatus };
