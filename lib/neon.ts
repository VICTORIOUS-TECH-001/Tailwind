import { neon } from "@neondatabase/serverless";

/**
 * Server-only access to the Neon Postgres database.
 *
 * The Neon serverless driver talks to Postgres over HTTPS (fetch), so it works
 * out of the box on Vercel functions with no connection pooling to manage.
 *
 * Two safe query forms are supported:
 *   1. Tagged template:      sql`SELECT * FROM users WHERE email = ${email}`
 *   2. Parameterized call:   sql("SELECT * FROM users WHERE id = $1", [id])
 *
 * Never concatenate user input into the SQL string itself.
 */
export type Sql = ReturnType<typeof neon>;

let cachedSql: Sql | null = null;

/** True only when DATABASE_URL looks like a Postgres connection string. */
export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL;
  return typeof url === "string" && /^postgres(ql)?:\/\//i.test(url.trim());
}

/** Recognize network/configuration failures so routes can answer 503 cleanly. */
export function isConnectionError(err: unknown): boolean {
  const message = (
    err instanceof Error ? err.message : String(err)
  ).toLowerCase();
  return (
    message.includes("wrong url scheme") ||
    message.includes("connection parameters") ||
    message.includes("fetch failed") ||
    message.includes("econnrefused") ||
    message.includes("enotfound") ||
    message.includes("etimedout") ||
    message.includes("ehostunreach") ||
    message.includes("password authentication failed") ||
    message.includes("too many connections")
  );
}

export function getSql(): Sql {
  if (cachedSql) return cachedSql;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || !isDatabaseConfigured()) {
    throw new Error(
      "DATABASE_URL is not set. Create a free project at https://neon.tech, " +
        "put the pooled connection string in .env.local, then run `npm run db:init`.",
    );
  }
  cachedSql = neon(connectionString.trim());
  return cachedSql;
}
