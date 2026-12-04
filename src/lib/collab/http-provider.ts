// Client side of real-time co-editing: keeps a Yjs document in step with the
// server over plain HTTP polling (see src/lib/collab.ts). Local changes are sent
// within a fraction of a second, remote ones are fetched every ~700 ms while the
// tab is visible. The same request carries the cursor ("awareness") so other
// people's names and carets show up.
import * as Y from "yjs";
import {
  Awareness,
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from "y-protocols/awareness";
import type { CollabResponse } from "../collab";

export type CollabStatus = "connecting" | "live" | "offline";

export interface ProviderOptions {
  documentId: string;
  canEdit: boolean;
  /** Yjs state for a document that has none yet, built from its HTML. Only called for editors. */
  buildInitialUpdate: () => Promise<Uint8Array>;
  onStatus?: (status: CollabStatus) => void;
  /** The server state was reset (for example by a version restore): the owner of the provider must start over. */
  onReset?: () => void;
  fetchImpl?: typeof fetch;
  /** Milliseconds; tests use small values. */
  timing?: { flush?: number; poll?: number; hidden?: number; awarenessEvery?: number };
}

const b64 = (u: Uint8Array): string => {
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string): Uint8Array => {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

class RequestError extends Error {
  constructor(readonly status: number) {
    super(`collab request failed (${status})`);
  }
}

export class HttpCollabProvider {
  readonly doc = new Y.Doc();
  readonly awareness = new Awareness(this.doc);
  status: CollabStatus = "connecting";

  private since = 0;
  private pending: Uint8Array[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private timerAt = Infinity;
  private inflight = false;
  private destroyed = false;
  private stopped = false;
  private awarenessDirty = true;
  private lastAwarenessSent = 0;
  private readonly fetchImpl: typeof fetch;
  private readonly timing: Required<NonNullable<ProviderOptions["timing"]>>;

  constructor(private readonly opts: ProviderOptions) {
    this.fetchImpl = opts.fetchImpl ?? ((...a) => fetch(...a));
    this.timing = { flush: 250, poll: 700, hidden: 3000, awarenessEvery: 3000, ...opts.timing };
    this.doc.on("update", this.onLocalUpdate);
    this.awareness.on("update", this.onAwarenessChange);
    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", this.onPageHide);
      document.addEventListener("visibilitychange", this.onVisibility);
    }
  }

  /**
   * First sync. Resolves true when the document has shared state, false when it
   * has none and the caller may not create it (a viewer): then the editor should
   * just show the HTML without co-editing.
   */
  async start(): Promise<boolean> {
    let res = await this.exchange({ since: 0 });
    // Empty updates from seq 0 means either a brand-new document or only a
    // reset marker left by a version restore: re-seed from the current HTML.
    if (res.updates.length === 0) {
      if (!this.opts.canEdit) {
        this.destroy();
        return false;
      }
      // Build the state once from the HTML; the server accepts only the first one.
      const update = await this.opts.buildInitialUpdate();
      res = await this.exchange({ since: 0, updates: [b64(update)], init: true });
      if (res.updates.length === 0) {
        await this.exchange({ since: 0 });
      }
    }
    this.setStatus("live");
    this.schedule(this.nextDelay());
    return true;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.timer) clearTimeout(this.timer);
    if (typeof window !== "undefined") {
      window.removeEventListener("pagehide", this.onPageHide);
      document.removeEventListener("visibilitychange", this.onVisibility);
    }
    this.sendLeave();
    this.awareness.destroy();
    this.doc.destroy();
  }

  // ---------- internals ----------

  private setStatus(status: CollabStatus) {
    if (this.status === status) return;
    this.status = status;
    this.opts.onStatus?.(status);
  }

  private onLocalUpdate = (update: Uint8Array, origin: unknown) => {
    if (origin === this || !this.opts.canEdit) return;
    this.pending.push(update);
    this.schedule(this.timing.flush);
  };

  private onAwarenessChange = (_change: unknown, origin: unknown) => {
    if (origin === this) return; // came from the server
    this.awarenessDirty = true;
    this.schedule(this.timing.flush);
  };

  private onPageHide = () => this.destroy();

  private onVisibility = () => {
    if (typeof document !== "undefined" && !document.hidden) this.schedule(0);
  };

  private nextDelay(): number {
    return typeof document !== "undefined" && document.hidden ? this.timing.hidden : this.timing.poll;
  }

  private schedule(ms: number) {
    if (this.destroyed || this.stopped) return;
    const at = Date.now() + ms;
    if (this.timer && this.timerAt <= at) return;
    if (this.timer) clearTimeout(this.timer);
    this.timerAt = at;
    this.timer = setTimeout(() => void this.tick(), ms);
  }

  private async tick() {
    this.timer = null;
    this.timerAt = Infinity;
    if (this.destroyed || this.stopped) return;
    if (this.inflight) return this.schedule(this.timing.flush);
    this.inflight = true;
    const updates = this.pending.splice(0);
    try {
      await this.exchange({
        since: this.since,
        updates: updates.length > 0 ? [b64(Y.mergeUpdates(updates))] : undefined,
      });
      this.setStatus("live");
      this.inflight = false;
      this.schedule(this.nextDelay());
    } catch (e) {
      this.inflight = false;
      this.pending.unshift(...updates);
      if (e instanceof RequestError && (e.status === 403 || e.status === 404)) {
        // Access was lost or reduced: stop sending, keep what is on screen.
        this.stopped = true;
        this.setStatus("offline");
        return;
      }
      this.setStatus("offline");
      this.schedule(2000);
    }
  }

  /** One request/response round trip, applying whatever comes back. */
  private async exchange(body: { since: number; updates?: string[]; init?: boolean }): Promise<CollabResponse> {
    const payload: Record<string, unknown> = { ...body };
    const local = this.awareness.getLocalState();
    const now = Date.now();
    if (local && (this.awarenessDirty || now - this.lastAwarenessSent >= this.timing.awarenessEvery)) {
      payload.awareness = {
        clientId: String(this.doc.clientID),
        update: b64(encodeAwarenessUpdate(this.awareness, [this.doc.clientID])),
      };
      this.awarenessDirty = false;
      this.lastAwarenessSent = now;
    }
    const res = await this.fetchImpl(`/api/documents/${encodeURIComponent(this.opts.documentId)}/collab`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new RequestError(res.status);
    const data = (await res.json()) as CollabResponse;
    this.apply(data);
    return data;
  }

  private apply(data: CollabResponse) {
    if (data.reset) {
      this.stopped = true;
      this.opts.onReset?.();
      return;
    }
    for (const u of data.updates) Y.applyUpdate(this.doc, unb64(u), this);
    this.since = data.latestSeq;

    const seen = new Set<number>();
    for (const a of data.awareness) {
      seen.add(Number(a.clientId));
      applyAwarenessUpdate(this.awareness, unb64(a.update), this);
    }
    const gone = [...this.awareness.getStates().keys()].filter((id) => id !== this.doc.clientID && !seen.has(id));
    if (gone.length > 0) removeAwarenessStates(this.awareness, gone, this);
  }

  private sendLeave() {
    if (typeof fetch === "undefined") return;
    try {
      void this.fetchImpl(`/api/documents/${encodeURIComponent(this.opts.documentId)}/collab`, {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ since: this.since, leave: { clientId: String(this.doc.clientID) } }),
      }).catch(() => undefined);
    } catch {
      // closing anyway
    }
  }
}
