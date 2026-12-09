import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import { getSql, isConnectionError, isDatabaseConfigured } from "@/lib/neon";
import { replaceNotes } from "@/lib/sync-server";
import type { NoteRow } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_NOTES = 2000;
const MAX_NOTE_TEXT = 10_000;
const MAX_DOC_ID = 200;
// Client-generated ids look like "1733740000000-0.123456789" - keep them strict.
const ID_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/;

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Sign in to sync." }, { status: 401 });

  const sql = getSql();
  try {
    const rows = (await sql`
      SELECT id, doc_id, text, completed, created_at
      FROM notes
      WHERE user_id = ${user.id}
      ORDER BY created_at ASC
    `) as {
      id: string;
      doc_id: string;
      text: string;
      completed: boolean;
      created_at: string | number;
    }[];

    const notes: NoteRow[] = rows.map((row) => ({
      id: String(row.id),
      docId: String(row.doc_id ?? ""),
      text: String(row.text ?? ""),
      completed: Boolean(row.completed),
      createdAt: Number(row.created_at ?? 0),
    }));
    return NextResponse.json({ notes });
  } catch (err) {
    if (isConnectionError(err)) {
      return NextResponse.json(
        { error: "Database is unreachable or misconfigured - check DATABASE_URL." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "Could not load notes." }, { status: 500 });
  }
}

interface PutBody {
  notes?: unknown;
}

/** Validate and normalize the client's NoteVault payload. */
function sanitize(vault: unknown): NoteRow[] {
  if (!vault || typeof vault !== "object" || Array.isArray(vault)) return [];
  const rows: NoteRow[] = [];
  for (const [docIdRaw, list] of Object.entries(vault as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue;
    const docId = docIdRaw.slice(0, MAX_DOC_ID);
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const note = item as {
        id?: unknown;
        text?: unknown;
        completed?: unknown;
        createdAt?: unknown;
      };
      if (typeof note.id !== "string" || !ID_PATTERN.test(note.id)) continue;
      if (typeof note.text !== "string") continue;
      rows.push({
        id: note.id,
        docId,
        text: note.text.slice(0, MAX_NOTE_TEXT),
        completed: note.completed === true,
        createdAt:
          typeof note.createdAt === "number" && Number.isFinite(note.createdAt)
            ? Math.trunc(note.createdAt)
            : 0,
      });
      if (rows.length >= MAX_NOTES) return rows;
    }
  }
  return rows;
}

export async function PUT(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Sign in to sync." }, { status: 401 });
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  let body: PutBody;
  try {
    body = (await req.json()) as PutBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const notes = sanitize(body.notes);
  try {
    const count = await replaceNotes(getSql(), user.id, notes);
    return NextResponse.json({ ok: true, count });
  } catch (err) {
    if (isConnectionError(err)) {
      return NextResponse.json(
        { error: "Database is unreachable or misconfigured - check DATABASE_URL." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "Could not save notes." }, { status: 500 });
  }
}
