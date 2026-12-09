import type { ListenItem, NoteItem, NoteRow, NoteVault } from "./types";

/**
 * Last-writer-wins merge between local state and the cloud copy.
 * Conflicts are resolved per item: the copy with the newer timestamp wins,
 * so edits made on two devices both survive (union by id).
 */

export function notesToRows(vault: NoteVault): NoteRow[] {
  const rows: NoteRow[] = [];
  for (const [docId, list] of Object.entries(vault)) {
    for (const note of list) {
      rows.push({
        id: note.id,
        docId,
        text: note.text,
        completed: note.completed,
        createdAt: note.createdAt,
      });
    }
  }
  return rows;
}

export function mergeNotes(local: NoteVault, cloud: NoteRow[]): NoteVault {
  interface Tagged extends NoteItem {
    docId: string;
  }

  const byId = new Map<string, Tagged>();
  const consider = (note: Tagged) => {
    const existing = byId.get(note.id);
    if (!existing || note.createdAt >= existing.createdAt) {
      byId.set(note.id, note);
    }
  };

  for (const [docId, list] of Object.entries(local)) {
    for (const note of list) {
      consider({ ...note, docId });
    }
  }
  for (const row of cloud) {
    consider({
      id: row.id,
      text: row.text,
      completed: row.completed,
      createdAt: row.createdAt,
      docId: row.docId || "scratch",
    });
  }

  // Keep local document order first, then append cloud-only documents.
  const order: string[] = [...Object.keys(local)];
  for (const tagged of byId.values()) {
    if (!order.includes(tagged.docId)) order.push(tagged.docId);
  }

  const merged: NoteVault = {};
  for (const docId of order) merged[docId] = [];
  for (const tagged of byId.values()) {
    merged[tagged.docId].push({
      id: tagged.id,
      text: tagged.text,
      completed: tagged.completed,
      createdAt: tagged.createdAt,
    });
  }
  for (const list of Object.values(merged)) {
    list.sort((a, b) => a.createdAt - b.createdAt);
  }
  return merged;
}

export function mergeVaultItems(local: ListenItem[], cloud: ListenItem[]): ListenItem[] {
  const byId = new Map<string, ListenItem>();
  const consider = (item: ListenItem) => {
    const existing = byId.get(item.id);
    if (!existing || item.timestamp >= existing.timestamp) {
      byId.set(item.id, item);
    }
  };
  for (const item of local) consider(item);
  for (const item of cloud) consider(item);

  return [...byId.values()].sort((a, b) => a.timestamp - b.timestamp);
}
