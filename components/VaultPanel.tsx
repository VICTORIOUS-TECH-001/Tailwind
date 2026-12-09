"use client";

import type { ListenItem } from "@/lib/types";

interface VaultPanelProps {
  items: ListenItem[];
  onChange: (items: ListenItem[]) => void;
  onLoad: (text: string) => void;
}

export default function VaultPanel({ items, onChange, onLoad }: VaultPanelProps) {
  return (
    <section className="glass-panel glass-hover p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold">Listen Vault</h3>
        {items.length > 0 && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Clear the vault?")) onChange([]);
            }}
            className="btn-secondary px-4 py-1.5 text-sm"
          >
            Clear
          </button>
        )}
      </div>

      <div className="max-h-[180px] overflow-y-auto">
        {items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Saved texts appear here. Use &quot;Save to Vault&quot; above.
          </p>
        ) : (
          [...items].reverse().map((item) => (
            <div key={item.id} className="audio-card">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-200">
                  {item.title}
                </p>
                <p className="text-xs text-slate-500">
                  {new Date(item.timestamp).toLocaleString()}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={() => onLoad(item.text)}
                  title="Load this text into the reader"
                  className="icon-sm"
                >
                  Load
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange(items.filter((entry) => entry.id !== item.id))
                  }
                  title="Delete"
                  className="icon-sm"
                >
                  Del
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
