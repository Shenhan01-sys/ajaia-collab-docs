import { beforeEach, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import * as Y from "yjs";
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate } from "y-protocols/awareness";
import { __setDbForTests, getDb, SEED_USERS } from "@/lib/db";
import { createDocument, deleteDocument, upsertShare } from "@/lib/documents";
import { COMPACT_AFTER, collabBodySchema, resetCollab, syncCollab, type CollabResponse } from "@/lib/collab";
import { HttpCollabProvider } from "@/lib/collab/http-provider";
import { restoreVersion, listVersions } from "@/lib/versions";
import { updateDocument } from "@/lib/documents";

const [alice, bob, carol] = SEED_USERS;

const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
const unb64 = (s: string) => new Uint8Array(Buffer.from(s, "base64"));
const parse = (b: object) => collabBodySchema.parse(b);

/** Applies a response to a replica. */
function absorb(doc: Y.Doc, res: CollabResponse) {
  for (const u of res.updates) Y.applyUpdate(doc, unb64(u));
}

/** Pushes the doc's changes made since `before` and pulls everything new. */
async function sync(user: typeof alice, id: string, doc: Y.Doc, since: number, pushed?: Uint8Array) {
  const res = await syncCollab(user, id, parse({ since, updates: pushed ? [b64(pushed)] : undefined }));
  absorb(doc, res);
  return res;
}

function textUpdate(fn: (t: Y.Text) => void, doc: Y.Doc): Uint8Array {
  const before = Y.encodeStateVector(doc);
  doc.transact(() => fn(doc.getText("t")));
  return Y.encodeStateAsUpdate(doc, before);
}

beforeEach(() => __setDbForTests(createClient({ url: "file::memory:" })));

