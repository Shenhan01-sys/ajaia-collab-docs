import { beforeEach, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { __setDbForTests, SEED_USERS } from "@/lib/db";
import { createDocument, upsertShare } from "@/lib/documents";
import { addComment, deleteComment, listComments, setResolved } from "@/lib/comments";

describe("comments", () => {
  beforeEach(() => __setDbForTests(createClient({ url: "file::memory:" })));
  it("enforces access, authorship, and resolution", async () => {
    const [alice, bob, carol] = SEED_USERS;
    const doc = await createDocument(alice, { title: "Comments" });
    await upsertShare(alice, doc.id, bob.email, "viewer");
    const first = await addComment(alice, doc.id, { body: "First", quote: "text" });
    const second = await addComment(bob, doc.id, { body: " Viewer comment " });
    expect(second.body).toBe("Viewer comment");
    expect(await listComments(bob, doc.id)).toHaveLength(2);
    await expect(listComments(carol, doc.id)).rejects.toMatchObject({ status: 404 });
    await expect(addComment(carol, doc.id, { body: "No access" })).rejects.toMatchObject({ status: 404 });
    await expect(setResolved(bob, doc.id, first.id, true)).rejects.toMatchObject({ status: 403 });
    await expect(deleteComment(bob, doc.id, first.id)).rejects.toMatchObject({ status: 403 });
    expect((await setResolved(bob, doc.id, second.id, true)).resolved).toBe(true);
    expect((await setResolved(alice, doc.id, second.id, false)).resolved).toBe(false);
    await upsertShare(alice, doc.id, carol.email, "editor");
    expect((await setResolved(carol, doc.id, first.id, true)).resolved).toBe(true);
    await expect(deleteComment(carol, doc.id, first.id)).rejects.toMatchObject({ status: 403 });
    await expect(addComment(bob, doc.id, { body: "   " })).rejects.toMatchObject({ status: 400 });
    await expect(addComment(bob, doc.id, { body: "ok", quote: "x".repeat(501) })).rejects.toMatchObject({ status: 400 });
    await deleteComment(alice, doc.id, second.id);
    expect(await listComments(alice, doc.id)).toHaveLength(1);
  });
});
