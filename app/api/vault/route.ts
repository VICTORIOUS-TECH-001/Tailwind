import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import { getSql, isConnectionError, isDatabaseConfigured } from "@/lib/neon";
import { replaceVault } from "@/lib/sync-server";
import type { ListenItem } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_ITEMS = 500;
const MAX_ITEM_TEXT = 100_000; // vault entries can hold whole documents
const MAX_TITLE = 160;
const ID_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/;

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Sign in to sync." }, { status: 401 });

  const sql = getSql();
  try {
    const rows = (await sql`
      SELECT id, title, text, timestamp
      FROM vault_items
      WHERE user_id = ${user.id}
      ORDER BY timestamp ASC
    `) as { id: string; title: string; text: string; timestamp: string | number }[];

    const items: ListenItem[] = rows.map((row) => ({
      id: String(row.id),
      title: String(row.title ?? ""),
      text: String(row.text ?? ""),
      timestamp: Number(row.timestamp ?? 0),
    }));
    return NextResponse.json({ items });
  } catch (err) {
    if (isConnectionError(err)) {
      return NextResponse.json(
        { error: "Database is unreachable or misconfigured - check DATABASE_URL." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "Could not load the vault." }, { status: 500 });
  }
}

interface PutBody {
  items?: unknown;
}

/** Validate and normalize the client's ListenItem[] payload. */
function sanitize(items: unknown): ListenItem[] {
  if (!Array.isArray(items)) return [];
  const clean: ListenItem[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const entry = item as {
      id?: unknown;
      title?: unknown;
      text?: unknown;
      timestamp?: unknown;
    };
    if (typeof entry.id !== "string" || !ID_PATTERN.test(entry.id)) continue;
    if (typeof entry.text !== "string") continue;
    clean.push({
      id: entry.id,
      title:
        typeof entry.title === "string" ? entry.title.slice(0, MAX_TITLE) : "",
      text: entry.text.slice(0, MAX_ITEM_TEXT),
      timestamp:
        typeof entry.timestamp === "number" && Number.isFinite(entry.timestamp)
          ? Math.trunc(entry.timestamp)
          : 0,
    });
    if (clean.length >= MAX_ITEMS) return clean;
  }
  return clean;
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

  const items = sanitize(body.items);
  try {
    const count = await replaceVault(getSql(), user.id, items);
    return NextResponse.json({ ok: true, count });
  } catch (err) {
    if (isConnectionError(err)) {
      return NextResponse.json(
        { error: "Database is unreachable or misconfigured - check DATABASE_URL." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "Could not save the vault." }, { status: 500 });
  }
}
