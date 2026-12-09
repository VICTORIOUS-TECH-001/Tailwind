import { NextResponse, type NextRequest } from "next/server";
import { clearSessionCookie, destroySession, SESSION_COOKIE } from "@/lib/auth-server";
import { isDatabaseConfigured } from "@/lib/neon";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token && isDatabaseConfigured()) {
    try {
      await destroySession(token);
    } catch {
      // The cookie is cleared regardless; expired/unknown tokens are harmless.
    }
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
