"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type Recognizer = {
  lang: string;
  continuous: boolean;
  onresult: (event: { resultIndex: number; results: ArrayLike<SpeechResult> }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognizer;
  webkitSpeechRecognition?: new () => Recognizer;
};

const recognizerClass = () => {
  const view = window as SpeechWindow;
  return view.SpeechRecognition ?? view.webkitSpeechRecognition;
};

/** Speech to text by the browser itself (Chrome, Edge, Safari). Nothing reaches our API. */
export function useSpeech() {
  const supported = useSyncExternalStore(
    () => () => {},
    () => !!recognizerClass(),
    () => false,
  );
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = useRef<Recognizer | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  /** `onText` stays with this recording: the last words can arrive after it is stopped. */
  function start(lang: string, onText: (text: string) => void) {
    const Recognition = recognizerClass();
    if (!Recognition || active.current) return;
    const recognizer = new Recognition();
    recognizer.lang = lang;
    recognizer.continuous = true;
    recognizer.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result?.isFinal) onText(result[0].transcript.trim());
      }
    };
    recognizer.onerror = ({ error: reason }) => {
      if (reason === "aborted" || reason === "no-speech") return;
      setError(
        reason === "not-allowed" || reason === "service-not-allowed"
          ? "Your browser blocked the microphone. Allow it for this site, or type your answer."
          : "We couldn't hear you. Try again, or type your answer.",
      );
    };
    recognizer.onend = () => {
      active.current = null;
      setListening(false);
    };
    setError(null);
    active.current = recognizer;
    setListening(true);
    recognizer.start();
  }

  return { supported, listening, error, start, stop: () => active.current?.stop() };
}
