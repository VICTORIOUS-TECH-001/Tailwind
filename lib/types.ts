export interface NoteItem {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
}

/** Notes grouped by document id. */
export type NoteVault = Record<string, NoteItem[]>;

export interface ListenItem {
  id: string;
  title: string;
  text: string;
  timestamp: number;
}

/** Flat note row as stored in Neon Postgres and exchanged with the sync API. */
export interface NoteRow {
  id: string;
  docId: string;
  text: string;
  completed: boolean;
  createdAt: number;
}

export interface SessionUser {
  id: string;
  email: string;
  createdAt: string;
}

export type SyncStatus = "local" | "saving" | "synced" | "error";

export interface SummaryResult {
  summary: string;
  keyPoints: string[];
  model?: string;
}

export type SummaryState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; result: SummaryResult }
  | { status: "error"; message: string };
