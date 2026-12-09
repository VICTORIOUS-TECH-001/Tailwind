import { NextResponse, type NextRequest } from "next/server";
import { attachSessionCookie, createSession, verifyPassword } from "@/lib/auth-server";
import { getSql, isConnectionError, isDatabaseConfigured } from "@/lib/neon";
import type { SessionUser } from "@/lib/types";

export const runtime = "nodejs";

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
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }

  const sql = getSql();
  try {
    const rows = (await sql`
      SELECT id, email, password_hash, created_at
      FROM users
      WHERE email = ${email}
      LIMIT 1
    `) as { id: string; email: string; password_hash: string; created_at: string | Date }[];

    const row = rows[0];
    if (!row || !(await verifyPassword(password, String(row.password_hash)))) {
      // Deliberately identical message for both cases (no user enumeration).
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const user: SessionUser = {
      id: String(row.id),
      email: String(row.email),
      createdAt: new Date(row.created_at).toISOString(),
    };
    const token = await createSession(user.id);
    const res = NextResponse.json({ user });
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    if (isConnectionError(err)) {
      return NextResponse.json(
        { error: "Database is unreachable or misconfigured - check DATABASE_URL." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "Sign-in failed." }, { status: 500 });
  }
}
