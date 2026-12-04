import { createClient } from "@libsql/client";
import { beforeEach, describe, expect, it } from "vitest";
import { addComment, listComments } from "@/lib/comments";
import { SEED_USERS, __setDbForTests } from "@/lib/db";
import {
  copyDocument,
  createDocument,
  deleteDocument,
  getDocument,
  setGeneralAccess,
  upsertShare,
} from "@/lib/documents";
import { NotFoundError } from "@/lib/http";
import { MAX_TITLE_LENGTH } from "@/lib/types";
import { countTextStats } from "@/components/editor/wordCount";

const [alice, bob, carol] = SEED_USERS;

describe("copyDocument", () => {
  beforeEach(() => __setDbForTests(createClient({ url: "file::memory:" })));

  it("denies callers without read access (404) and hides trashed documents", async () => {
    const doc = await createDocument(alice, { title: "Secret", content: "<p>Top secret</p>" });

    await expect(copyDocument(carol, doc.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(copyDocument(carol, doc.id)).rejects.toMatchObject({ status: 404 });

    await deleteDocument(alice, doc.id);
    await expect(copyDocument(alice, doc.id)).rejects.toMatchObject({ status: 404 });
  });

  it("lets a viewer copy content into a fresh unshared document without comments", async () => {
    const doc = await createDocument(alice, {
      title: "Project Plan",
      content: "<h1>Plan</h1><p>Milestone one</p>",
    });
    await upsertShare(alice, doc.id, bob.email, "viewer");
    await addComment(alice, doc.id, { body: "Private review note", quote: "Milestone" });

    const copy = await copyDocument(bob, doc.id);
    expect(copy.id).not.toBe(doc.id);
    expect(copy.title).toBe("Copy of Project Plan");
    expect(copy.content).toBe("<h1>Plan</h1><p>Milestone one</p>");
    expect(copy.owner.id).toBe(bob.id);
    expect(copy.role).toBe("owner");
    expect(copy.shares).toEqual([]);
    expect(copy.generalAccess).toBe("restricted");
    expect(copy.viaLink).toBe(false);

    // Original owner and other users do not have access to Bob's copy.
    expect(await getDocument(alice, copy.id)).toBeNull();
    expect(await getDocument(carol, copy.id)).toBeNull();

    // Original comments do not carry over.
    expect(await listComments(bob, doc.id)).toHaveLength(1);
    expect(await listComments(bob, copy.id)).toHaveLength(0);
  });

  it("supports link-access readers and clamps copied titles to MAX_TITLE_LENGTH", async () => {
    const longTitle = "A".repeat(MAX_TITLE_LENGTH);
    const doc = await createDocument(alice, { title: longTitle, content: "<p>Via link</p>" });
    await setGeneralAccess(alice, doc.id, "viewer");

    const copy = await copyDocument(carol, doc.id);
    expect(copy.owner.id).toBe(carol.id);
    expect(copy.role).toBe("owner");
    expect(copy.title).toHaveLength(MAX_TITLE_LENGTH);
    expect(copy.title.startsWith("Copy of ")).toBe(true);
    expect(copy.generalAccess).toBe("restricted");
    expect(copy.content).toBe("<p>Via link</p>");
  });
});

describe("countTextStats", () => {
  it("counts words, characters, and characters excluding spaces", () => {
    expect(countTextStats("")).toEqual({ words: 0, characters: 0, charactersNoSpaces: 0 });
    expect(countTextStats("   \n  ")).toEqual({ words: 0, characters: 6, charactersNoSpaces: 0 });
    expect(countTextStats("Hello world\nNext line", "Hello worldNext line")).toEqual({
      words: 4,
      characters: 20,
      charactersNoSpaces: 18,
    });
  });
});
