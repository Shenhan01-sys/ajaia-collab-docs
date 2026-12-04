import { beforeEach, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { __setDbForTests, SEED_USERS } from "@/lib/db";
import {
  buildSnippet,
  createDocument,
  deleteDocument,
  extractPlainText,
  getDocument,
  listDocuments,
  removeShare,
  setGeneralAccess,
  upsertShare,
} from "@/lib/documents";

describe("document content search", () => {
  beforeEach(() => __setDbForTests(createClient({ url: "file::memory:" })));

  it("extracts plain text without matching HTML tags or attributes", () => {
    const html = '<p>Hello <strong>roadmap</strong></p><p>Budget &amp; Q4</p><img src="data:image/png;base64,secretblob">';
    const text = extractPlainText(html);
    expect(text).toBe("Hello roadmap Budget & Q4");
    expect(text).not.toContain("strong");
    expect(text).not.toContain("base64");
    expect(buildSnippet(text, "roadmap")).toContain("roadmap");
    expect(buildSnippet(text, "strong")).toBeUndefined();
  });

  it("searches title and body content with snippets while strictly enforcing permissions", async () => {
    const [alice, bob, carol] = SEED_USERS;

    const alicePrivate = await createDocument(alice, {
      title: "Private Notes",
      content: "<p>Top secret phoenix launch timeline and budget numbers.</p>",
    });
    const aliceSharedToBob = await createDocument(alice, {
      title: "Weekly Sync",
      content: "<p>Discussing phoenix architecture with Bob.</p>",
    });
    await upsertShare(alice, aliceSharedToBob.id, bob.email, "viewer");

    const bobOwned = await createDocument(bob, {
      title: "Bob Draft",
      content: "<p>Independent phoenix checklist for release.</p>",
    });

    const linkDoc = await createDocument(alice, {
      title: "Workspace Handbook",
      content: "<p>Includes phoenix onboarding instructions for visitors.</p>",
    });
    await setGeneralAccess(alice, linkDoc.id, "viewer");
    // Carol visits the link so it appears in her Shared with me.
    await getDocument(carol, linkDoc.id);

    // Alice sees her owned docs (including private and linkDoc) matching "phoenix".
    const aliceRes = await listDocuments(alice, "PHOENIX");
    expect(aliceRes.owned.map((d) => d.id).sort()).toEqual(
      [alicePrivate.id, aliceSharedToBob.id, linkDoc.id].sort(),
    );
    expect(aliceRes.shared).toEqual([]);
    expect(aliceRes.owned.find((d) => d.id === alicePrivate.id)?.snippet).toContain("phoenix launch");

    // Bob sees his own doc and the doc shared with him, NEVER Alice's private or unvisited linkDoc.
    const bobRes = await listDocuments(bob, "phoenix");
    expect(bobRes.owned.map((d) => d.id)).toEqual([bobOwned.id]);
    expect(bobRes.shared.map((d) => d.id)).toEqual([aliceSharedToBob.id]);
    expect(bobRes.shared[0].snippet).toContain("phoenix architecture");

    // Carol sees ONLY linkDoc (visited via link), never Alice's private or Bob's doc.
    const carolRes = await listDocuments(carol, "phoenix");
    expect(carolRes.owned).toEqual([]);
    expect(carolRes.shared.map((d) => d.id)).toEqual([linkDoc.id]);

    // Revoking share or restricting link immediately removes them from search.
    await removeShare(alice, aliceSharedToBob.id, bob.id);
    await setGeneralAccess(alice, linkDoc.id, "restricted");
    expect((await listDocuments(bob, "phoenix")).shared).toEqual([]);
    expect((await listDocuments(carol, "phoenix")).shared).toEqual([]);

    // Trashed documents never appear in search results.
    await deleteDocument(alice, alicePrivate.id);
    expect((await listDocuments(alice, "phoenix")).owned.map((d) => d.id)).not.toContain(alicePrivate.id);

    // HTML tag/attribute names do not produce false positives.
    expect((await listDocuments(alice, "strong")).owned).toEqual([]);
  });
});
