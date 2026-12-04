import { beforeEach, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { __setDbForTests, SEED_USERS } from "@/lib/db";
import { createDocument, getDocument, updateDocument, deleteDocument, upsertShare } from "@/lib/documents";

describe("document access", () => {
  beforeEach(() => __setDbForTests(createClient({ url: "file::memory:" })));
  it("enforces sharing and ownership", async () => {
    const [owner, bob, carol] = SEED_USERS;
    const doc = await createDocument(owner, { title: "Test" });
    expect(await getDocument(carol, doc.id)).toBeNull();
    await upsertShare(owner, doc.id, bob.email, "viewer");
    await expect(updateDocument(bob, doc.id, { content: "no" })).rejects.toMatchObject({ status: 403 });
    await expect(upsertShare(bob, doc.id, carol.email, "editor")).rejects.toMatchObject({ status: 403 });
    await expect(deleteDocument(bob, doc.id)).rejects.toMatchObject({ status: 403 });
    await expect(upsertShare(owner, doc.id, owner.email, "editor")).rejects.toMatchObject({ status: 400 });
    await upsertShare(owner, doc.id, bob.email, "editor");
    expect((await updateDocument(bob, doc.id, { content: "yes" })).content).toBe("yes");
    await deleteDocument(owner, doc.id);
    expect(await getDocument(owner, doc.id)).toBeNull();
  });
});
