// Version history data access. Uses portable SQL (SQLite + Postgres).
import { getDb, newId } from "./db";
import { getDocument, updateDocument } from "./documents";
import { ForbiddenError, NotFoundError } from "./http";
import { canEdit } from "./permissions";
import type { DocumentDetail, User, VersionDetail, VersionSummary } from "./types";

const COALESCE_WINDOW_MS = 2 * 60 * 1000;
const MAX_VERSIONS_LIST = 50;

type Row = Record<string, unknown>;
const str = (v: unknown): string => String(v ?? "");

function versionSummaryFrom(r: Row): VersionSummary {
  return {
    id: str(r.id),
    title: str(r.title),
    createdAt: str(r.created_at),
    author: {
      id: str(r.author_id),
      email: str(r.author_email),
      name: str(r.author_name),
    },
  };
}

async function requireEditableDoc(user: User, documentId: string): Promise<DocumentDetail> {
  const doc = await getDocument(user, documentId);
  if (!doc) throw new NotFoundError();
  if (!canEdit(doc.role)) {
    throw new ForbiddenError("Only owners and editors can access version history");
  }
  return doc;
}

/**
 * Records a document snapshot. Coalesces rapid edits by the same user within
 * 2 minutes by updating the latest version row (keeping its created_at), unless
 * `forceNewVersion` is true (e.g. after a restore).
 */
export async function recordVersion(
  user: User,
  documentId: string,
  title: string,
  content: string,
  forceNewVersion = false,
): Promise<void> {
  const db = await getDb();
  const latest = await db.execute({
    sql: `SELECT id, user_id, created_at
          FROM versions
          WHERE document_id = ?
          ORDER BY created_at DESC
          LIMIT 1`,
    args: [documentId],
  });
  const last = latest.rows[0] as Row | undefined;
  const nowMs = Date.now();
  const lastMs = last ? Date.parse(str(last.created_at)) : NaN;

  if (
    !forceNewVersion &&
    last &&
    str(last.user_id) === user.id &&
    Number.isFinite(lastMs) &&
    nowMs - lastMs < COALESCE_WINDOW_MS
  ) {
    await db.execute({
      sql: `UPDATE versions SET title = ?, content = ? WHERE id = ?`,
      args: [title, content, str(last.id)],
    });
    return;
  }

  // Ensure monotonic ISO timestamps so fast consecutive inserts sort deterministically.
  const createdAtMs = Number.isFinite(lastMs) && nowMs <= lastMs ? lastMs + 1 : nowMs;
  await db.execute({
    sql: `INSERT INTO versions (id, document_id, user_id, title, content, created_at)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [newId(), documentId, user.id, title, content, new Date(createdAtMs).toISOString()],
  });
}

/** Lists up to 50 recent versions for a document (newest first). */
export async function listVersions(user: User, documentId: string): Promise<VersionSummary[]> {
  await requireEditableDoc(user, documentId);
  const db = await getDb();
  const res = await db.execute({
    sql: `SELECT v.id, v.title, v.created_at,
                 u.id AS author_id, u.email AS author_email, u.name AS author_name
          FROM versions v
          JOIN users u ON u.id = v.user_id
          WHERE v.document_id = ?
          ORDER BY v.created_at DESC
          LIMIT ?`,
    args: [documentId, MAX_VERSIONS_LIST],
  });
  return res.rows.map(versionSummaryFrom);
}

/** Reads one version snapshot (including HTML content) for owners and editors. */
export async function getVersion(
  user: User,
  documentId: string,
  versionId: string,
): Promise<VersionDetail> {
  await requireEditableDoc(user, documentId);
  const db = await getDb();
  const res = await db.execute({
    sql: `SELECT v.id, v.title, v.content, v.created_at,
                 u.id AS author_id, u.email AS author_email, u.name AS author_name
          FROM versions v
          JOIN users u ON u.id = v.user_id
          WHERE v.id = ? AND v.document_id = ?`,
    args: [versionId, documentId],
  });
  const row = res.rows[0] as Row | undefined;
  if (!row) throw new NotFoundError("Version not found");
  return {
    ...versionSummaryFrom(row),
    content: str(row.content),
  };
}

/**
 * Restores a document to a prior version. Saves the current state first so
 * the restore itself can be undone, then updates the document without
 * optimistic concurrency checks.
 */
export async function restoreVersion(
  user: User,
  documentId: string,
  versionId: string,
): Promise<DocumentDetail> {
  const current = await requireEditableDoc(user, documentId);
  const target = await getVersion(user, documentId, versionId);

  // Preserve the current state before overwriting it.
  await recordVersion(user, documentId, current.title, current.content);

  const restored = await updateDocument(
    user,
    documentId,
    { title: target.title, content: target.content },
    { forceNewVersion: true },
  );
  // The shared co-editing state still holds the old text: drop it, clients restart from the restored HTML.
  const { resetCollab } = await import("./collab");
  await resetCollab(documentId);
  return restored;
}
