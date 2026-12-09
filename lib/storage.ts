import type { ListenItem, NoteVault } from "./types";

const NOTES_KEY = "aipdf.notes.v2";
const LISTEN_KEY = "aipdf.listen.v2";

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable - keep working in-memory only.
  }
}

export function loadNotes(): NoteVault {
  return readJson<NoteVault>(NOTES_KEY, {});
}

export function saveNotes(vault: NoteVault): void {
  writeJson(NOTES_KEY, vault);
}

export function loadListenVault(): ListenItem[] {
  return readJson<ListenItem[]>(LISTEN_KEY, []);
}

export function saveListenVault(items: ListenItem[]): void {
  writeJson(LISTEN_KEY, items);
}
