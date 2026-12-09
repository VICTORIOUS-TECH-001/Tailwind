"use client";

import { useState } from "react";
import type { SessionUser, SyncStatus } from "@/lib/types";

interface AuthPanelProps {
  user: SessionUser | null;
  status: SyncStatus;
  busy: boolean;
  error: string | null;
  onAuth: (action: "login" | "signup", email: string, password: string) => Promise<boolean>;
  onLogout: () => void;
}

const STATUS_LABEL: Record<SyncStatus, { text: string; className: string }> = {
  local: { text: "Local only", className: "text-slate-500" },
  saving: { text: "Syncing...", className: "text-amber-400" },
  synced: { text: "Synced", className: "text-emerald-400" },
  error: { text: "Sync error", className: "text-red-400" },
};

const inputClasses =
  "h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-slate-200 transition-all focus:border-[#6366f1] focus:outline-none";

export default function AuthPanel({
  user,
  status,
  busy,
  error,
  onAuth,
  onLogout,
}: AuthPanelProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [open, setOpen] = useState(false);

  if (user) {
    const s = STATUS_LABEL[status];
    return (
      <section className="glass-panel no-print flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6366f1] to-[#8b5cf6] text-sm font-bold text-white">
            {user.email.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <p className="text-sm font-medium text-slate-200">{user.email}</p>
            <p className={`text-xs ${s.className}`}>
              Cloud sync: {s.text}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="btn-secondary px-4 py-1.5 text-sm"
        >
          Sign out
        </button>
      </section>
    );
  }

  if (!open) {
    return (
      <section className="glass-panel no-print flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <p className="text-sm text-slate-400">
          Notes and vault are saved on this device.{" "}
          <span className="text-slate-500">
            Sign in to sync them across all your devices.
          </span>
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-primary px-4 py-1.5 text-sm"
        >
          Sign in to sync
        </button>
      </section>
    );
  }

  return (
    <section className="glass-panel no-print px-6 py-5">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">Sign in</h3>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="note-btn-small"
        >
          Cancel
        </button>
      </div>

      <form
        className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          void onAuth("login", email.trim(), password);
        }}
      >
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          className={inputClasses}
        />
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Password (min 8 characters)"
          autoComplete="current-password"
          className={inputClasses}
        />
        <button
          type="submit"
          disabled={busy}
          className="btn-primary justify-center px-5 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "..." : "Sign in"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onAuth("signup", email.trim(), password)}
          className="btn-secondary justify-center px-5 py-2 text-sm sm:col-span-3"
        >
          Create free account
        </button>
      </form>

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      <p className="mt-3 text-xs text-slate-500">
        Passwords are scrypt-hashed, sessions use httpOnly cookies. Your notes
        and vault sync to the server&apos;s Neon Postgres database.
      </p>
    </section>
  );
}