describe("syncCollab", () => {
  it("two replicas editing the same text at once converge on the same result", async () => {
    const d = await createDocument(alice, { title: "C" });
    await upsertShare(alice, d.id, bob.email, "editor");
    const a = new Y.Doc();
    const b = new Y.Doc();

    // Alice creates the shared state; Bob loads it.
    const init = textUpdate((t) => t.insert(0, "hello world"), a);
    expect((await syncCollab(alice, d.id, parse({ updates: [b64(init)], init: true }))).initialised).toBe(true);
    let sa = (await sync(alice, d.id, a, 0)).latestSeq;
    let sb = (await sync(bob, d.id, b, 0)).latestSeq;
    expect(b.getText("t").toString()).toBe("hello world");

    // Both type at the same position, then sync in a different order.
    const ua = textUpdate((t) => t.insert(5, " AAA"), a);
    const ub = textUpdate((t) => t.insert(5, " BBB"), b);
    sb = (await sync(bob, d.id, b, sb, ub)).latestSeq;
    sa = (await sync(alice, d.id, a, sa, ua)).latestSeq;
    sb = (await sync(bob, d.id, b, sb)).latestSeq;

    expect(a.getText("t").toString()).toBe(b.getText("t").toString());
    const text = a.getText("t").toString();
    expect(text).toContain("AAA");
    expect(text).toContain("BBB");
    expect(text.replace(" AAA", "").replace(" BBB", "")).toBe("hello world");
    expect(sa).toBe(sb);
  });

  it("a later 'init' is ignored, so the HTML is never turned into a second copy of the text", async () => {
    const d = await createDocument(alice, { title: "C" });
    await upsertShare(alice, d.id, bob.email, "editor");
    const a = new Y.Doc();
    const b = new Y.Doc();
    const ua = textUpdate((t) => t.insert(0, "same text"), a);
    const ub = textUpdate((t) => t.insert(0, "same text"), b);
    const first = await syncCollab(alice, d.id, parse({ updates: [b64(ua)], init: true }));
    const second = await syncCollab(bob, d.id, parse({ updates: [b64(ub)], init: true }));
    expect([first.initialised, second.initialised]).toEqual([true, false]);
    const fresh = new Y.Doc();
    absorb(fresh, await syncCollab(bob, d.id, parse({ since: 0 })));
    expect(fresh.getText("t").toString()).toBe("same text");
  });

  it("enforces access: viewer cannot push but can poll, strangers get 404", async () => {
    const d = await createDocument(alice, { title: "C" });
    await upsertShare(alice, d.id, carol.email, "viewer");
    const a = new Y.Doc();
    const u = textUpdate((t) => t.insert(0, "x"), a);
    await syncCollab(alice, d.id, parse({ updates: [b64(u)], init: true }));

    await expect(syncCollab(carol, d.id, parse({ updates: [b64(u)] }))).rejects.toMatchObject({ status: 403 });
    const polled = await syncCollab(carol, d.id, parse({ since: 0 }));
    expect(polled.updates).toHaveLength(1);
    await expect(syncCollab(bob, d.id, parse({ since: 0 }))).rejects.toMatchObject({ status: 404 });
    await expect(syncCollab(bob, d.id, parse({ updates: [b64(u)] }))).rejects.toMatchObject({ status: 404 });
  });

  it("a link editor can push, and loses the ability when the link goes back to restricted", async () => {
    const { setGeneralAccess } = await import("@/lib/documents");
    const d = await createDocument(alice, { title: "C" });
    await setGeneralAccess(alice, d.id, "editor");
    const c = new Y.Doc();
    const u = textUpdate((t) => t.insert(0, "from carol"), c);
    await syncCollab(carol, d.id, parse({ updates: [b64(u)], init: true }));
    await setGeneralAccess(alice, d.id, "restricted");
    await expect(syncCollab(carol, d.id, parse({ since: 0 }))).rejects.toMatchObject({ status: 404 });
  });

  it("rejects an update that is not valid Yjs data", async () => {
    const d = await createDocument(alice, { title: "C" });
    await expect(syncCollab(alice, d.id, parse({ updates: [Buffer.from("not an update").toString("base64")] }))).rejects.toMatchObject({
      status: 400,
    });
    const db = await getDb();
    const rows = await db.execute({ sql: "SELECT COUNT(*) AS n FROM yjs_updates WHERE document_id = ?", args: [d.id] });
    expect(Number(rows.rows[0].n)).toBe(0);
  });

  it("merges old updates into one row after many pushes, and a fresh replica still gets all the text", async () => {
    const d = await createDocument(alice, { title: "C" });
    const a = new Y.Doc();
    let since = 0;
    for (let i = 0; i < COMPACT_AFTER + 20; i++) {
      since = (await sync(alice, d.id, a, since, textUpdate((t) => t.insert(t.length, `${i},`), a))).latestSeq;
    }
    const db = await getDb();
    const rows = await db.execute({ sql: "SELECT COUNT(*) AS n FROM yjs_updates WHERE document_id = ?", args: [d.id] });
    expect(Number(rows.rows[0].n)).toBeLessThan(COMPACT_AFTER);

    const fresh = new Y.Doc();
    const res = await sync(alice, d.id, fresh, 0);
    expect(fresh.getText("t").toString()).toBe(a.getText("t").toString());
    expect(res.latestSeq).toBe(since);
    // A replica that was behind the merge point also catches up.
    const lagging = new Y.Doc();
    await sync(alice, d.id, lagging, 5);
    expect(lagging.getText("t").length).toBeGreaterThan(0);
  });

  it("tells a client that is ahead of the server to start over (after a reset or a restore)", async () => {
    const d = await createDocument(alice, { title: "C", content: "<p>one</p>" });
    const a = new Y.Doc();
    const u = textUpdate((t) => t.insert(0, "one"), a);
    await syncCollab(alice, d.id, parse({ updates: [b64(u)], init: true }));
    const seq = (await syncCollab(alice, d.id, parse({ since: 0 }))).latestSeq;
    expect(seq).toBe(1);

    await updateDocument(alice, d.id, { content: "<p>two</p>" }, { forceNewVersion: true });
    const versions = await listVersions(alice, d.id);
    await restoreVersion(alice, d.id, versions[versions.length - 1].id);
    const res = await syncCollab(alice, d.id, parse({ since: seq }));
    expect(res.reset).toBe(true);
    expect(res.updates).toEqual([]);
    // A client starting from zero is not told to reset and finds no state: it may initialise it again.
    const again = await syncCollab(alice, d.id, parse({ since: 0 }));
    expect(again.reset).toBe(false);
    expect(again.updates).toEqual([]);
    const fresh = new Y.Doc();
    const restored = textUpdate((t) => t.insert(0, "restored"), fresh);
    expect((await syncCollab(alice, d.id, parse({ since: 0, updates: [b64(restored)], init: true }))).initialised).toBe(true);
    const check = new Y.Doc();
    absorb(check, await syncCollab(alice, d.id, parse({ since: 0 })));
    expect(check.getText("t").toString()).toBe("restored");
    await resetCollab(d.id); // can be repeated
    await resetCollab(d.id);
  });

  it("a stale client cannot push its old text back in after a reset", async () => {
    const d = await createDocument(alice, { title: "C" });
    await upsertShare(alice, d.id, bob.email, "editor");
    const stale = new Y.Doc();
    const first = textUpdate((t) => t.insert(0, "old text"), stale);
    await syncCollab(alice, d.id, parse({ updates: [b64(first)], init: true }));
    const since = (await syncCollab(bob, d.id, parse({ since: 0 }))).latestSeq;

    await resetCollab(d.id);
    const late = textUpdate((t) => t.insert(0, "late edit "), stale);
    const res = await syncCollab(bob, d.id, parse({ since, updates: [b64(late)] }));
    expect(res.reset).toBe(true);
    const nothing = await syncCollab(alice, d.id, parse({ since: 0 }));
    expect(nothing.updates).toEqual([]);
  });

  it("shares cursors between clients, hides your own, honours leave and cannot be hijacked", async () => {
    const d = await createDocument(alice, { title: "C" });
    await upsertShare(alice, d.id, bob.email, "viewer");

    const stateOf = (clientId: number, name: string) => {
      const doc = new Y.Doc();
      doc.clientID = clientId;
      const aw = new Awareness(doc);
      aw.setLocalState({ user: { name, color: "#f00" } });
      return b64(encodeAwarenessUpdate(aw, [clientId]));
    };

    await syncCollab(alice, d.id, parse({ awareness: { clientId: "111", update: stateOf(111, "Alice") } }));
    const seenByBob = await syncCollab(bob, d.id, parse({ awareness: { clientId: "222", update: stateOf(222, "Bob") } }));
    expect(seenByBob.awareness.map((a) => a.clientId)).toEqual(["111"]);

    // The receiving side can decode it.
    const recv = new Awareness(new Y.Doc());
    applyAwarenessUpdate(recv, unb64(seenByBob.awareness[0].update), "remote");
    expect(recv.getStates().get(111)).toMatchObject({ user: { name: "Alice" } });

    // Bob cannot overwrite Alice's client id.
    await syncCollab(bob, d.id, parse({ awareness: { clientId: "111", update: stateOf(111, "Mallory") } }));
    const again = await syncCollab(bob, d.id, parse({ awareness: { clientId: "222", update: stateOf(222, "Bob") } }));
    const check = new Awareness(new Y.Doc());
    applyAwarenessUpdate(check, unb64(again.awareness[0].update), "remote");
    expect(check.getStates().get(111)).toMatchObject({ user: { name: "Alice" } });

    await syncCollab(alice, d.id, parse({ leave: { clientId: "111" } }));
    const after = await syncCollab(bob, d.id, parse({ since: 0, awareness: { clientId: "222", update: stateOf(222, "Bob") } }));
    expect(after.awareness).toEqual([]);
  });

  it("deleting the document removes its shared state", async () => {
    const d = await createDocument(alice, { title: "C" });
    const a = new Y.Doc();
    await syncCollab(alice, d.id, parse({ updates: [b64(textUpdate((t) => t.insert(0, "x"), a))], init: true }));
    await deleteDocument(alice, d.id);
    const db = await getDb();
    const rows = await db.execute({ sql: "SELECT COUNT(*) AS n FROM yjs_updates WHERE document_id = ?", args: [d.id] });
    expect(Number(rows.rows[0].n)).toBe(0);
  });
});

