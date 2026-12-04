// Database access. libSQL: a local SQLite file in development (zero setup),
// Turso in production (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN).
import { createClient, type Client } from "@libsql/client";
import type { User } from "./types";

export const SEED_USERS: User[] = [
  { id: "u_alice", email: "alice@ajaia.test", name: "Alice Chen" },
  { id: "u_bob", email: "bob@ajaia.test", name: "Bob Rivera" },
  { id: "u_carol", email: "carol@ajaia.test", name: "Carol Okafor" },
];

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
];

let client: Client | null = null;
let ready: Promise<void> | null = null;

function makeClient(): Client {
  const url = process.env.TURSO_DATABASE_URL ?? "file:local.db";
  return createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
}

async function init(c: Client): Promise<void> {
  await c.execute("PRAGMA foreign_keys = ON").catch(() => {});
  await c.batch(SCHEMA, "write");
  await c.batch(
    SEED_USERS.map((u) => ({
      sql: "INSERT OR IGNORE INTO users (id, email, name) VALUES (?, ?, ?)",
      args: [u.id, u.email, u.name],
    })),
    "write",
  );
}

/** Returns a ready client. Schema and seed users are created on first use. */
export async function getDb(): Promise<Client> {
  if (!client) client = makeClient();
  if (!ready) {
    ready = init(client).catch((e) => {
      ready = null;
      throw e;
    });
  }
  await ready;
  return client;
}

/** Test helper: use an isolated database (e.g. "file::memory:"). */
export function __setDbForTests(c: Client): void {
  client = c;
  ready = null;
}

export const newId = (): string => crypto.randomUUID();
export const nowIso = (): string => new Date().toISOString();
