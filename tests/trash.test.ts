import { createClient } from "@libsql/client";
import { beforeEach, describe, expect, it } from "vitest";
import { SEED_USERS, __setDbForTests } from "@/lib/db";
import {
  createDocument,
  deleteDocument,
  getDocument,
  listDocuments,
  listTrash,
  restoreFromTrash,
  setGeneralAccess,
  updateDocument,
  upsertShare,
} from "@/lib/documents";
import { ForbiddenError, NotFoundError } from "@/lib/http";

const [alice, bob, carol] = SEED_USERS;

beforeEach(() => {
  __setDbForTests(createClient({ url: "file::memory:" }));
});

describe("trash", () => {
  it("soft deletes documents for owners, hides them everywhere, and allows restore", async () => {
    const doc = await createDocument(alice, { title: "Draft Spec", content: "<p>v1</p>" });
    await upsertShare(alice, doc.id, bob.email, "editor");
    await setGeneralAccess(alice, doc.id, "viewer");
    expect(await getDocument(carol, doc.id)).not.toBeNull();

    // Non-owner cannot soft-delete an active document
    await expect(deleteDocument(bob, doc.id)).rejects.toBeInstanceOf(ForbiddenError);

    // Owner soft-deletes -> moves to Trash
    await deleteDocument(alice, doc.id);

    const aliceList = await listDocuments(alice);
    expect(aliceList.owned).toHaveLength(0);
    const bobList = await listDocuments(bob);
    expect(bobList.shared).toHaveLength(0);
    const carolList = await listDocuments(carol);
    expect(carolList.shared).toHaveLength(0);

    // Normal document operations see 404 / null while trashed
    expect(await getDocument(alice, doc.id)).toBeNull();
    expect(await getDocument(bob, doc.id)).toBeNull();
    expect(await getDocument(carol, doc.id)).toBeNull();
    await expect(updateDocument(alice, doc.id, { title: "Nope" })).rejects.toBeInstanceOf(NotFoundError);
    await expect(upsertShare(alice, doc.id, carol.email, "viewer")).rejects.toBeInstanceOf(NotFoundError);
    await expect(setGeneralAccess(alice, doc.id, "restricted")).rejects.toBeInstanceOf(NotFoundError);

    // Non-owner sees empty trash and gets 404 on restore / permanent delete
    expect(await listTrash(bob)).toHaveLength(0);
    await expect(restoreFromTrash(bob, doc.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(deleteDocument(bob, doc.id, { permanent: true })).rejects.toBeInstanceOf(NotFoundError);

    // Owner sees the document in Trash
    const trash = await listTrash(alice);
    expect(trash).toHaveLength(1);
    expect(trash[0].id).toBe(doc.id);
    expect(trash[0].title).toBe("Draft Spec");
    expect(trash[0].deletedAt).toBeTruthy();

    // Owner restores it -> back in owned & shared lists with content and shares preserved
    const restored = await restoreFromTrash(alice, doc.id);
    expect(restored.title).toBe("Draft Spec");
    expect(restored.content).toBe("<p>v1</p>");
    expect(restored.shares.map((s) => s.user.id)).toContain(bob.id);
    expect(await listTrash(alice)).toHaveLength(0);
    expect((await listDocuments(alice)).owned.map((d) => d.id)).toContain(doc.id);
    expect((await listDocuments(bob)).shared.map((d) => d.id)).toContain(doc.id);
  });

  it("permanently deletes a document from trash or directly", async () => {
    const a = await createDocument(alice, { title: "Trash Then Gone" });
    await deleteDocument(alice, a.id);
    await deleteDocument(alice, a.id, { permanent: true });
    expect(await listTrash(alice)).toHaveLength(0);
    expect(await getDocument(alice, a.id)).toBeNull();
    await expect(restoreFromTrash(alice, a.id)).rejects.toBeInstanceOf(NotFoundError);

    const b = await createDocument(alice, { title: "Direct Permanent" });
    await deleteDocument(alice, b.id, { permanent: true });
    expect(await listTrash(alice)).toHaveLength(0);
    expect((await listDocuments(alice)).owned).toHaveLength(0);
  });
});
