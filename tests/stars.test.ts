import { createClient } from "@libsql/client";
import { beforeEach, describe, expect, it } from "vitest";
import { SEED_USERS, __setDbForTests } from "@/lib/db";
import {
  createDocument,
  deleteDocument,
  isDocumentStarred,
  listStarredDocuments,
  restoreFromTrash,
  setDocumentStarred,
  setGeneralAccess,
  upsertShare,
} from "@/lib/documents";
import { NotFoundError } from "@/lib/http";

const [alice, bob, carol] = SEED_USERS;

beforeEach(() => {
  __setDbForTests(createClient({ url: "file::memory:" }));
});

describe("stars", () => {
  it("tracks stars independently per user and hides revoked or trashed docs", async () => {
    const doc = await createDocument(alice, { title: "Roadmap" });
    await upsertShare(alice, doc.id, bob.email, "viewer");

    // Stranger cannot view or star
    await expect(setDocumentStarred(carol, doc.id, true)).rejects.toBeInstanceOf(NotFoundError);
    await expect(isDocumentStarred(carol, doc.id)).rejects.toBeInstanceOf(NotFoundError);

    // Owner and shared viewer star independently
    expect(await setDocumentStarred(alice, doc.id, true)).toEqual({ starred: true });
    expect(await isDocumentStarred(alice, doc.id)).toBe(true);
    expect(await isDocumentStarred(bob, doc.id)).toBe(false);

    await setDocumentStarred(bob, doc.id, true);
    expect((await listStarredDocuments(alice)).map((d) => d.id)).toEqual([doc.id]);
    expect((await listStarredDocuments(bob)).map((d) => d.id)).toEqual([doc.id]);

    // Link access viewer can star too
    await setGeneralAccess(alice, doc.id, "viewer");
    await setDocumentStarred(carol, doc.id, true);
    const carolStars = await listStarredDocuments(carol);
    expect(carolStars).toHaveLength(1);
    expect(carolStars[0].via).toBe("link");

    // Trashed document disappears from starred lists and cannot be starred
    await deleteDocument(alice, doc.id);
    expect(await listStarredDocuments(alice)).toHaveLength(0);
    expect(await listStarredDocuments(bob)).toHaveLength(0);
    await expect(setDocumentStarred(alice, doc.id, true)).rejects.toBeInstanceOf(NotFoundError);

    // Restoring makes active again; unstarring removes for that user only
    await restoreFromTrash(alice, doc.id);
    await setDocumentStarred(alice, doc.id, false);
    expect(await isDocumentStarred(alice, doc.id)).toBe(false);
    expect(await isDocumentStarred(bob, doc.id)).toBe(true);
  });
});
