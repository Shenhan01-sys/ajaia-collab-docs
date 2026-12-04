// Database access behind one small interface.
// - Local development and tests: SQLite file via libSQL (zero setup).
// - Production: Postgres (Neon free tier on Vercel) when DATABASE_URL or
//   POSTGRES_URL is set. The app SQL is written to run on both dialects; the
//   adapter only rewrites "?" placeholders to "$1, $2, ...".
// - TURSO_DATABASE_URL (+ TURSO_AUTH_TOKEN) is still honoured if set.
import { createClient, type Client, type InValue } from "@libsql/client";
import type { User } from "./types";

export const SEED_USERS: User[] = [
  { id: "u_alice", email: "alice@ajaia.test", name: "Alice Chen" },
  { id: "u_bob", email: "bob@ajaia.test", name: "Bob Rivera" },
  { id: "u_carol", email: "carol@ajaia.test", name: "Carol Okafor" },
];

export type DbValue = string | number | null;
export type DbRow = Record<string, unknown>;
export interface DbStatement {
  sql: string;
  args?: DbValue[];
}
export interface DbResult {
  rows: DbRow[];
  rowsAffected: number;
}
export interface Db {
  readonly dialect: "sqlite" | "postgres";
  execute(stmt: DbStatement | string): Promise<DbResult>;
  /** Runs all statements in one transaction. */
  batch(stmts: (DbStatement | string)[], mode?: "write" | "read"): Promise<DbResult[]>;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id TEXT PRIMARY KEY,
     email TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS documents (
     id TEXT PRIMARY KEY,
     owner_id TEXT NOT NULL REFERENCES users(id),
     title TEXT NOT NULL,
     content TEXT NOT NULL DEFAULT '',
     page_settings TEXT,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id)`,
  `CREATE TABLE IF NOT EXISTS shares (
     document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     user_id TEXT NOT NULL REFERENCES users(id),
     role TEXT NOT NULL CHECK (role IN ('editor','viewer')),
     created_at TEXT NOT NULL,
     PRIMARY KEY (document_id, user_id)
   )`,
  `CREATE INDEX IF NOT EXISTS idx_shares_user ON shares(user_id)`,
  `CREATE TABLE IF NOT EXISTS comments (
     id TEXT PRIMARY KEY,
     document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     user_id TEXT NOT NULL REFERENCES users(id),
     quote TEXT NOT NULL DEFAULT '',
     body TEXT NOT NULL,
     resolved INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS idx_comments_document ON comments(document_id)`,
  `CREATE TABLE IF NOT EXISTS comment_replies (
     id TEXT PRIMARY KEY,
     comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
     document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     user_id TEXT NOT NULL REFERENCES users(id),
     body TEXT NOT NULL,
     created_at TEXT NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS idx_comment_replies_comment ON comment_replies(comment_id)`,
  `CREATE INDEX IF NOT EXISTS idx_comment_replies_document ON comment_replies(document_id)`,
  `CREATE TABLE IF NOT EXISTS versions (
     id TEXT PRIMARY KEY,
     document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     user_id TEXT NOT NULL REFERENCES users(id),
     title TEXT NOT NULL,
     content TEXT NOT NULL,
     created_at TEXT NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS idx_versions_document ON versions(document_id)`,
  // General access ("anyone in the workspace with the link"). A separate table
  // instead of a new column so existing databases need no ALTER TABLE.
  `CREATE TABLE IF NOT EXISTS page_settings (
     document_id TEXT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
     margin_left INTEGER NOT NULL,
     margin_right INTEGER NOT NULL,
     updated_at TEXT NOT NULL
   )`,
  // Documents a user opened through a general-access link, so they show up
  // under "Shared with me" like in Google Docs.
  `CREATE TABLE IF NOT EXISTS link_visits (
     document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     user_id TEXT NOT NULL REFERENCES users(id),
     last_opened_at TEXT NOT NULL,
     PRIMARY KEY (document_id, user_id)
   )`,
  `CREATE TABLE IF NOT EXISTS link_access (
     document_id TEXT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
     role TEXT NOT NULL CHECK (role IN ('editor','viewer')),
     updated_at TEXT NOT NULL
   )`,
  // Real-time co-editing over HTTP polling: Yjs updates in order (seq), and the
  // cursors/names of the people who have the document open. client_id is TEXT
  // because Yjs ids are unsigned 32-bit numbers, which do not fit a Postgres INTEGER.
  `CREATE TABLE IF NOT EXISTS yjs_updates (
     document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     seq INTEGER NOT NULL,
     update_b64 TEXT NOT NULL,
     created_at TEXT NOT NULL,
     PRIMARY KEY (document_id, seq)
   )`,
  `CREATE TABLE IF NOT EXISTS awareness (
     document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     client_id TEXT NOT NULL,
     user_id TEXT NOT NULL REFERENCES users(id),
     state_b64 TEXT NOT NULL,
     updated_at TEXT NOT NULL,
     PRIMARY KEY (document_id, client_id)
   )`,
  `CREATE TABLE IF NOT EXISTS presence (
     document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     user_id TEXT NOT NULL REFERENCES users(id),
     last_seen TEXT NOT NULL,
     PRIMARY KEY (document_id, user_id)
   )`,
  `CREATE TABLE IF NOT EXISTS trash (
     document_id TEXT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
     deleted_at TEXT NOT NULL,
     deleted_by TEXT NOT NULL REFERENCES users(id)
   )`,
  `CREATE TABLE IF NOT EXISTS stars (
     user_id TEXT NOT NULL REFERENCES users(id),
     document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     starred_at TEXT NOT NULL,
     PRIMARY KEY (user_id, document_id)
   )`,
];

const norm = (s: DbStatement | string): DbStatement =>
  typeof s === "string" ? { sql: s, args: [] } : { sql: s.sql, args: s.args ?? [] };

// ---------- SQLite / libSQL ----------

function fromLibsql(c: Client): Db {
  const run = (s: DbStatement) => ({ sql: s.sql, args: (s.args ?? []) as InValue[] });
  const toResult = (r: { rows: unknown[]; rowsAffected: number }): DbResult => ({
    rows: r.rows as DbRow[],
    rowsAffected: r.rowsAffected,
  });
  return {
    dialect: "sqlite",
    async execute(stmt) {
      return toResult(await c.execute(run(norm(stmt))));
    },
    async batch(stmts, mode = "write") {
      const res = await c.batch(stmts.map((s) => run(norm(s))), mode);
      return res.map(toResult);
    },
  };
}

// ---------- Postgres ----------

/** Rewrites "?" placeholders to "$n". The app SQL never uses "?" inside literals. */
export function toPgPlaceholders(sql: string): string {
  let n = 0;
  return sql.replace(/\?/g, () => `$${++n}`);
}

async function fromPostgres(url: string): Promise<Db> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: url, max: 3 });
  const toResult = (r: { rows: DbRow[]; rowCount: number | null }): DbResult => ({
    rows: r.rows,
    rowsAffected: r.rowCount ?? 0,
  });
  return {
    dialect: "postgres",
    async execute(stmt) {
      const s = norm(stmt);
      return toResult(await pool.query(toPgPlaceholders(s.sql), s.args));
    },
    async batch(stmts) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const out: DbResult[] = [];
        for (const raw of stmts) {
          const s = norm(raw);
          out.push(toResult(await client.query(toPgPlaceholders(s.sql), s.args)));
        }
        await client.query("COMMIT");
        return out;
      } catch (e) {
        await client.query("ROLLBACK").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
  };
}

// ---------- lifecycle ----------

let db: Promise<Db> | null = null;
let ready: Promise<void> | null = null;

function makeDb(): Promise<Db> {
  const pgUrl = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (pgUrl) return fromPostgres(pgUrl);
  const url = process.env.TURSO_DATABASE_URL ?? "file:local.db";
  return Promise.resolve(
    fromLibsql(createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN })),
  );
}

async function init(d: Db): Promise<void> {
  if (d.dialect === "sqlite") await d.execute("PRAGMA foreign_keys = ON").catch(() => {});
  for (const s of SCHEMA) await d.execute(s);
  if (d.dialect === "postgres") {
    await d.execute("ALTER TABLE documents ADD COLUMN IF NOT EXISTS page_settings TEXT");
  } else {
    const cols = await d.execute("PRAGMA table_info(documents)");
    if (!cols.rows.some((r) => r.name === "page_settings")) {
      await d.execute("ALTER TABLE documents ADD COLUMN page_settings TEXT");
    }
  }
  await d.batch(
    SEED_USERS.map((u) => ({
      sql: "INSERT INTO users (id, email, name) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING",
      args: [u.id, u.email, u.name],
    })),
  );
}

/** Returns a ready database. Schema and seed users are created on first use. */
export async function getDb(): Promise<Db> {
  if (!db) db = makeDb();
  const d = await db;
  if (!ready) {
    ready = init(d).catch(async (e) => {
      // Two cold starts can race on CREATE TABLE in Postgres; retry once.
      try {
        await init(d);
      } catch {
        ready = null;
        throw e;
      }
    });
  }
  await ready;
  return d;
}

/** Test helper: use an isolated libSQL database (e.g. "file::memory:"). */
export function __setDbForTests(c: Client): void {
  db = Promise.resolve(fromLibsql(c));
  ready = null;
}

export const newId = (): string => crypto.randomUUID();
export const nowIso = (): string => new Date().toISOString();
