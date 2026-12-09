"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SpeechStatus = "idle" | "reading" | "paused" | "done";

export interface SpeechController {
  status: SpeechStatus;
  voices: SpeechSynthesisVoice[];
  speakFrom(text: string, wordIndex?: number): void;
  toggle(): void;
  stop(): void;
  setRate(rate: number): void;
  setVoice(index: number): void;
}

/**
 * Read-aloud controller built on the Web Speech API with word-level
 * tracking (onboundary) so the UI can highlight the spoken word.
 */
export function useSpeech(handlers?: {
  onWord?: (index: number) => void;
  onDone?: () => void;
}): SpeechController {
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const wordsRef = useRef<string[]>([]);
  const textRef = useRef("");
  const indexRef = useRef(0);
  const rateRef = useRef(1);
  const voiceRef = useRef(0);
  const pausedRef = useRef(false);
  const activeRef = useRef(false);
  const genRef = useRef(0);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis.cancel();
    };
  }, []);

  const speakFrom = useCallback((text: string, wordIndex = 0) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();

    const words = text.split(/\s+/).filter(Boolean);
    if (words.length === 0) return;
    wordsRef.current = words;
    textRef.current = text;
    indexRef.current = Math.min(Math.max(0, wordIndex), words.length - 1);

    const rest = words.slice(indexRef.current).join(" ");
    const gen = ++genRef.current;
    const utter = new SpeechSynthesisUtterance(rest);
    utter.rate = rateRef.current;
    const voice = synth.getVoices()[voiceRef.current];
    if (voice) utter.voice = voice;

    utter.onboundary = (event) => {
      if (event.name && event.name !== "word") return;
      const spoken = rest.slice(0, event.charIndex);
      const rel = spoken.split(/\s+/).filter(Boolean).length;
      const abs = indexRef.current + rel;
      indexRef.current = abs;
      handlersRef.current?.onWord?.(abs);
    };
    utter.onend = () => {
      if (genRef.current !== gen || pausedRef.current) return;
      indexRef.current = 0;
      activeRef.current = false;
      setStatus("done");
      handlersRef.current?.onDone?.();
    };
    utter.onerror = () => {
      if (genRef.current !== gen) return;
      activeRef.current = false;
      setStatus("idle");
    };

    activeRef.current = true;
    pausedRef.current = false;
    setStatus("reading");
    synth.speak(utter);
  }, []);

  const toggle = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    if (status === "reading") {
      synth.pause();
      pausedRef.current = true;
      setStatus("paused");
    } else if (status === "paused") {
      pausedRef.current = false;
      setStatus("reading");
      synth.resume();
    } else if (wordsRef.current.length > 0) {
      speakFrom(textRef.current, indexRef.current);
    }
  }, [status, speakFrom]);

  const stop = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    genRef.current += 1;
    window.speechSynthesis.cancel();
    activeRef.current = false;
    pausedRef.current = false;
    setStatus("idle");
  }, []);

  const setRate = useCallback(
    (rate: number) => {
      rateRef.current = rate;
      if (activeRef.current) speakFrom(textRef.current, indexRef.current);
    },
    [speakFrom],
  );

  const setVoice = useCallback(
    (index: number) => {
      voiceRef.current = index;
      if (activeRef.current) speakFrom(textRef.current, indexRef.current);
    },
    [speakFrom],
  );

  return { status, voices, speakFrom, toggle, stop, setRate, setVoice };
}
