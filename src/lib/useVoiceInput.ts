"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

// Browser prefixes for SpeechRecognition (not yet standardized). We type
// minimally against the shapes we actually use so we don't pull in ambient
// DOM types that diverge across TS versions.
type RecognitionEvent = {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
};

type RecognitionErrorEvent = { error: string; message?: string };

interface RecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionCtor = new () => RecognitionLike;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface UseVoiceInputOptions {
  /** Called on every interim + final transcript update. */
  onTranscript?: (text: string, isFinal: boolean) => void;
  /** Called once with the final transcript when the user stops speaking. */
  onFinal?: (text: string) => void;
}

/**
 * Web Speech API hook. Safe on browsers without support: `supported` will be
 * false and `start()` will no-op. We keep running text in a ref so onend can
 * fire a single `onFinal` even if the user didn't hit a pause.
 */
export function useVoiceInput({ onTranscript, onFinal }: UseVoiceInputOptions = {}) {
  const [listening, setListening] = useState(false);
  const supported = useSyncExternalStore(
    () => () => {},
    () => getRecognitionCtor() !== null,
    () => false,
  );
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const finalTextRef = useRef("");

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Safari occasionally throws when aborting an idle recognizer; ignore.
      }
    }

    finalTextRef.current = "";
    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang =
      typeof navigator !== "undefined" && navigator.language
        ? navigator.language
        : "en-US";

    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const chunk = result[0].transcript;
        if (result.isFinal) {
          finalTextRef.current += chunk;
        } else {
          interim += chunk;
        }
      }
      const combined = (finalTextRef.current + interim).trim();
      if (combined) onTranscript?.(combined, false);
    };

    rec.onerror = (e) => {
      setError(e.error ?? "speech_error");
      setListening(false);
    };

    rec.onend = () => {
      setListening(false);
      const final = finalTextRef.current.trim();
      if (final) {
        onTranscript?.(final, true);
        onFinal?.(final);
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setError(null);
      setListening(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setListening(false);
    }
  }, [onTranscript, onFinal]);

  const toggle = useCallback(() => {
    if (listening) stop();
    else start();
  }, [listening, start, stop]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  return { supported, listening, error, start, stop, toggle };
}
