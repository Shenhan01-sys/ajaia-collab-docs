import { beforeEach, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { __setDbForTests, SEED_USERS } from "@/lib/db";
import {
  createDocument,
  deleteDocument,
  getDocument,
  listDocuments,
  removeShare,
  setGeneralAccess,
  updateDocument,
  upsertShare,
} from "@/lib/documents";
import { addComment } from "@/lib/comments";
import { listVersions } from "@/lib/versions";
import { heartbeat } from "@/lib/presence";
import { resolveRole } from "@/lib/permissions";

const [alice, bob, carol] = SEED_USERS;

describe("resolveRole with a link role", () => {
  const doc = { ownerId: "o" };
  it.each<["editor" | "viewer" | null, "editor" | "viewer" | null, string | null]>([
    [null, null, null],
    [null, "viewer", "viewer"],
    [null, "editor", "editor"],
    ["viewer", null, "viewer"],
    ["editor", null, "editor"],
    ["viewer", "viewer", "viewer"],
    ["viewer", "editor", "editor"], // the link lifts an explicit viewer
    ["editor", "viewer", "editor"], // the link never lowers an explicit editor
    ["editor", "editor", "editor"],
  ])("share %s + link %s = %s", (share, link, want) => {
    expect(resolveRole("u", doc, share, link)).toBe(want);
  });

  it("the owner stays owner and the old three-argument call still works", () => {
    expect(resolveRole("o", doc, null, "viewer")).toBe("owner");
    expect(resolveRole("u", doc, "viewer")).toBe("viewer");
    expect(resolveRole("u", doc, null)).toBeNull();
  });
});

describe("general access", () => {
  beforeEach(() => __setDbForTests(createClient({ url: "file::memory:" })));

  it("is restricted by default and always reported", async () => {
    const doc = await createDocument(alice, { title: "G" });
    expect(doc.generalAccess).toBe("restricted");
    expect((await getDocument(alice, doc.id))?.generalAccess).toBe("restricted");
    expect(await getDocument(carol, doc.id)).toBeNull();
  });

  it("viewer link: Carol without a share can read but not write; editor link lets her write; restricted hides it again", async () => {
    const doc = await createDocument(alice, { title: "G", content: "<p>hi</p>" });

    const asViewer = await setGeneralAccess(alice, doc.id, "viewer");
    expect(asViewer.generalAccess).toBe("viewer");
    const seen = await getDocument(carol, doc.id);
    expect(seen?.role).toBe("viewer");
    expect(seen?.generalAccess).toBe("viewer");
    expect(seen?.shares).toEqual([]); // sharing details stay owner-only
    expect(seen?.viaLink).toBe(true);
    expect((await getDocument(alice, doc.id))?.viaLink).toBe(false);
    await expect(updateDocument(carol, doc.id, { content: "<p>x</p>" })).rejects.toMatchObject({ status: 403 });

    await setGeneralAccess(alice, doc.id, "editor");
    expect((await getDocument(carol, doc.id))?.role).toBe("editor");
    expect((await updateDocument(carol, doc.id, { content: "<p>by carol</p>" })).content).toBe("<p>by carol</p>");

    await setGeneralAccess(alice, doc.id, "restricted");
    expect(await getDocument(carol, doc.id)).toBeNull();
    await expect(updateDocument(carol, doc.id, { content: "<p>y</p>" })).rejects.toMatchObject({ status: 404 });
  });

  it("only the owner can change it; a link editor cannot", async () => {
    const doc = await createDocument(alice, { title: "G" });
    await setGeneralAccess(alice, doc.id, "editor");
    await expect(setGeneralAccess(carol, doc.id, "restricted")).rejects.toMatchObject({ status: 403 });
    await upsertShare(alice, doc.id, bob.email, "editor");
    await expect(setGeneralAccess(bob, doc.id, "restricted")).rejects.toMatchObject({ status: 403 });
    await expect(deleteDocument(carol, doc.id)).rejects.toMatchObject({ status: 403 });
    // Someone with no access at all gets the usual 404, not a hint that the document exists.
    const hidden = await createDocument(alice, { title: "H" });
    await expect(setGeneralAccess(carol, hidden.id, "viewer")).rejects.toMatchObject({ status: 404 });
  });

  it("rejects an unknown access value", async () => {
    const doc = await createDocument(alice, { title: "G" });
    await expect(setGeneralAccess(alice, doc.id, "admin" as never)).rejects.toMatchObject({ status: 400 });
  });

  it("an explicit share is kept when the link is restricted again, and the higher role wins", async () => {
    const doc = await createDocument(alice, { title: "G" });
    await upsertShare(alice, doc.id, carol.email, "viewer");
    await setGeneralAccess(alice, doc.id, "editor");
    expect((await getDocument(carol, doc.id))?.role).toBe("editor");
    expect((await getDocument(carol, doc.id))?.viaLink).toBe(true); // raised by the link
    await setGeneralAccess(alice, doc.id, "restricted");
    expect((await getDocument(carol, doc.id))?.role).toBe("viewer");
    expect((await getDocument(carol, doc.id))?.viaLink).toBe(false);
    await upsertShare(alice, doc.id, carol.email, "editor");
    await setGeneralAccess(alice, doc.id, "viewer");
    expect((await getDocument(carol, doc.id))?.viaLink).toBe(false); // the share already gives editor
    // Removing the share leaves the link in force: she keeps viewer access until it is restricted too.
    await removeShare(alice, doc.id, carol.id);
    expect((await getDocument(carol, doc.id))?.role).toBe("viewer");
    await setGeneralAccess(alice, doc.id, "restricted");
    expect(await getDocument(carol, doc.id)).toBeNull();
  });

  it("a document opened through the link shows up under 'Shared with me' (via link), not before", async () => {
    const doc = await createDocument(alice, { title: "G" });
    await setGeneralAccess(alice, doc.id, "viewer");
    // Not opened yet: the link alone does not list it.
    expect((await listDocuments(carol)).shared).toEqual([]);

    await getDocument(carol, doc.id);
    const list = await listDocuments(carol);
    expect(list.owned).toEqual([]);
    expect(list.shared).toHaveLength(1);
    expect(list.shared[0]).toMatchObject({ id: doc.id, role: "viewer", via: "link", owner: { id: alice.id } });
    // Other people and the owner are unaffected.
    expect((await listDocuments(bob)).shared).toEqual([]);
    expect((await listDocuments(alice)).shared).toEqual([]);

    // Opening it again keeps a single entry; the listed role follows the link.
    await getDocument(carol, doc.id);
    await setGeneralAccess(alice, doc.id, "editor");
    const again = (await listDocuments(carol)).shared;
    expect(again).toHaveLength(1);
    expect(again[0].role).toBe("editor");
  });

  it("restricting the link removes the document from the list and from reach, and re-enabling brings it back", async () => {
    const doc = await createDocument(alice, { title: "G" });
    await setGeneralAccess(alice, doc.id, "viewer");
    await getDocument(carol, doc.id);
    await setGeneralAccess(alice, doc.id, "restricted");
    expect((await listDocuments(carol)).shared).toEqual([]);
    expect(await getDocument(carol, doc.id)).toBeNull();
    // The visit is remembered: when the owner turns the link on again she sees it without reopening the URL.
    await setGeneralAccess(alice, doc.id, "viewer");
    expect((await listDocuments(carol)).shared.map((d) => d.id)).toEqual([doc.id]);
  });

  it("an explicit share is listed once, without the link marker, with the higher role", async () => {
    const doc = await createDocument(alice, { title: "G" });
    await upsertShare(alice, doc.id, carol.email, "viewer");
    await setGeneralAccess(alice, doc.id, "editor");
    await getDocument(carol, doc.id);
    const list = (await listDocuments(carol)).shared;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: doc.id, role: "editor" });
    expect(list[0].via).toBeUndefined();
    await setGeneralAccess(alice, doc.id, "restricted");
    expect((await listDocuments(carol)).shared[0]).toMatchObject({ id: doc.id, role: "viewer" });
  });

  it("the shared list is newest first across shares and link visits", async () => {
    const a = await createDocument(alice, { title: "A" });
    const b = await createDocument(alice, { title: "B" });
    await upsertShare(alice, a.id, carol.email, "viewer");
    await setGeneralAccess(alice, b.id, "viewer");
    await getDocument(carol, b.id);
    await new Promise((r) => setTimeout(r, 5));
    await updateDocument(alice, b.id, { title: "B2" });
    expect((await listDocuments(carol)).shared.map((d) => d.title)).toEqual(["B2", "A"]);
  });

  it("changing it twice keeps one row (upsert) and deleting the document cleans it up", async () => {
    const doc = await createDocument(alice, { title: "G" });
    await setGeneralAccess(alice, doc.id, "viewer");
    await setGeneralAccess(alice, doc.id, "editor");
    expect((await getDocument(alice, doc.id))?.generalAccess).toBe("editor");
    await getDocument(carol, doc.id);
    await deleteDocument(alice, doc.id);
    expect(await getDocument(alice, doc.id)).toBeNull();
    expect((await listDocuments(carol)).shared).toEqual([]);
  });

  it("comments, versions and presence follow the link access", async () => {
    const doc = await createDocument(alice, { title: "G", content: "<p>a</p>" });
    await expect(addComment(carol, doc.id, { body: "hi", quote: "" })).rejects.toMatchObject({ status: 404 });
    await expect(heartbeat(carol, doc.id)).rejects.toMatchObject({ status: 404 });

    await setGeneralAccess(alice, doc.id, "viewer");
    expect((await addComment(carol, doc.id, { body: "hi", quote: "" })).body).toBe("hi");
    // Version history is for owners and editors only, whatever the source of the role.
    await expect(listVersions(carol, doc.id)).rejects.toMatchObject({ status: 403 });
    await setGeneralAccess(alice, doc.id, "editor");
    expect((await listVersions(carol, doc.id)).length).toBeGreaterThan(0);
    await setGeneralAccess(alice, doc.id, "viewer");

    // Carol shows up for Alice and Alice for Carol while the link is on.
    await heartbeat(carol, doc.id);
    expect((await heartbeat(alice, doc.id)).active.map((u) => u.id).sort()).toEqual([alice.id, carol.id].sort());
    expect((await heartbeat(carol, doc.id)).active.map((u) => u.id).sort()).toEqual([alice.id, carol.id].sort());

    // Restricted again: Carol is locked out and disappears from the list at once.
    await setGeneralAccess(alice, doc.id, "restricted");
    await expect(heartbeat(carol, doc.id)).rejects.toMatchObject({ status: 404 });
    expect((await heartbeat(alice, doc.id)).active.map((u) => u.id)).toEqual([alice.id]);
  });
});
