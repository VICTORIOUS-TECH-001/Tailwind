import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { NextRequest, NextResponse } from "next/server";
import { getSql, isDatabaseConfigured } from "./neon";
import type { SessionUser } from "./types";

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

export const SESSION_COOKIE = "fr_session";
const SESSION_DAYS = 30;
const KEY_LENGTH = 64; // bytes -> 512-bit derived key

/**
 * Password hashing with node:crypto scrypt (no external dependency).
 * Stored format: `scrypt:<16-byte-hex-salt>:<64-byte-hex-derived-key>`.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = await scrypt(password, salt, KEY_LENGTH);
  return `scrypt:${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, digest] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !digest) return false;
  const derived = await scrypt(password, salt, KEY_LENGTH);
  const expected = Buffer.from(digest, "hex");
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

/** Create a 30-day session row and return the opaque session token. */
export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const sql = getSql();
  // Opportunistic cleanup of expired sessions (keeps the table small).
  await sql`DELETE FROM sessions WHERE expires_at < now()`;
  await sql`
    INSERT INTO sessions (token, user_id, expires_at)
    VALUES (${token}, ${userId}, now() + interval '30 days')
  `;
  return token;
}

export async function destroySession(token: string): Promise<void> {
  const sql = getSql();
  await sql`DELETE FROM sessions WHERE token = ${token}`;
}

/** Resolve the signed-in user from the session cookie, or null. */
export async function getSessionUser(req: NextRequest): Promise<SessionUser | null> {
  if (!isDatabaseConfigured()) return null;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const sql = getSql();
  const rows = (await sql`
    SELECT u.id, u.email, u.created_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ${token} AND s.expires_at > now()
    LIMIT 1
  `) as { id: string; email: string; created_at: string | Date }[];
  const row = rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export function attachSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
