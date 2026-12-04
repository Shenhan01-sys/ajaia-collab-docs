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

  it("refuses a stale save instead of overwriting another editor's change", async () => {
    const [alice, bob] = SEED_USERS;
    const doc = await createDocument(alice, { title: "Shared" });
    await upsertShare(alice, doc.id, bob.email, "editor");
    // Both open the same version.
    const seenByAlice = doc.updatedAt;
    const seenByBob = doc.updatedAt;
    await new Promise((r) => setTimeout(r, 5)); // distinct timestamps
    const saved = await updateDocument(bob, doc.id, { content: "<p>Bob</p>", baseUpdatedAt: seenByBob });
    await expect(
      updateDocument(alice, doc.id, { content: "<p>Alice</p>", baseUpdatedAt: seenByAlice }),
    ).rejects.toMatchObject({ status: 409 });
    expect((await getDocument(alice, doc.id))?.content).toBe("<p>Bob</p>");
    // Saving from the latest version works, and so does a save without a base.
    const next = await updateDocument(alice, doc.id, { content: "<p>Alice</p>", baseUpdatedAt: saved.updatedAt });
    expect(next.content).toBe("<p>Alice</p>");
    expect((await updateDocument(alice, doc.id, { title: "Renamed" })).title).toBe("Renamed");
  });
});
