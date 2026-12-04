// Server side of real-time co-editing. Clients keep a Yjs document and exchange
// updates with the server over plain HTTP (no WebSocket): each request pushes
// the client's new updates and returns the ones it has not seen yet. Yjs makes
// every replica converge, so the server only has to store the updates in order.
import * as Y from "yjs";
import { z } from "zod";
import { getDb, nowIso } from "./db";
import { getDocument } from "./documents";
import { BadRequestError, ForbiddenError, NotFoundError } from "./http";
import { canEdit } from "./permissions";
import type { User } from "./types";

/** More rows than this are merged into one. */
export const COMPACT_AFTER = 200;
/** Cursors older than this are not returned. */
export const AWARENESS_ACTIVE_MS = 10_000;
const AWARENESS_PRUNE_MS = 60_000;
const MAX_UPDATE_B64 = 2_800_000; // about 2 MB of binary per request
const INSERT_RETRIES = 6;

export const collabBodySchema = z.object({
  /** Highest seq the client has already applied. */
  since: z.number().int().min(0).default(0),
  updates: z.array(z.string().max(MAX_UPDATE_B64)).max(100).optional(),
  /** The updates fill an empty document from its HTML; accepted only while the server has no state. */
  init: z.boolean().optional(),
  awareness: z
    .object({ clientId: z.string().regex(/^\d{1,10}$/), update: z.string().max(8000) })
    .optional(),
  /** The tab is closing: forget this client's cursor. */
  leave: z.object({ clientId: z.string().regex(/^\d{1,10}$/) }).optional(),
});
export type CollabBody = z.infer<typeof collabBodySchema>;

export interface CollabResponse {
  updates: string[];
  latestSeq: number;
  /** The client is ahead of the server (state was reset, for example by a restore): start over. */
  reset: boolean;
  /** For an init request: false means the server already had state and the updates were ignored. */
  initialised?: boolean;
  awareness: { clientId: string; update: string }[];
}

const b64 = (u: Uint8Array): string => Buffer.from(u).toString("base64");
const unb64 = (s: string): Uint8Array => new Uint8Array(Buffer.from(s, "base64"));

async function latestSeqOf(documentId: string): Promise<number> {
  const db = await getDb();
  const r = await db.execute({
    sql: "SELECT MAX(seq) AS m FROM yjs_updates WHERE document_id = ?",
    args: [documentId],
  });
  const m = r.rows[0]?.m;
  return m == null ? 0 : Number(m);
}

/** Appends one update row. A concurrent writer may take the same seq, so retry with the next one. */
async function appendUpdate(documentId: string, update: string): Promise<number> {
  const db = await getDb();
  let lastError: unknown;
  for (let i = 0; i < INSERT_RETRIES; i++) {
    const seq = (await latestSeqOf(documentId)) + 1;
    try {
      await db.execute({
        sql: "INSERT INTO yjs_updates (document_id, seq, update_b64, created_at) VALUES (?, ?, ?, ?)",
        args: [documentId, seq, update, nowIso()],
      });
      return seq;
    } catch (e) {
      lastError = e; // primary key clash with a concurrent writer
    }
  }
  throw lastError;
}

/** Merges all rows into the last one so the table does not grow without limit. */
async function compact(documentId: string): Promise<void> {
  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT seq, update_b64 FROM yjs_updates WHERE document_id = ? AND update_b64 <> '' ORDER BY seq",
    args: [documentId],
  });
  if (res.rows.length <= COMPACT_AFTER) return;
  const last = Number(res.rows[res.rows.length - 1].seq);
  const merged = b64(Y.mergeUpdates(res.rows.map((r) => unb64(String(r.update_b64)))));
  await db.batch(
    [
      { sql: "UPDATE yjs_updates SET update_b64 = ? WHERE document_id = ? AND seq = ?", args: [merged, documentId, last] },
      { sql: "DELETE FROM yjs_updates WHERE document_id = ? AND seq < ? AND update_b64 <> ''", args: [documentId, last] },
    ],
    "write",
  );
}

/**
 * Forgets the shared state, for example after a version restore replaced the
 * content. A marker row (empty update) stays behind: clients that were editing
 * the old state see it, are told to start over, and cannot push their old
 * updates back in.
 */
export async function resetCollab(documentId: string): Promise<void> {
  const db = await getDb();
  const latest = await latestSeqOf(documentId);
  await db.batch(
    [
      { sql: "DELETE FROM yjs_updates WHERE document_id = ?", args: [documentId] },
      { sql: "DELETE FROM awareness WHERE document_id = ?", args: [documentId] },
    ],
    "write",
  );
  if (latest > 0) {
    await db.execute({
      sql: "INSERT INTO yjs_updates (document_id, seq, update_b64, created_at) VALUES (?, ?, '', ?)",
      args: [documentId, latest + 1, nowIso()],
    });
  }
}

