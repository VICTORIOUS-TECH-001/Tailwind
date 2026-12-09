"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";

interface SpeedReadingOverlayProps {
  text: string;
  onClose: () => void;
  onTakeNote?: (noteText: string) => void;
}

const SPEED_BTN =
  "cursor-pointer rounded-full border border-white/10 bg-[#818cf8]/25 px-6 py-2.5 font-semibold text-white transition-all hover:bg-[#818cf8]/50";

export default function SpeedReadingOverlay({
  text,
  onClose,
  onTakeNote,
}: SpeedReadingOverlayProps) {
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const [index, setIndex] = useState(0);
  const [wpm, setWpm] = useState(300);
  const [playing, setPlaying] = useState(false);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      intervalRef.current = null;
      return;
    }
    intervalRef.current = window.setInterval(() => {
      setIndex((prev) => {
        if (prev + 1 >= words.length) {
          setPlaying(false);
          return words.length - 1;
        }
        return prev + 1;
      });
    }, 60_000 / Math.max(100, wpm));
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [playing, wpm, words.length]);

  const progress = words.length
    ? Math.round(((index + 1) / words.length) * 100)
    : 0;

  function step(delta: number) {
    setPlaying(false);
    setIndex((prev) => Math.min(words.length - 1, Math.max(0, prev + delta)));
  }

  function changeWpm(delta: number) {
    setWpm((prev) => Math.min(800, Math.max(100, prev + delta)));
  }

  function seekTo(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const pct = (event.clientX - rect.left) / rect.width;
    setPlaying(false);
    setIndex(
      Math.min(words.length - 1, Math.max(0, Math.floor(pct * words.length))),
    );
  }

  function takeNote() {
    setPlaying(false);
    const currentWord = words[index] ?? "";
    const note = window.prompt(`Note at speed-reading word: "${currentWord}"`);
    if (note?.trim() && onTakeNote) {
      onTakeNote(`[Speed reading @ "${currentWord}"] ${note.trim()}`);
    }
  }

  return (
    <div className="no-print fixed inset-0 z-[1000] flex flex-col items-center justify-center bg-black/95 backdrop-blur-[32px]">
      <div className="w-[85%] max-w-[1000px] rounded-[48px] border border-[#818cf8]/30 bg-[#111827]/90 p-10 text-center shadow-2xl">
        <p className="mb-8 flex min-h-[160px] items-center justify-center bg-gradient-to-r from-[#fde68a] via-[#f472b6] to-[#818cf8] bg-clip-text text-5xl font-extrabold text-transparent md:text-8xl">
          {words[index] ?? "Ready"}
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
          Word {words.length ? index + 1 : 0} / {words.length} · {wpm} WPM
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-4">
          <button type="button" onClick={() => setPlaying((p) => !p)} className={SPEED_BTN}>
            {playing ? "⏸ Pause" : "▶ Start"}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setIndex(0);
            }}
            className={SPEED_BTN}
          >
            ⏹ Stop
          </button>
          <button type="button" onClick={() => step(-1)} className={SPEED_BTN}>
            ⏮ Prev
          </button>
          <button type="button" onClick={() => step(1)} className={SPEED_BTN}>
            ⏭ Next
          </button>
        </div>

        <div className="mt-5 flex items-center justify-center gap-3">
          <button type="button" onClick={() => changeWpm(-50)} className={SPEED_BTN}>
            -50
          </button>
          <span className="rounded-full bg-[#1e293b] px-5 py-2 text-sm font-medium">
            {wpm} WPM
          </span>
          <button type="button" onClick={() => changeWpm(50)} className={SPEED_BTN}>
            +50
          </button>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={takeNote} className={SPEED_BTN}>
            Take note
          </button>
          <button type="button" onClick={onClose} className={SPEED_BTN}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
