// Who has a document open right now. Heartbeat based: every open editor tab
// posts a beat every few seconds; a user counts as present when their last beat
// is at most ACTIVE_WINDOW_MS old. Portable SQL (SQLite and Postgres).
import { getDb, nowIso } from "./db";
import { getDocument } from "./documents";
import { NotFoundError } from "./http";
import type { PresenceResponse, User } from "./types";

export const ACTIVE_WINDOW_MS = 20_000;
/** Rows older than this are deleted on the next beat so the table stays small. */
const PRUNE_AFTER_MS = 10 * 60 * 1000;

type Row = Record<string, unknown>;
const str = (v: unknown): string => String(v ?? "");

/**
 * Records that `user` has the document open and returns who else does.
 * Needs read access; callers without it get a 404 like every other document route.
 * Only people who still have access are listed, so a revoked share disappears
 * at once instead of lingering for the rest of the 20 second window.
 */
export async function heartbeat(user: User, documentId: string): Promise<PresenceResponse> {
  const doc = await getDocument(user, documentId);
  if (!doc) throw new NotFoundError();

  const db = await getDb();
  const now = Date.now();
  await db.execute({
    sql: `INSERT INTO presence (document_id, user_id, last_seen) VALUES (?, ?, ?)
          ON CONFLICT (document_id, user_id) DO UPDATE SET last_seen = excluded.last_seen`,
    args: [documentId, user.id, nowIso()],
  });
  await db.execute({
    sql: "DELETE FROM presence WHERE document_id = ? AND last_seen < ?",
    args: [documentId, new Date(now - PRUNE_AFTER_MS).toISOString()],
  });

  // ISO 8601 UTC strings of equal format compare correctly as text.
  const cutoff = new Date(now - ACTIVE_WINDOW_MS).toISOString();
  const res = await db.execute({
    sql: `SELECT u.id, u.email, u.name
          FROM presence p
          JOIN users u ON u.id = p.user_id
          WHERE p.document_id = ? AND p.last_seen >= ?
            AND (p.user_id = ?
                 OR EXISTS (SELECT 1 FROM shares s
                            WHERE s.document_id = p.document_id AND s.user_id = p.user_id)
                 OR EXISTS (SELECT 1 FROM link_access l WHERE l.document_id = p.document_id))
          ORDER BY u.name, u.id`,
    args: [documentId, cutoff, doc.owner.id],
  });
  const active: User[] = res.rows.map((r: Row) => ({
    id: str(r.id),
    email: str(r.email),
    name: str(r.name),
  }));
  return { active, updatedAt: doc.updatedAt };
}

/** Removes the caller's own presence row (tab closed or navigated away). */
export async function leave(user: User, documentId: string): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: "DELETE FROM presence WHERE document_id = ? AND user_id = ?",
    args: [documentId, user.id],
  });
}
