"use client";

import { useState } from "react";
import type { NoteItem, NoteVault } from "@/lib/types";

interface NotesPanelProps {
  vault: NoteVault;
  docId: string;
  onChange: (vault: NoteVault) => void;
}

export default function NotesPanel({ vault, docId, onChange }: NotesPanelProps) {
  const [draft, setDraft] = useState("");
  const notes = vault[docId] ?? [];

  function commit(next: NoteItem[]) {
    onChange({ ...vault, [docId]: next });
  }

  function add() {
    const value = draft.trim();
    if (!value) return;
    commit([
      ...notes,
      {
        id: `${Date.now()}-${Math.random()}`,
        text: value,
        completed: false,
        createdAt: Date.now(),
      },
    ]);
    setDraft("");
  }

  function toggle(id: string) {
    commit(
      notes.map((note) =>
        note.id === id ? { ...note, completed: !note.completed } : note,
      ),
    );
  }

  function edit(note: NoteItem) {
    const next = window.prompt("Edit note", note.text);
    if (next === null) return;
    const value = next.trim();
    if (!value) return;
    commit(
      notes.map((item) => (item.id === note.id ? { ...item, text: value } : item)),
    );
  }

  function remove(id: string) {
    if (!window.confirm("Delete this note?")) return;
    commit(notes.filter((note) => note.id !== id));
  }

  return (
    <section className="glass-panel glass-hover p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold">Smart Notes</h3>
        {notes.length > 0 && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Delete all notes for this document?")) {
                commit([]);
              }
            }}
            className="btn-secondary px-4 py-1.5 text-sm"
          >
            Clear all
          </button>
        )}
      </div>

      <textarea
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Write a note for this document..."
        className="h-24 w-full resize-y rounded-2xl border border-white/10 bg-black/40 p-3 text-slate-200 transition-all focus:border-[#6366f1] focus:outline-none"
      />
      <button type="button" onClick={add} className="btn-primary mt-3 w-full justify-center">
        Save note
      </button>

      <div className="mt-5 max-h-[260px] overflow-y-auto">
        {notes.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No notes yet for this document.
          </p>
        ) : (
          notes.map((note, index) => (
            <article key={note.id} className="note-item">
              <div className="mb-1.5 flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={note.completed}
                  onChange={() => toggle(note.id)}
                  className="accent-[#818cf8]"
                />
                <span className="text-xs text-slate-500">#{index + 1}</span>
                {note.completed && (
                  <span className="text-xs text-emerald-400">done</span>
                )}
              </div>
              <p
                className={`note-content ${note.completed ? "line-through opacity-50" : ""}`}
              >
                {note.text}
              </p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => edit(note)} className="note-btn-small">
                  Edit
                </button>
                <button type="button" onClick={() => remove(note.id)} className="note-btn-small">
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
