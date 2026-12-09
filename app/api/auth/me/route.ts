import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import { isConnectionError } from "@/lib/neon";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }
    return NextResponse.json({ user });
  } catch (err) {
    if (isConnectionError(err)) {
      return NextResponse.json(
        { error: "Database is unreachable - session lookup failed." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "Session lookup failed." }, { status: 503 });
  }
}
