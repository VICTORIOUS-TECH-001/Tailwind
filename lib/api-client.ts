import type { ListenItem, NoteRow, NoteVault, SessionUser } from "./types";
import { notesToRows } from "./sync";

/**
 * Browser-side helpers for the auth + cloud-sync API.
 * All errors are converted into plain results - the UI never throws on
 * network hiccups, it just falls back to local-only mode.
 */

async function errorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: unknown };
    return typeof data.error === "string" ? data.error : fallback;
  } catch {
    return fallback;
  }
}

export async function fetchMe(): Promise<SessionUser | null> {
  try {
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: SessionUser };
    return data.user ?? null;
  } catch {
    return null;
  }
}

export async function postAuth(
  action: "login" | "signup",
  email: string,
  password: string,
): Promise<{ ok: boolean; user?: SessionUser; error?: string }> {
  try {
    const res = await fetch(`/api/auth/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      user?: SessionUser;
      error?: string;
    };
    if (!res.ok || !data.user) {
      return { ok: false, error: data.error ?? "Authentication failed." };
    }
    return { ok: true, user: data.user };
  } catch {
    return { ok: false, error: "Network error - check your connection." };
  }
}

export async function postLogout(): Promise<void> {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {
    // Signing out locally works even if the request fails.
  }
}

export async function fetchCloudNotes(): Promise<NoteRow[] | null> {
  try {
    const res = await fetch("/api/notes", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { notes?: NoteRow[] };
    return Array.isArray(data.notes) ? data.notes : [];
  } catch {
    return null;
  }
}

export async function pushCloudNotes(vault: NoteVault): Promise<boolean> {
  try {
    const res = await fetch("/api/notes", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: vault }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchCloudVault(): Promise<ListenItem[] | null> {
  try {
    const res = await fetch("/api/vault", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { items?: ListenItem[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return null;
  }
}

export async function pushCloudVault(items: ListenItem[]): Promise<boolean> {
  try {
    const res = await fetch("/api/vault", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Push a full NoteVault (helper kept for symmetry with pushCloudVault).
 * notesToRows flattening happens on the server side as well, so sending the
 * grouped vault keeps the payload exactly what localStorage holds.
 */
export function vaultRows(vault: NoteVault): NoteRow[] {
  return notesToRows(vault);
}
