import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClient, type Client } from "@libsql/client";
import { __setDbForTests, SEED_USERS } from "@/lib/db";
import { createDocument, getDocument, updateDocument, upsertShare } from "@/lib/documents";
import { getVersion, listVersions, restoreVersion } from "@/lib/versions";

describe("version history", () => {
  let client: Client;

  beforeEach(() => {
    client = createClient({ url: "file::memory:" });
    __setDbForTests(client);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("coalesces rapid edits by the same user within 2 minutes", async () => {
    const [alice] = SEED_USERS;
    const doc = await createDocument(alice, { title: "Draft", content: "<p>v1</p>" });

    const initial = await listVersions(alice, doc.id);
    expect(initial).toHaveLength(1);
    expect(initial[0].title).toBe("Draft");
    expect(initial[0].author.id).toBe(alice.id);

    await updateDocument(alice, doc.id, { content: "<p>v1 edited</p>" });
    await updateDocument(alice, doc.id, { title: "Draft 2", content: "<p>v1 edited twice</p>" });

    const after = await listVersions(alice, doc.id);
    expect(after).toHaveLength(1);
    expect(after[0].id).toBe(initial[0].id);
    expect(after[0].createdAt).toBe(initial[0].createdAt);
    expect(after[0].title).toBe("Draft 2");

    const detail = await getVersion(alice, doc.id, after[0].id);
    expect(detail.content).toBe("<p>v1 edited twice</p>");
  });

  it("creates a new version after 2 minutes or when another user edits", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-05T01:00:00.000Z"));

    const [alice, bob] = SEED_USERS;
    const doc = await createDocument(alice, { title: "Spec", content: "<p>Alice 1</p>" });
    await upsertShare(alice, doc.id, bob.email, "editor");

    // Different user within 2 minutes -> new version
    vi.setSystemTime(new Date("2026-12-05T01:00:30.000Z"));
    await updateDocument(bob, doc.id, { content: "<p>Bob edit</p>" });

    let versions = await listVersions(alice, doc.id);
    expect(versions).toHaveLength(2);
    expect(versions[0].author.id).toBe(bob.id);
    expect(versions[1].author.id).toBe(alice.id);

    // Same user (Bob) >= 2 minutes later -> new version
    vi.setSystemTime(new Date("2026-12-05T01:02:30.000Z"));
    await updateDocument(bob, doc.id, { content: "<p>Bob edit 2</p>" });

    versions = await listVersions(alice, doc.id);
    expect(versions).toHaveLength(3);
    expect((await getVersion(alice, doc.id, versions[0].id)).content).toBe("<p>Bob edit 2</p>");
  });

  it("rejects viewer access with 403 and non-members with 404", async () => {
    const [alice, bob, carol] = SEED_USERS;
    const doc = await createDocument(alice, { title: "Private", content: "<p>secret</p>" });
    const [v1] = await listVersions(alice, doc.id);

    await expect(listVersions(carol, doc.id)).rejects.toMatchObject({ status: 404 });
    await expect(getVersion(carol, doc.id, v1.id)).rejects.toMatchObject({ status: 404 });
    await expect(restoreVersion(carol, doc.id, v1.id)).rejects.toMatchObject({ status: 404 });

    await upsertShare(alice, doc.id, bob.email, "viewer");
    await expect(listVersions(bob, doc.id)).rejects.toMatchObject({ status: 403 });
    await expect(getVersion(bob, doc.id, v1.id)).rejects.toMatchObject({ status: 403 });
    await expect(restoreVersion(bob, doc.id, v1.id)).rejects.toMatchObject({ status: 403 });
  });

  it("restores an older version and preserves the pre-restore state", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-05T01:00:00.000Z"));

    const [alice] = SEED_USERS;
    const doc = await createDocument(alice, { title: "Original", content: "<p>First</p>" });
    const [v1] = await listVersions(alice, doc.id);

    vi.setSystemTime(new Date("2026-12-05T01:03:00.000Z"));
    await updateDocument(alice, doc.id, { title: "Updated", content: "<p>Second</p>" });

    vi.setSystemTime(new Date("2026-12-05T01:03:30.000Z"));
    const restored = await restoreVersion(alice, doc.id, v1.id);
    expect(restored.title).toBe("Original");
    expect(restored.content).toBe("<p>First</p>");

    const reloaded = await getDocument(alice, doc.id);
    expect(reloaded?.title).toBe("Original");
    expect(reloaded?.content).toBe("<p>First</p>");

    // Both the restored state and the pre-restore state ("Updated" / "<p>Second</p>") are in history.
    const versions = await listVersions(alice, doc.id);
    expect(versions.length).toBeGreaterThanOrEqual(3);
    const contents = await Promise.all(
      versions.map((v) => getVersion(alice, doc.id, v.id).then((d) => ({ title: d.title, content: d.content }))),
    );
    expect(contents[0]).toEqual({ title: "Original", content: "<p>First</p>" });
    expect(contents.some((c) => c.title === "Updated" && c.content === "<p>Second</p>")).toBe(true);
  });
});
