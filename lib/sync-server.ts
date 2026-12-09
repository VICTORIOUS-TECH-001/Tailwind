import type { Sql } from "./neon";
import type { ListenItem, NoteRow } from "./types";

/**
 * Server-side helpers that replace a user's synced data with the payload sent
 * by the client. The client always sends its full local state after a change,
 * so deletions are handled naturally. Rows are upserted in chunks; anything
 * absent from the payload is deleted (per-user, composite primary keys).
 */
const CHUNK_SIZE = 40;

export async function replaceNotes(sql: Sql, userId: string, notes: NoteRow[]): Promise<number> {
  if (notes.length === 0) {
    await sql`DELETE FROM notes WHERE user_id = ${userId}`;
    return 0;
  }

  for (let i = 0; i < notes.length; i += CHUNK_SIZE) {
    const chunk = notes.slice(i, i + CHUNK_SIZE);
    const params: unknown[] = [];
    const tuples = chunk.map((note) => {
      const base = params.length + 1;
      params.push(userId, note.id, note.docId, note.text, note.completed, note.createdAt);
      return `($${base}, $${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5})`;
    });
    await (
      sql as unknown as (query: string, params: unknown[]) => Promise<unknown>
    )(
      `INSERT INTO notes (user_id, id, doc_id, text, completed, created_at)
       VALUES ${tuples.join(", ")}
       ON CONFLICT (user_id, id) DO UPDATE
         SET doc_id = EXCLUDED.doc_id,
             text = EXCLUDED.text,
             completed = EXCLUDED.completed,
             created_at = EXCLUDED.created_at,
             updated_at = now()`,
      params,
    );
  }

  // Delete rows the client no longer has. Client note ids are restricted to a
  // safe charset, so joining them into a comma-separated list is unambiguous.
  const idList = notes.map((note) => note.id).join(",");
  await sql`
    DELETE FROM notes
    WHERE user_id = ${userId}
      AND NOT (id = ANY(string_to_array(${idList}, ',')))
  `;
  return notes.length;
}

export async function replaceVault(
  sql: Sql,
  userId: string,
  items: ListenItem[],
): Promise<number> {
  if (items.length === 0) {
    await sql`DELETE FROM vault_items WHERE user_id = ${userId}`;
    return 0;
  }

  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const chunk = items.slice(i, i + CHUNK_SIZE);
    const params: unknown[] = [];
    const tuples = chunk.map((item) => {
      const base = params.length + 1;
      params.push(userId, item.id, item.title, item.text, item.timestamp);
      return `($${base}, $${base + 1}, $${base + 2}, $${base + 3}, $${base + 4})`;
    });
    await (
      sql as unknown as (query: string, params: unknown[]) => Promise<unknown>
    )(
      `INSERT INTO vault_items (user_id, id, title, text, timestamp)
       VALUES ${tuples.join(", ")}
       ON CONFLICT (user_id, id) DO UPDATE
         SET title = EXCLUDED.title,
             text = EXCLUDED.text,
             timestamp = EXCLUDED.timestamp`,
      params,
    );
  }

  const idList = items.map((item) => item.id).join(",");
  await sql`
    DELETE FROM vault_items
    WHERE user_id = ${userId}
      AND NOT (id = ANY(string_to_array(${idList}, ',')))
  `;
  return items.length;
}
