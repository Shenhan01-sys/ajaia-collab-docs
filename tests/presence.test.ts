import { beforeEach, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { __setDbForTests, getDb, SEED_USERS } from "@/lib/db";
import { createDocument, upsertShare, removeShare } from "@/lib/documents";
import { ACTIVE_WINDOW_MS, heartbeat, leave } from "@/lib/presence";

const [alice, bob, carol] = SEED_USERS;

async function lastSeenOf(docId: string, userId: string): Promise<string | undefined> {
  const db = await getDb();
  const r = await db.execute({
    sql: "SELECT last_seen FROM presence WHERE document_id = ? AND user_id = ?",
    args: [docId, userId],
  });
  return r.rows[0] ? String(r.rows[0].last_seen) : undefined;
}

describe("presence", () => {
  beforeEach(() => __setDbForTests(createClient({ url: "file::memory:" })));

  it("lists the caller after the first beat and returns the document updatedAt", async () => {
    const doc = await createDocument(alice, { title: "P" });
    const res = await heartbeat(alice, doc.id);
    expect(res.active.map((u) => u.id)).toEqual([alice.id]);
    expect(res.updatedAt).toBe(doc.updatedAt);
  });

  it("shows two active users to each other, and a repeated beat does not duplicate", async () => {
    const doc = await createDocument(alice, { title: "P" });
    await upsertShare(alice, doc.id, bob.email, "editor");
    await heartbeat(alice, doc.id);
    await heartbeat(bob, doc.id);
    await heartbeat(bob, doc.id);
    const seenByAlice = await heartbeat(alice, doc.id);
    const seenByBob = await heartbeat(bob, doc.id);
    expect(seenByAlice.active.map((u) => u.id).sort()).toEqual([alice.id, bob.id].sort());
    expect(seenByBob.active.map((u) => u.id).sort()).toEqual([alice.id, bob.id].sort());
    const db = await getDb();
    const count = await db.execute({
      sql: "SELECT COUNT(*) AS n FROM presence WHERE document_id = ?",
      args: [doc.id],
    });
    expect(Number(count.rows[0].n)).toBe(2);
  });

  it("rejects people without access with a 404 and does not record them", async () => {
    const doc = await createDocument(alice, { title: "P" });
    await expect(heartbeat(carol, doc.id)).rejects.toMatchObject({ status: 404 });
    await expect(heartbeat(alice, "no-such-document")).rejects.toMatchObject({ status: 404 });
    expect(await lastSeenOf(doc.id, carol.id)).toBeUndefined();
  });

  it("does not count a user whose last beat is older than the active window", async () => {
    const doc = await createDocument(alice, { title: "P" });
    await upsertShare(alice, doc.id, bob.email, "viewer");
    const db = await getDb();
    const old = new Date(Date.now() - ACTIVE_WINDOW_MS - 5_000).toISOString();
    await db.execute({
      sql: "INSERT INTO presence (document_id, user_id, last_seen) VALUES (?, ?, ?)",
      args: [doc.id, bob.id, old],
    });
    const res = await heartbeat(alice, doc.id);
    expect(res.active.map((u) => u.id)).toEqual([alice.id]);
  });

  it("counts a user whose last beat is inside the window", async () => {
    const doc = await createDocument(alice, { title: "P" });
    await upsertShare(alice, doc.id, bob.email, "viewer");
    const db = await getDb();
    const recent = new Date(Date.now() - (ACTIVE_WINDOW_MS - 8_000)).toISOString();
    await db.execute({
      sql: "INSERT INTO presence (document_id, user_id, last_seen) VALUES (?, ?, ?)",
      args: [doc.id, bob.id, recent],
    });
    const res = await heartbeat(alice, doc.id);
    expect(res.active.map((u) => u.id).sort()).toEqual([alice.id, bob.id].sort());
  });

  it("drops a user from the list as soon as their access is revoked", async () => {
    const doc = await createDocument(alice, { title: "P" });
    await upsertShare(alice, doc.id, bob.email, "editor");
    await heartbeat(bob, doc.id);
    expect((await heartbeat(alice, doc.id)).active.map((u) => u.id)).toContain(bob.id);
    await removeShare(alice, doc.id, bob.id);
    expect((await heartbeat(alice, doc.id)).active.map((u) => u.id)).toEqual([alice.id]);
    await expect(heartbeat(bob, doc.id)).rejects.toMatchObject({ status: 404 });
  });

  it("leave removes only the caller's own row", async () => {
    const doc = await createDocument(alice, { title: "P" });
    await upsertShare(alice, doc.id, bob.email, "editor");
    await heartbeat(alice, doc.id);
    await heartbeat(bob, doc.id);
    await leave(bob, doc.id);
    expect(await lastSeenOf(doc.id, bob.id)).toBeUndefined();
    expect(await lastSeenOf(doc.id, alice.id)).toBeDefined();
    expect((await heartbeat(alice, doc.id)).active.map((u) => u.id)).toEqual([alice.id]);
    await expect(leave(carol, doc.id)).resolves.toBeUndefined(); // no row, no error
  });

  it("prunes very old rows on the next beat", async () => {
    const doc = await createDocument(alice, { title: "P" });
    await upsertShare(alice, doc.id, bob.email, "viewer");
    const db = await getDb();
    await db.execute({
      sql: "INSERT INTO presence (document_id, user_id, last_seen) VALUES (?, ?, ?)",
      args: [doc.id, bob.id, new Date(Date.now() - 60 * 60 * 1000).toISOString()],
    });
    await heartbeat(alice, doc.id);
    expect(await lastSeenOf(doc.id, bob.id)).toBeUndefined();
  });

  it("deleting the document removes its presence rows", async () => {
    const doc = await createDocument(alice, { title: "P" });
    await heartbeat(alice, doc.id);
    const { deleteDocument } = await import("@/lib/documents");
    await deleteDocument(alice, doc.id);
    expect(await lastSeenOf(doc.id, alice.id)).toBeUndefined();
  });
});
