"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { align, type WordStatus } from "./arabic";

// The browser's own speech recognition (Chrome, Edge, Safari). Not in every
// browser's type definitions, so it is described here.
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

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
export function useRecitation(expected: string[], onFinish?: (status: WordStatus[]) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState<string[]>([]);
  const finalWords = useRef<string[]>([]); // kept across browser restarts
  const rec = useRef<Recognition | null>(null);
  const wanted = useRef(false); // the reader wants us listening
  const expectedRef = useRef(expected);
  const finishRef = useRef(onFinish);
  useEffect(() => {
    expectedRef.current = expected;
    finishRef.current = onFinish;
  });

  const { status, next } = useMemo(() => align(said, expected), [said, expected]);
  const done = expected.length > 0 && next >= expected.length;

  const stop = useCallback(() => {
    wanted.current = false;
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
    finalWords.current = [];
    setSaid([]);
    setError(null);
    wanted.current = true;
    r.lang = "ar-SA";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let interim = "";
      for (let k = e.resultIndex; k < e.results.length; k++) {
        const res = e.results[k];
        if (res.isFinal) finalWords.current.push(...res[0].transcript.trim().split(/\s+/).filter(Boolean));
        else interim += ` ${res[0].transcript}`;
      }
      const now = [...finalWords.current, ...interim.trim().split(/\s+/).filter(Boolean)];
      setSaid(now);
      const result = align(now, expectedRef.current);
      if (result.next >= expectedRef.current.length && wanted.current) {
        wanted.current = false;
        rec.current = null;
        r.abort();
        setListening(false);
        finishRef.current?.(result.status);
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

  useEffect(() => () => rec.current?.abort(), []);

  const reset = useCallback(() => {
    finalWords.current = [];
    setSaid([]);
  }, []);

  return { start, stop, reset, listening, error, status, next, done, heard: said.slice(-4).join(" ") };
}

export type { WordStatus };
