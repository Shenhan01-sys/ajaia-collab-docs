import { beforeEach, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { __setDbForTests, SEED_USERS } from "@/lib/db";
import { createDocument, upsertShare } from "@/lib/documents";
import { addComment, addReply, deleteComment, deleteReply, listComments, setResolved } from "@/lib/comments";
import { deleteDocument } from "@/lib/documents";

describe("comments", () => {
  beforeEach(() => __setDbForTests(createClient({ url: "file::memory:" })));
  it("enforces access, authorship, and resolution", async () => {
    const [alice, bob, carol] = SEED_USERS;
    const doc = await createDocument(alice, { title: "Comments" });
    await upsertShare(alice, doc.id, bob.email, "viewer");
    const first = await addComment(alice, doc.id, { body: "First", quote: "text" });
    const second = await addComment(bob, doc.id, { body: " Viewer comment " });
    expect(second.body).toBe("Viewer comment");
    expect(second.replies).toEqual([]);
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

  it("supports threaded replies with access, validation, and cascade delete", async () => {
    const [alice, bob, carol] = SEED_USERS;
    const doc = await createDocument(alice, { title: "Threaded" });
    const otherDoc = await createDocument(alice, { title: "Other" });
    await upsertShare(alice, doc.id, bob.email, "viewer");

    const parent = await addComment(alice, doc.id, { body: "Parent thread", quote: "hello" });

    // Carol without access cannot reply (404)
    await expect(addReply(carol, doc.id, parent.id, { body: "Sneaky" })).rejects.toMatchObject({ status: 404 });
    // Replying to a comment on another doc fails with 404
    await expect(addReply(alice, otherDoc.id, parent.id, { body: "Wrong doc" })).rejects.toMatchObject({ status: 404 });
    // Empty reply rejected
    await expect(addReply(bob, doc.id, parent.id, { body: "   " })).rejects.toMatchObject({ status: 400 });

    // Viewer (bob) and owner (alice) can reply; replies are ordered oldest first
    const r1 = await addReply(bob, doc.id, parent.id, { body: " Bob reply " });
    expect(r1.body).toBe("Bob reply");
    expect(r1.commentId).toBe(parent.id);
    await new Promise((r) => setTimeout(r, 2));
    const r2 = await addReply(alice, doc.id, parent.id, { body: "Alice follow-up" });

    await upsertShare(alice, doc.id, carol.email, "editor");
    await new Promise((r) => setTimeout(r, 2));
    const r3 = await addReply(carol, doc.id, parent.id, { body: "Carol editor reply" });

    const listed = await listComments(alice, doc.id);
    expect(listed).toHaveLength(1);
    expect(listed[0].replies.map((r) => r.id)).toEqual([r1.id, r2.id, r3.id]);

    // Non-owner cannot delete someone else's reply
    await expect(deleteReply(bob, doc.id, parent.id, r2.id)).rejects.toMatchObject({ status: 403 });
    await expect(deleteReply(carol, doc.id, parent.id, r1.id)).rejects.toMatchObject({ status: 403 });

    // Author can delete own reply; owner can delete any reply
    await deleteReply(carol, doc.id, parent.id, r3.id);
    await deleteReply(alice, doc.id, parent.id, r1.id);
    expect((await listComments(alice, doc.id))[0].replies.map((r) => r.id)).toEqual([r2.id]);

    // Deleting parent comment cleans up remaining replies
    await deleteComment(alice, doc.id, parent.id);
    expect(await listComments(alice, doc.id)).toEqual([]);

    // Permanent delete of document cleans up comment_replies cleanly
    const p2 = await addComment(alice, doc.id, { body: "Temp" });
    await addReply(alice, doc.id, p2.id, { body: "Temp reply" });
    await deleteDocument(alice, doc.id, { permanent: true });
    expect(await listComments(alice, doc.id).catch((e) => e.status)).toBe(404);
  });
});
