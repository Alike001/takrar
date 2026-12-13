"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PAUSE, align, normalize, type AlignOptions, type Alignment, type WordStatus } from "./arabic";
import { confirm, join, read, type Heard } from "./ctc";
import { hear, listenerSupported, openMic, wakeListener } from "./listener";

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

// After the server listener fails twice, use the browser's own for a while.
let serverDownUntil = 0;

function makeRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export const canListen = () =>
  typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

// Listens while the reader recites and lines what they say up with the words
// of the ayah. Words are revealed one by one; mistakes are marked as they
// happen. The try only ends once every word has been heard (or a word was
// said wrong and the reader stopped there): there is no way to pass a word
// without saying it.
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
  const [engine, setEngine] = useState<"quran" | "browser">("quran");
  const [checking, setChecking] = useState(false); // waiting for the listener
  const [served, setServed] = useState<Alignment | null>(null); // the Quran listener's judgement
  const optsRef = useRef<AlignOptions>({ lead, cue });
  useEffect(() => {
    expectedRef.current = expected;
    finishRef.current = onFinish;
    optsRef.current = { lead, cue };
  });
  const mic = useRef<{ close: (sendRest?: boolean) => void } | null>(null);
  const run = useRef(0);

  const [settled, setSettled] = useState(true);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const browserJudged = useMemo(() => align(said, expected, { tentative: !settled, lead, cue }), [said, expected, settled, lead, cue]);
  const judged = engine === "quran" && served ? served : browserJudged;
  const { status, next, heard } = judged;
  const done = expected.length > 0 && next >= expected.length;
  const NOTHING = "Takrar did not hear you. Come closer to the microphone, then try again.";

  const stop = useCallback(() => {
    wanted.current = false;
    run.current++;
    if (endTimer.current) clearTimeout(endTimer.current);
    rec.current?.abort();
    rec.current = null;
    mic.current?.close(false);
    mic.current = null;
    setListening(false);
    setChecking(false);
  }, []);

  // ---- The Quran listener on Takrar's server --------------------------
  // Each phrase goes to the server when the reader pauses; while they are
  // still speaking, what they have said so far goes too, so words show as
  // they are said.
  const startServer = useCallback(async (fallback: () => void) => {
    mic.current?.close(false);
    rec.current?.abort();
    carried.current = [];
    setSaid([]);
    setServed(null);
    setSettled(true);
    setError(null);
    setEngine("quran");
    setChecking(false);
    wanted.current = true;
    const myRun = ++run.current;
    const finals: (Heard | undefined)[] = []; // what each phrase was heard as, in order
    let partial: { id: number; h: Heard } | null = null;
    let speakingId = 0; // the phrase being said now
    let inFlight = 0; // phrases sent, not yet back
    let partialBusy = false;
    let speaking = false;
    let failures = 0;
    const live = () => myRun === run.current && wanted.current;

    const finish = (a: Alignment, words: string[]) => {
      if (!live()) return;
      wanted.current = false;
      mic.current?.close(false);
      mic.current = null;
      setListening(false);
      setChecking(false);
      if (!words.length) return setError(NOTHING);
      finishRef.current?.(a.status.map((s) => (s === "pending" ? "missed" : s)), a.heard);
    };

    const evaluate = () => {
      if (!live()) return;
      const all = finals.filter((x): x is Heard => !!x);
      const exp = expectedRef.current;
      const tentative = inFlight > 0 || !!partial || speaking;
      const judgeFrom = (start: number) => {
        const parts = all.slice(start);
        const h = join(partial ? [...parts, partial.h] : parts);
        const words = read(h);
        let a = confirm(h, align(words, exp, { ...optsRef.current, letters: true, tentative }), exp);
        if (partial) {
          // Words still being said can turn a word green, but never red:
          // a word cut off mid-way looks like a mistake until it is finished.
          const sure = read(join(parts)).length;
          a = { ...a, status: a.status.map((s, k) => ((s === "wrong" || s === "missed") && (a.at[k] ?? a.said.length) >= sure ? "pending" : s)) };
          const first = a.status.findIndex((s) => s === "pending");
          if (first >= 0 && first < a.next) a = { ...a, next: first };
        }
        const good = a.status.filter((s) => s === "ok" || s === "fixed").length;
        const bad = a.status.filter((s) => s === "wrong" || s === "missed").length;
        return { a, words, parts, score: good - 2 * bad };
      };
      // A reader who slips and starts the ayah again is judged on the fresh
      // start, so a mistake they have already put right is not held against them.
      let best = judgeFrom(0);
      for (let start = 1; start < all.length + (partial ? 1 : 0); start++) {
        const c = judgeFrom(start);
        if (c.score > best.score) best = c;
      }
      const { a, words, parts } = best;
      // Show what was heard once each phrase is finished, not half-words.
      setSaid(partial ? read(join(parts)) : words);
      setServed(a);
      setChecking(inFlight > 0 && !partial);
      if (endTimer.current) clearTimeout(endTimer.current);
      if (tentative) return;
      if (a.next >= exp.length) finish(a, words);
      else if (a.status[a.next] === "wrong") {
        // Said a word wrong and stopped there: end the try so they can put
        // it right (a little longer mid-ayah, in case they are thinking).
        endTimer.current = setTimeout(() => finish(a, words), a.next === exp.length - 1 ? GIVE_UP_MS : 5000);
      }
    };

    const failed = () => {
      failures++;
      if (failures < 2) return;
      serverDownUntil = Date.now() + 120_000;
      if (!live()) return;
      stop();
      fallback();
    };

    try {
      const opened = await openMic(
        (p) => {
          if (!live()) return;
          const id = speakingId++;
          inFlight++;
          const send = (tries: number): Promise<void> =>
            hear(p.audio).then(
              (h) => {
                finals[id] = h;
              },
              () => (tries > 0 ? send(tries - 1) : failed()),
            );
          void send(1).finally(() => {
            inFlight--;
            if (partial?.id === id) partial = null;
            evaluate();
          });
          evaluate();
        },
        (talking) => {
          speaking = talking;
          if (talking && endTimer.current) clearTimeout(endTimer.current);
          if (!talking) evaluate();
        },
        (audio) => {
          if (!live() || partialBusy) return;
          const id = speakingId;
          partialBusy = true;
          hear(audio)
            .then(
              (h) => {
                if (finals[id] === undefined && id >= speakingId) partial = { id, h };
              },
              () => {},
            )
            .finally(() => {
              partialBusy = false;
              evaluate();
            });
        },
      );
      // Stopped, or started again, while the browser was asking about the mic.
      if (!live()) return opened.close(false);
      mic.current = opened;
      setListening(true);
    } catch {
      wanted.current = false;
      setError("Takrar needs the microphone to hear you. Allow it in your browser and try again.");
    }
  }, [stop]);

  // ---- The browser's own speech recognition (when the server is out of reach)
  const startBrowser = useCallback(() => {
    setEngine("browser");
    setServed(null);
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

  const start = useCallback(() => {
    if (listenerSupported() && Date.now() > serverDownUntil)
      return void startServer(() => {
        if (canListen()) startBrowser();
        else setError("Takrar's listener can't be reached. Check your connection and try again.");
      });
    startBrowser();
  }, [startServer, startBrowser]);

  // Wake the listener on Takrar's server now, so it is ready when the
  // reader presses Recite.
  useEffect(() => {
    if (listenerSupported()) wakeListener();
  }, []);

  useEffect(
    () => () => {
      wanted.current = false;
      run.current++;
      rec.current?.abort();
      mic.current?.close(false);
      if (settleTimer.current) clearTimeout(settleTimer.current);
      if (endTimer.current) clearTimeout(endTimer.current);
    },
    [],
  );

  const reset = useCallback(() => {
    carried.current = [];
    sessionFinals.current.clear();
    setSaid([]);
    setServed(null);
  }, []);

  return {
    start,
    stop,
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

export const listens = () => listenerSupported() || canListen();

export type { WordStatus };
