import { NextResponse, type NextRequest } from "next/server";
import { attachSessionCookie, createSession, hashPassword } from "@/lib/auth-server";
import { getSql, isConnectionError, isDatabaseConfigured } from "@/lib/neon";
import type { SessionUser } from "@/lib/types";

export const runtime = "nodejs";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Body {
  email?: unknown;
  password?: unknown;
}

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Database is not configured on this deployment. Set DATABASE_URL (Neon) and run `npm run db:init` once.",
      },
      { status: 503 },
    );
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!EMAIL_PATTERN.test(email) || email.length > 200) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < 8 || password.length > 200) {
    return NextResponse.json({ error: "Password must be 8-200 characters." }, { status: 400 });
  }

  const sql = getSql();
  try {
    const existing = (await sql`SELECT 1 FROM users WHERE email = ${email} LIMIT 1`) as unknown[];
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists. Try signing in." },
        { status: 409 },
      );
    }

    const passwordHash = await hashPassword(password);
    const inserted = (await sql`
      INSERT INTO users (email, password_hash)
      VALUES (${email}, ${passwordHash})
      RETURNING id, email, created_at
    `) as { id: string; email: string; created_at: string | Date }[];

    const row = inserted[0];
    const user: SessionUser = {
      id: String(row.id),
      email: String(row.email),
      createdAt: new Date(row.created_at).toISOString(),
    };
    const token = await createSession(user.id);
    const res = NextResponse.json({ user }, { status: 201 });
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    // Handle the rare duplicate-key race between the check and the insert.
    const message = err instanceof Error ? err.message : "";
    if (message.includes("duplicate key")) {
      return NextResponse.json(
        { error: "An account with this email already exists. Try signing in." },
        { status: 409 },
      );
    }
    if (isConnectionError(err)) {
      return NextResponse.json(
        { error: "Database is unreachable or misconfigured - check DATABASE_URL." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "Could not create the account." }, { status: 500 });
  }
}
