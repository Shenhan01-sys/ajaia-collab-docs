import { beforeEach, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { __setDbForTests, getDb, SEED_USERS } from "@/lib/db";
import { copyDocument, createDocument, getDocument, updateDocument, upsertShare } from "@/lib/documents";
import { DEFAULT_PAGE_SETTINGS } from "@/lib/types";

describe("per-document pageSettings / margins", () => {
  beforeEach(() => __setDbForTests(createClient({ url: "file::memory:" })));

  it("persists margins per document, enforces edit permissions, and merges partial settings", async () => {
    const [alice, bob, carol] = SEED_USERS;
    const doc = await createDocument(alice, { title: "Margins" });
    expect(doc.pageSettings).toEqual(DEFAULT_PAGE_SETTINGS);

    await upsertShare(alice, doc.id, bob.email, "viewer");
    await upsertShare(alice, doc.id, carol.email, "editor");

    // Viewer cannot change margins (403)
    await expect(
      updateDocument(bob, doc.id, { pageSettings: { marginLeft: 48, marginRight: 48 } }),
    ).rejects.toMatchObject({ status: 403 });

    // Invalid margins are rejected (400)
    await expect(
      updateDocument(alice, doc.id, { pageSettings: { marginLeft: 400, marginRight: 400 } }),
    ).rejects.toMatchObject({ status: 400 });

    // Owner updates paperSize and margins; editor updates only marginLeft (paperSize stays intact)
    await updateDocument(alice, doc.id, {
      pageSettings: { marginLeft: 64, marginRight: 120, paperSize: "a4", orientation: "landscape" },
    });
    const afterEditor = await updateDocument(carol, doc.id, {
      pageSettings: { marginLeft: 48 },
    });
    expect(afterEditor.pageSettings).toEqual({
      marginLeft: 48,
      marginRight: 120,
      paperSize: "a4",
      orientation: "landscape",
    });

    // Viewer reads updated margins
    const bobView = await getDocument(bob, doc.id);
    expect(bobView?.pageSettings).toEqual(afterEditor.pageSettings);

    // Copy preserves page settings
    const copy = await copyDocument(bob, doc.id);
    expect(copy.pageSettings).toEqual(afterEditor.pageSettings);
  });

  it("migrates an existing SQLite documents table missing page_settings idempotently", async () => {
    const client = createClient({ url: "file::memory:" });
    await client.execute("CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL)");
    await client.execute(
      "CREATE TABLE documents (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
    );
    __setDbForTests(client);
    const db = await getDb();
    const cols = await db.execute("PRAGMA table_info(documents)");
    expect(cols.rows.some((r) => r.name === "page_settings")).toBe(true);
  });
});
