"use client";

import { useEffect, useMemo, useState } from "react";
import type { MouseEvent } from "react";
import { useSpeech } from "@/hooks/useSpeech";

interface ReadAloudOverlayProps {
  text: string;
  onClose: () => void;
  onTakeNote?: (noteText: string) => void;
}

const CIRCLE_BTN =
  "flex h-[60px] w-[60px] cursor-pointer items-center justify-center rounded-full border border-white/10 bg-[#818cf8]/25 text-2xl text-white transition-all hover:bg-[#818cf8]/50";

export default function ReadAloudOverlay({
  text,
  onClose,
  onTakeNote,
}: ReadAloudOverlayProps) {
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const [wordIndex, setWordIndex] = useState(0);
  const [rate, setRate] = useState(1);
  const [voiceIndex, setVoiceIndex] = useState(0);

  const speech = useSpeech({ onWord: (index) => setWordIndex(index) });

  useEffect(() => {
    speech.speakFrom(text, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentWord = words[wordIndex] ?? "Ready";
  const progress = words.length
    ? Math.round(((wordIndex + 1) / words.length) * 100)
    : 0;

  function seekTo(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const pct = (event.clientX - rect.left) / rect.width;
    const next = Math.min(
      words.length - 1,
      Math.max(0, Math.floor(pct * words.length)),
    );
    setWordIndex(next);
    speech.speakFrom(text, next);
  }

  function step(delta: number) {
    const next = Math.min(words.length - 1, Math.max(0, wordIndex + delta));
    setWordIndex(next);
    speech.speakFrom(text, next);
  }

  function changeRate(value: number) {
    setRate(value);
    speech.setRate(value);
  }

  function changeVoice(value: number) {
    setVoiceIndex(value);
    speech.setVoice(value);
  }

  function takeNote() {
    if (speech.status === "reading") speech.toggle();
    const note = window.prompt(`Note at: "${currentWord}"`);
    if (note?.trim() && onTakeNote) {
      onTakeNote(`[Read aloud @ "${currentWord}"] ${note.trim()}`);
    }
  }

  const playIcon =
    speech.status === "reading" ? "⏸" : speech.status === "paused" ? "▶" : "▶";

  return (
    <div className="no-print fixed inset-0 z-[1000] flex flex-col items-center justify-center bg-black/95 backdrop-blur-[32px]">
      <div className="w-[85%] max-w-[1000px] rounded-[48px] border border-[#818cf8]/30 bg-[#111827]/90 p-10 text-center shadow-2xl">
        <p className="mb-8 flex min-h-[160px] items-center justify-center bg-gradient-to-r from-[#fde68a] via-[#f472b6] to-[#818cf8] bg-clip-text text-5xl font-extrabold text-transparent md:text-8xl">
          {currentWord}
        </p>

        <div
          className="my-5 h-1.5 w-full cursor-pointer rounded-lg bg-white/10"
          onClick={seekTo}
        >
          <div
            className="h-full rounded-lg bg-gradient-to-r from-[#f59e0b] to-[#818cf8] transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="text-sm text-slate-400">
          Word {words.length ? wordIndex + 1 : 0} / {words.length} · {progress}%
        </p>

        <div className="my-6 flex flex-wrap justify-center gap-4">
          <button type="button" onClick={() => step(-1)} className={CIRCLE_BTN} title="Previous word">
            ⏮
          </button>
          <button type="button" onClick={speech.toggle} className={CIRCLE_BTN} title={playIcon === "⏸" ? "Pause" : "Play"}>
            {playIcon}
          </button>
          <button type="button" onClick={() => step(1)} className={CIRCLE_BTN} title="Next word">
            ⏭
          </button>
          <button type="button" onClick={speech.stop} className={CIRCLE_BTN} title="Stop">
            ⏹
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-6">
          <label className="flex items-center gap-2 text-sm text-slate-300">
            Speed
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.05}
              value={rate}
              onChange={(event) => changeRate(parseFloat(event.target.value))}
              className="w-40 accent-[#818cf8]"
            />
            <span className="w-12 text-left">{rate.toFixed(2)}x</span>
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            Voice
            <select
              value={voiceIndex}
              onChange={(event) => changeVoice(parseInt(event.target.value, 10))}
              className="rounded-full border border-white/10 bg-[#1e293b] px-3 py-2 text-sm text-white"
            >
              {speech.voices.map((voice, i) => (
                <option key={`${voice.voiceURI}-${i}`} value={i}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={takeNote}
            className="rounded-full bg-[#818cf8]/20 px-6 py-2 font-medium text-white transition-all hover:bg-[#818cf8]/40"
          >
            Take note
          </button>
          <button
            type="button"
            onClick={() => {
              speech.stop();
              onClose();
            }}
            className="rounded-full bg-[#818cf8]/20 px-6 py-2 font-medium text-white transition-all hover:bg-[#818cf8]/40"
          >
            Close reader
          </button>
        </div>
      </div>
    </div>
  );
}