/** Sequence number of the newest reset marker, or 0. */
async function resetMarkerSeq(documentId: string): Promise<number> {
  const db = await getDb();
  const r = await db.execute({
    sql: "SELECT MAX(seq) AS m FROM yjs_updates WHERE document_id = ? AND update_b64 = ''",
    args: [documentId],
  });
  const m = r.rows[0]?.m;
  return m == null ? 0 : Number(m);
}

async function realUpdateCount(documentId: string): Promise<number> {
  const db = await getDb();
  const r = await db.execute({
    sql: "SELECT COUNT(*) AS n FROM yjs_updates WHERE document_id = ? AND update_b64 <> ''",
    args: [documentId],
  });
  return Number(r.rows[0]?.n ?? 0);
}

/**
 * One round trip: store the caller's updates (edit access) and cursor (read
 * access), then return what is new. A viewer can poll with no updates.
 */
export async function syncCollab(user: User, documentId: string, body: CollabBody): Promise<CollabResponse> {
  const doc = await getDocument(user, documentId);
  if (!doc) throw new NotFoundError();
  const db = await getDb();

  const incoming = body.updates ?? [];
  let initialised: boolean | undefined;
  if (incoming.length > 0) {
    if (!canEdit(doc.role)) throw new ForbiddenError("You have view-only access to this document");
    let merged: string;
    try {
      merged = incoming.length === 1 ? incoming[0] : b64(Y.mergeUpdates(incoming.map(unb64)));
      // Reject anything that is not a valid Yjs update before it is stored for everyone.
      Y.applyUpdate(new Y.Doc(), unb64(merged));
    } catch {
      throw new BadRequestError("Invalid update");
    }
    if (body.init) {
      // Only the very first state may be created from the HTML; later "inits" would duplicate the text.
      initialised = (await realUpdateCount(documentId)) === 0;
      if (initialised) {
        try {
          // A fixed seq (newest + 1): two racing inits compute the same one and the primary key lets only one in.
          await db.execute({
            sql: "INSERT INTO yjs_updates (document_id, seq, update_b64, created_at) VALUES (?, ?, ?, ?)",
            args: [documentId, (await latestSeqOf(documentId)) + 1, merged, nowIso()],
          });
        } catch {
          initialised = false; // another client got there first
        }
      }
    } else if (body.since >= (await resetMarkerSeq(documentId))) {
      await appendUpdate(documentId, merged);
      await compact(documentId);
    }
    // else: the state was reset after this client last synced; its updates belong to the old text and are dropped.
  }

  const latestSeq = await latestSeqOf(documentId);
  // A client that started from zero never needs a reset; one that synced before the marker does.
  const reset = body.since > latestSeq || (body.since > 0 && body.since < (await resetMarkerSeq(documentId)));
  const rows = reset
    ? []
    : (
        await db.execute({
          sql: "SELECT update_b64 FROM yjs_updates WHERE document_id = ? AND seq > ? AND update_b64 <> '' ORDER BY seq",
          args: [documentId, body.since],
        })
      ).rows;

  // Cursors.
  const now = Date.now();
  if (body.leave) {
    await db.execute({
      sql: "DELETE FROM awareness WHERE document_id = ? AND client_id = ? AND user_id = ?",
      args: [documentId, body.leave.clientId, user.id],
    });
  }
  if (body.awareness) {
    await db.execute({
      sql: `INSERT INTO awareness (document_id, client_id, user_id, state_b64, updated_at) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(document_id, client_id) DO UPDATE
              SET state_b64 = excluded.state_b64, updated_at = excluded.updated_at
              WHERE awareness.user_id = excluded.user_id`,
      args: [documentId, body.awareness.clientId, user.id, body.awareness.update, nowIso()],
    });
  }
  await db.execute({
    sql: "DELETE FROM awareness WHERE document_id = ? AND updated_at < ?",
    args: [documentId, new Date(now - AWARENESS_PRUNE_MS).toISOString()],
  });
  const cursors = await db.execute({
    sql: `SELECT client_id, state_b64 FROM awareness
          WHERE document_id = ? AND updated_at >= ? AND client_id <> ?`,
    args: [
      documentId,
      new Date(now - AWARENESS_ACTIVE_MS).toISOString(),
      body.awareness?.clientId ?? body.leave?.clientId ?? "",
    ],
  });

  return {
    updates: rows.map((r) => String(r.update_b64)),
    latestSeq,
    reset,
    ...(initialised === undefined ? {} : { initialised }),
    awareness: cursors.rows.map((r) => ({ clientId: String(r.client_id), update: String(r.state_b64) })),
  };
}
