#!/usr/bin/env node
/**
 * One-time database initializer for FastREADER AI.
 *
 * Creates the users / sessions / notes / vault_items tables in the Neon
 * Postgres database pointed to by DATABASE_URL (from the environment or
 * from .env.local / .env). Safe to re-run: every statement is
 * CREATE ... IF NOT EXISTS.
 *
 * Usage:  npm run db:init
 */
import { existsSync, readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

function readEnvFile(path) {
  if (!existsSync(path)) return {};
  const vars = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    vars[match[1]] = value;
  }
  return vars;
}

const fileEnv = { ...readEnvFile(".env"), ...readEnvFile(".env.local") };
const url = process.env.DATABASE_URL || fileEnv.DATABASE_URL;

if (!url) {
  console.error(
    "DATABASE_URL is not set.\n" +
      "1. Create a free project at https://neon.tech\n" +
      "2. Copy the pooled connection string into .env.local\n" +
      "3. Run this command again.",
  );
  process.exit(1);
}

const sql = neon(url);

const statements = [
  `CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id)`,
  `CREATE TABLE IF NOT EXISTS notes (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    doc_id TEXT NOT NULL DEFAULT '',
    text TEXT NOT NULL DEFAULT '',
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
  )`,
  `CREATE INDEX IF NOT EXISTS notes_user_id_idx ON notes (user_id)`,
  `CREATE TABLE IF NOT EXISTS vault_items (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    text TEXT NOT NULL DEFAULT '',
    timestamp BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, id)
  )`,
  `CREATE INDEX IF NOT EXISTS vault_items_user_id_idx ON vault_items (user_id)`,
];

console.log("Connecting to Neon...");
for (const statement of statements) {
  await sql(statement);
  console.log("ok -", statement.replace(/\s+/g, " ").split(" IF NOT EXISTS ")[1]?.split("(")[0]);
}

console.log("\nFastREADER schema is ready. Restart `npm run dev` if it was running.");