// ---------- the client provider against the real server logic ----------

function fetchAs(user: typeof alice, documentId: string): typeof fetch {
  return (async (_url: unknown, init?: { body?: string }) => {
    try {
      const body = collabBodySchema.parse(JSON.parse(String(init?.body ?? "{}")));
      return new Response(JSON.stringify(await syncCollab(user, documentId, body)), { status: 200 });
    } catch (e) {
      const status = (e as { status?: number }).status ?? 500;
      return new Response(JSON.stringify({ error: String(e) }), { status });
    }
  }) as typeof fetch;
}

async function until(cond: () => boolean, ms = 3000) {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error("timed out waiting for sync");
    await new Promise((r) => setTimeout(r, 10));
  }
}

const FAST = { flush: 10, poll: 20, hidden: 20, awarenessEvery: 50 };

function provider(user: typeof alice, documentId: string, canEdit: boolean, initial = "hello") {
  return new HttpCollabProvider({
    documentId,
    canEdit,
    fetchImpl: fetchAs(user, documentId),
    timing: FAST,
    buildInitialUpdate: async () => {
      const d = new Y.Doc();
      d.getText("t").insert(0, initial);
      return Y.encodeStateAsUpdate(d);
    },
  });
}

describe("HttpCollabProvider", () => {
  it("two providers: the first creates the state once, edits flow both ways and converge", async () => {
    const d = await createDocument(alice, { title: "C" });
    await upsertShare(alice, d.id, bob.email, "editor");
    const pa = provider(alice, d.id, true);
    const pb = provider(bob, d.id, true, "SHOULD NOT BE USED");
    expect(await pa.start()).toBe(true);
    expect(await pb.start()).toBe(true);
    expect(pa.doc.getText("t").toString()).toBe("hello");
    expect(pb.doc.getText("t").toString()).toBe("hello");

    // Typing at the same time in the same place.
    pa.doc.getText("t").insert(5, " from alice");
    pb.doc.getText("t").insert(5, " from bob");
    await until(() => pa.doc.getText("t").toString() === pb.doc.getText("t").toString() && pa.doc.getText("t").length === 5 + 11 + 9);
    expect(pa.doc.getText("t").toString()).toContain("from alice");
    expect(pa.doc.getText("t").toString()).toContain("from bob");

    // And one after the other.
    pb.doc.getText("t").insert(0, ">> ");
    await until(() => pa.doc.getText("t").toString().startsWith(">> "));
    pa.destroy();
    pb.destroy();
  });

  it("shows the other person's cursor state and drops it when they leave", async () => {
    const d = await createDocument(alice, { title: "C" });
    await upsertShare(alice, d.id, bob.email, "editor");
    const pa = provider(alice, d.id, true);
    const pb = provider(bob, d.id, true);
    await pa.start();
    await pb.start();
    pa.awareness.setLocalStateField("user", { name: "Alice", color: "#f00" });
    await until(() => [...pb.awareness.getStates().values()].some((s) => (s as { user?: { name: string } }).user?.name === "Alice"));
    pa.destroy(); // sends "leave"
    await until(() => ![...pb.awareness.getStates().keys()].some((id) => id !== pb.doc.clientID));
    pb.destroy();
  });

  it("a viewer follows live edits but cannot push; with no shared state yet it reports false", async () => {
    const d = await createDocument(alice, { title: "C" });
    await upsertShare(alice, d.id, carol.email, "viewer");
    const viewerFirst = provider(carol, d.id, false);
    expect(await viewerFirst.start()).toBe(false);

    const pa = provider(alice, d.id, true);
    await pa.start();
    const pc = provider(carol, d.id, false);
    expect(await pc.start()).toBe(true);
    pa.doc.getText("t").insert(5, "!");
    await until(() => pc.doc.getText("t").toString() === "hello!");

    // A forced local change in the viewer's replica is not sent.
    pc.doc.getText("t").insert(0, "HACK");
    await new Promise((r) => setTimeout(r, 150));
    expect(pa.doc.getText("t").toString()).toBe("hello!");
    pa.destroy();
    pc.destroy();
  });

  it("reports a reset when the server state is dropped", async () => {
    const d = await createDocument(alice, { title: "C" });
    let reset = 0;
    const pa = new HttpCollabProvider({
      documentId: d.id,
      canEdit: true,
      fetchImpl: fetchAs(alice, d.id),
      timing: FAST,
      onReset: () => reset++,
      buildInitialUpdate: async () => {
        const x = new Y.Doc();
        x.getText("t").insert(0, "hi");
        return Y.encodeStateAsUpdate(x);
      },
    });
    await pa.start();
    await resetCollab(d.id);
    pa.doc.getText("t").insert(0, "x"); // forces a request
    await until(() => reset > 0);
    pa.destroy();
  });

  it("re-seeds from restored content after resetCollab leaves a marker row (B-24)", async () => {
    const d = await createDocument(alice, { title: "C", content: "<p>v1</p>" });
    await upsertShare(alice, d.id, bob.email, "editor");
    await upsertShare(alice, d.id, carol.email, "viewer");

    let aliceReset = 0;
    let bobReset = 0;
    const pa = new HttpCollabProvider({
      documentId: d.id,
      canEdit: true,
      fetchImpl: fetchAs(alice, d.id),
      timing: FAST,
      onReset: () => aliceReset++,
      buildInitialUpdate: async () => {
        const x = new Y.Doc();
        x.getText("t").insert(0, "v1");
        return Y.encodeStateAsUpdate(x);
      },
    });
    const pb = new HttpCollabProvider({
      documentId: d.id,
      canEdit: true,
      fetchImpl: fetchAs(bob, d.id),
      timing: FAST,
      onReset: () => bobReset++,
      buildInitialUpdate: async () => {
        const x = new Y.Doc();
        x.getText("t").insert(0, "SHOULD NOT RUN");
        return Y.encodeStateAsUpdate(x);
      },
    });
    expect(await pa.start()).toBe(true);
    expect(await pb.start()).toBe(true);
    expect(pb.doc.getText("t").toString()).toBe("v1");

    // Advance document and restore back to v1 via real restoreVersion()
    await updateDocument(alice, d.id, { content: "<p>v2</p>" }, { forceNewVersion: true });
    const versions = await listVersions(alice, d.id);
    await restoreVersion(alice, d.id, versions[versions.length - 1].id);

    await until(() => aliceReset > 0 && bobReset > 0);
    pa.destroy();
    pb.destroy();

    // Viewer connecting before any editor re-seeds falls back to HTML (returns false).
    const pvBefore = provider(carol, d.id, false, "UNUSED");
    expect(await pvBefore.start()).toBe(false);
    pvBefore.destroy();

    // Re-connecting editors after restore must re-seed from the restored HTML even though latestSeq > 0.
    const pa2 = provider(alice, d.id, true, "v1 restored");
    const pb2 = provider(bob, d.id, true, "SHOULD NOT OVERWRITE");
    expect(await pa2.start()).toBe(true);
    expect(await pb2.start()).toBe(true);
    expect(pa2.doc.getText("t").toString()).toBe("v1 restored");
    expect(pb2.doc.getText("t").toString()).toBe("v1 restored");

    // Subsequent edits converge across both editors and reach the viewer.
    const pvAfter = provider(carol, d.id, false, "UNUSED");
    expect(await pvAfter.start()).toBe(true);
    pb2.doc.getText("t").insert(11, " + edit");
    await until(() => pa2.doc.getText("t").toString() === "v1 restored + edit");
    await until(() => pvAfter.doc.getText("t").toString() === "v1 restored + edit");

    pa2.destroy();
    pb2.destroy();
    pvAfter.destroy();
  });
});
