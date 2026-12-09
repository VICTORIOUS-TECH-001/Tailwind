"use client";

interface ReaderPanelProps {
  text: string;
  onTextChange: (text: string) => void;
  onReadAloud: () => void;
  onSpeedRead: () => void;
  onSaveToVault: () => void;
}

export default function ReaderPanel({
  text,
  onTextChange,
  onReadAloud,
  onSpeedRead,
  onSaveToVault,
}: ReaderPanelProps) {
  return (
    <section className="glass-panel glass-hover p-6">
      <textarea
        value={text}
        onChange={(event) => onTextChange(event.target.value)}
        placeholder="Extracted text appears here. You can also paste any text to read..."
        className="h-36 w-full resize-y rounded-2xl border border-white/10 bg-black/40 p-4 font-mono text-sm text-slate-200 transition-all focus:border-[#6366f1] focus:bg-black/50 focus:outline-none"
      />

      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={onReadAloud} className="btn-primary">
          Read Aloud
        </button>
        <button
          type="button"
          onClick={onSpeedRead}
          className="inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#3b82f6] to-[#2563eb] px-5 py-2.5 font-semibold text-white transition-all hover:-translate-y-0.5"
        >
          Speed Reading
        </button>
        <button type="button" onClick={onSaveToVault} className="btn-secondary">
          Save to Vault
        </button>
      </div>
    </section>
  );
}
