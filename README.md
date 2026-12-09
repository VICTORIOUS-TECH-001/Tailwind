# FastREADER AI (AI PDF Reader Pro)

A professional rebuild of the original static prototype as a **Next.js 16 + TypeScript + Tailwind CSS v4** application, with:

- a secure server route for **AI summaries powered by GLM (Z.ai)** - defaulting to the **free** `glm-4.5-flash` model
- **accounts + cloud sync** backed by **Neon Postgres** (serverless driver over HTTPS)

All dependencies are installed in this working copy (`node_modules` is present and `.gitignore`d - it is never committed).

## Features

- Open and read PDFs in the browser (pdf.js, fully typed, web-worker based)
- Extracted-text pane you can edit, or paste any text into
- **Read Aloud** with word-level tracking, adjustable rate and voice selection (Web Speech API)
- **Speed Reading** (RSVP) with adjustable WPM
- **Smart Notes** per document with done/edit/delete
- **Listen Vault** to store and reload texts
- **AI Summary** via `/api/summarize` - GLM through the Z.ai API, key stays server-side
- **Accounts & cloud sync** - sign in with email/password; notes and the vault sync across devices through Neon Postgres; local data merges by id, newest edit wins
- Works **offline-first**: everything keeps working in local-only mode when signed out or when the database is unreachable
- Component CSS lives in `app/globals.css` (`@layer components`) - fixes the unstyled custom classes (`note-item`, `audio-card`, `modal-*`, `no-print`, ...) from the prototype

## Project structure

```
app/
  globals.css                 # Tailwind v4 theme + component classes + print rules
  layout.tsx                  # Inter font, metadata, dark theme shell
  page.tsx                    # renders <ReaderApp />
  api/
    summarize/route.ts        # server-only GLM proxy (POST)
    auth/signup|login|logout|me/route.ts   # account + session endpoints
    notes/route.ts            # GET list / PUT full-state sync (auth required)
    vault/route.ts            # GET list / PUT full-state sync (auth required)
components/
  ReaderApp.tsx               # state orchestrator + cloud sync orchestration
  AuthPanel.tsx               # sign in / sign up / sync status UI
  PdfPane.tsx                 # pdf.js viewer + page navigation
  ReaderPanel.tsx             # text pane + mode buttons
  AiPanel.tsx                 # summarize UI
  NotesPanel.tsx              # per-document notes
  VaultPanel.tsx              # saved texts
  ReadAloudOverlay.tsx        # full-screen read-aloud player
  SpeedReadingOverlay.tsx
hooks/
  useSpeech.ts                # typed Web Speech API controller
lib/
  pdf.ts                      # pdf.js loader/extractor/renderer
  storage.ts                  # typed localStorage helpers
  api-client.ts               # browser-side auth/sync API helpers
  sync.ts                     # merge + flatten helpers (newest edit wins)
  neon.ts                     # server-only Neon HTTP driver client
  auth-server.ts              # scrypt hashing, session create/verify, cookies
  sync-server.ts              # chunked upsert + replace helpers
  types.ts                    # shared types
scripts/
  db-init.mjs                 # one-time schema initializer (npm run db:init)
  schema.sql                  # reference schema
```

## Getting started

Dependencies are already installed in this working copy. For a fresh clone:

```bash
npm install
cp .env.example .env.local   # then add DATABASE_URL and ZAI_API_KEY
npm run db:init              # creates the Neon tables (once)
npm run dev                  # http://localhost:3000
```

Production build: `npm run build && npm start`.
Type checking only: `npm run typecheck`.

## Database setup (Neon - free tier)

1. Create a free project at <https://neon.tech> (no credit card required).
2. Copy the **pooled** connection string (it contains `-pooler`).
3. Put it in `.env.local` as `DATABASE_URL=postgresql://...?sslmode=require`.
4. Run `npm run db:init` - it creates `users`, `sessions`, `notes`, `vault_items` (idempotent).

Without `DATABASE_URL` the app still runs: everything except accounts/cloud sync works, and the sync endpoints answer with a clear 503 instead of crashing.

## AI setup (free Z.ai GLM key)

1. Create an API key at <https://z.ai/manage-apikey/apikey-list> (free).
2. Put it in `.env.local` as `ZAI_API_KEY=...` (`GLM_API_KEY` also works).
3. Optional overrides:
   - `ZAI_MODEL` - default `glm-4.5-flash`, which is **Z.ai's free tier model**, so the default setup costs nothing. Paid, higher-quality options: `glm-4.6`, `glm-4.7`, ...
   - `ZAI_BASE_URL` - default `https://api.z.ai/api/paas/v4`

The key is read **only** in server routes (Node runtime) and is never shipped to the browser. The summarize route caps input at 24,000 characters, validates the model's JSON response and returns clean errors.

## Cloud sync design

- **Auth**: email + password. Passwords are scrypt-hashed (`node:crypto`, no extra dependency), sessions are opaque 32-byte tokens in an httpOnly `SameSite=Lax` cookie with a 30-day expiry, stored in Neon.
- **Sync model**: the client keeps localStorage as the source of truth and pushes its full state (debounced ~1 s) to `PUT /api/notes` and `PUT /api/vault`. The server upserts per user (composite primary keys `(user_id, id)`) and deletes rows missing from the payload, so deletions propagate.
- **Merge on sign-in**: cloud rows and local rows are merged per id; the copy with the newer timestamp wins, so edits from two devices both survive.
- **Limits**: 2,000 notes (10 KB each) and 500 vault items (100 KB each) per user - generous for the Neon free tier.

## Deploy to Vercel

1. Merge this branch, then import the repo at vercel.com - the framework is auto-detected (Next.js).
2. Add `DATABASE_URL`, `ZAI_API_KEY` (plus optional overrides) under **Settings -> Environment Variables**.
3. Run `npm run db:init` locally against the production connection string (or paste `scripts/schema.sql` into the Neon SQL editor).
4. Deploy. Reading/notes/vault work immediately; cloud sync works once `DATABASE_URL` is set; AI summaries work once the key is set.

The legacy static prototype (`index.html`, `js/`, `src/`) stays in the repo untouched for reference; GitHub Pages continues serving it from `main` until you switch the domain to Vercel. Rebuild its stylesheet with `npm run build:legacy-css` if needed.

## Roadmap

- Chat with your PDF (retrieval with page citations)
- Translation (side-by-side original/translated)
- Audio-book recording via MediaRecorder
- IndexedDB storage for large vaults and PDF caching
- Flashcards / quiz generation from documents

## Repository note

`node_modules` was committed to this repository historically. The `.gitignore` in this branch excludes it going forward; after merging run `git rm -r --cached node_modules` on `main` and commit.
