"use client";

import { useState } from "react";
import type { SummaryState } from "@/lib/types";

interface AiPanelProps {
  text: string;
  docName: string | null;
}

export default function AiPanel({ text, docName }: AiPanelProps) {
  const [state, setState] = useState<SummaryState>({ status: "idle" });

  async function summarize() {
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, docName: docName ?? "Pasted text" }),
      });
      const data = (await res.json()) as
        | { summary: string; keyPoints: string[]; model?: string }
        | { error: string; detail?: string };

      if (!res.ok || "error" in data) {
        setState({
          status: "error",
          message:
            "error" in data
              ? `${data.error}${data.detail ? ` (${data.detail})` : ""}`
              : `Request failed with status ${res.status}.`,
        });
        return;
      }
      setState({ status: "done", result: data });
    } catch (err) {
      setState({
        status: "error",
        message: err instanceof Error ? err.message : "Network error.",
      });
    }
  }

  return (
    <section className="glass-panel glass-hover p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">AI Summary</h3>
        <button
          type="button"
          onClick={summarize}
          disabled={state.status === "loading" || text.trim().length < 40}
          className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {state.status === "loading" ? "Summarizing..." : "Summarize with GLM"}
        </button>
      </div>

      {state.status === "idle" && (
        <p className="text-sm text-slate-400">
          Load a PDF or paste at least 40 characters, then generate a summary
          with key points in one click. Your API key stays on the server.
        </p>
      )}

      {state.status === "error" && (
        <p className="text-sm text-red-400">{state.message}</p>
      )}

      {state.status === "done" && (
        <div>
          <p className="text-sm leading-relaxed text-slate-200">
            {state.result.summary}
          </p>
          <ul className="mt-4 space-y-2">
            {state.result.keyPoints.map((point, i) => (
              <li key={i} className="flex gap-2 text-sm text-slate-300">
                <span className="shrink-0 text-[#818cf8]">◆</span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
          {state.result.model && (
            <p className="mt-4 text-xs text-slate-500">
              Generated with {state.result.model}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
