// Debounced autosave for a document. Framework-free on purpose:
// one request at a time (our own saves can never overtake each other), each
// save names the version it was based on so someone else's edit is never
// silently overwritten, retry with backoff on network/server errors, and a
// last-chance flush when the page is closed.
import type { DocumentDetail, PageSettings } from "@/lib/types";
import { ApiRequestError, api, errorMessage } from "./api";
import { samePageSettings } from "./editor/pageSetup";

export type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "retrying"; message: string }
  | { kind: "conflict" } // someone else saved first; the user has to choose
  | { kind: "failed"; message: string }; // retrying would not help

export type Patch = { title?: string; content?: string; pageSettings?: Partial<PageSettings> };

const DEBOUNCE_MS = 800;
// With real-time co-editing the text is already shared; this only stores a copy.
const SNAPSHOT_DEBOUNCE_MS = 3000;
const MAX_RETRY_MS = 15_000;
// Browsers reject keepalive request bodies above 64 KB.
const KEEPALIVE_LIMIT = 60_000;

export type OverwritePatch = { title: string; content: string; pageSettings?: PageSettings };

export interface Saver {
  queue(patch: Patch): void;
  /** Save now. Resolves once nothing is left to send, or a save stops. */
  flush(): Promise<void>;
  /** After a conflict: replace the server text and title with ours. */
  overwrite(mine: OverwritePatch): Promise<void>;
  /** Title of the last server version we saw. */
  serverTitle(): string;
  /** updatedAt of the last server version we saw. */
  serverUpdatedAt(): string;
  /** True when nothing is unsaved, so a newer server copy can replace ours. */
  idle(): boolean;
  /** Take over a newer server version that the editor now shows. */
  adopt(doc: DocumentDetail): void;
  /** For `pagehide`: fire a request that outlives the page. */
  flushOnExit(): void;
  /** True when leaving now could lose work. */
  atRisk(): boolean;
  /** Give up on unsaved changes, after the user chose to drop them. */
  discard(): void;
}

export function createSaver(
  doc: Pick<DocumentDetail, "id" | "title" | "content" | "updatedAt" | "pageSettings">,
  onState: (state: SaveState) => void,
  /** Co-editing: store snapshots without naming a base version, so no conflicts. */
  { snapshot = false }: { snapshot?: boolean } = {},
): Saver {
  let pending: Patch | null = null;
  let sending: Patch | null = null;
  let inFlight: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let conflicted = false;
  // The last server version we know about. A null base means "overwrite".
  let base: string | null = snapshot ? null : doc.updatedAt;
  let known = { title: doc.title, content: doc.content, pageSettings: doc.pageSettings };
  let seenAt = doc.updatedAt;

  const url = `/api/documents/${encodeURIComponent(doc.id)}`;
  const body = (patch: Patch) => (base ? { ...patch, baseUpdatedAt: base } : patch);
  const fitsKeepalive = (patch: Patch) =>
    new Blob([JSON.stringify(body(patch))]).size <= KEEPALIVE_LIMIT;

  function schedule(ms: number) {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), ms);
  }

  function accept(saved: DocumentDetail) {
    base = snapshot ? null : saved.updatedAt;
    seenAt = saved.updatedAt;
    known = { title: saved.title, content: saved.content, pageSettings: saved.pageSettings };
  }

  async function patchServer(patch: Patch): Promise<void> {
    try {
      accept(
        await api<DocumentDetail>(url, {
          method: "PATCH",
          json: body(patch),
          keepalive: fitsKeepalive(patch),
        }),
      );
    } catch (e) {
      if (!(e instanceof ApiRequestError) || e.status !== 409) throw e;
      // A 409 is harmless when the server already holds exactly what we meant
      // to write, e.g. an earlier attempt succeeded but its reply was lost.
      const current = await api<DocumentDetail>(url);
      const wanted = {
        ...known,
        ...patch,
        pageSettings: patch.pageSettings ? { ...known.pageSettings, ...patch.pageSettings } : known.pageSettings,
      };
      if (
        current.title !== wanted.title ||
        current.content !== wanted.content ||
        (patch.pageSettings && !samePageSettings(current.pageSettings, wanted.pageSettings))
      ) {
        throw e;
      }
      accept(current);
    }
  }

  async function send(): Promise<void> {
    while (pending !== null && !conflicted) {
      clearTimeout(timer);
      sending = pending;
      pending = null;
      onState({ kind: "saving" });
      try {
        await patchServer(sending);
        failures = 0;
        sending = null;
      } catch (e) {
        pending = { ...sending, ...(pending as Patch | null) }; // newer changes win
        sending = null;
        failures += 1;
        const status = e instanceof ApiRequestError ? e.status : 0;
        if (status === 409) {
          conflicted = true;
          clearTimeout(timer);
          onState({ kind: "conflict" });
        } else if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
          onState({ kind: "failed", message: errorMessage(e) });
        } else {
          onState({ kind: "retrying", message: errorMessage(e) });
          schedule(Math.min(2000 * 2 ** (failures - 1), MAX_RETRY_MS));
        }
        return;
      }
    }
    if (!conflicted) onState({ kind: "saved" });
  }

  function flush(): Promise<void> {
    if (conflicted || (pending === null && !inFlight)) {
      return inFlight ?? Promise.resolve();
    }
    inFlight ??= send().finally(() => {
      inFlight = null;
    });
    return inFlight;
  }

  return {
    queue(patch) {
      const mergedSettings =
        pending?.pageSettings || patch.pageSettings
          ? { ...pending?.pageSettings, ...patch.pageSettings }
          : undefined;
      pending = {
        ...pending,
        ...patch,
        ...(mergedSettings ? { pageSettings: mergedSettings } : {}),
      };
      if (conflicted) return; // autosave is paused until the user chooses
      onState({ kind: "saving" });
      schedule(snapshot ? SNAPSHOT_DEBOUNCE_MS : DEBOUNCE_MS);
    },
    flush,
    overwrite(mine) {
      conflicted = false;
      failures = 0;
      base = null;
      pending = { ...pending, ...mine };
      return flush();
    },
    serverTitle: () => known.title,
    serverUpdatedAt: () => seenAt,
    idle: () => !inFlight && pending === null && !conflicted,
    adopt: accept,
    flushOnExit() {
      // A request already on its way uses keepalive and finishes by itself.
      if (conflicted || sending || !pending || !fitsKeepalive(pending)) return;
      void api(url, { method: "PATCH", json: body(pending), keepalive: true }).catch(
        () => {},
      );
    },
    atRisk() {
      if (sending && pending) return true;
      if (sending) return !fitsKeepalive(sending);
      return pending !== null && (conflicted || failures > 0 || !fitsKeepalive(pending));
    },
    discard() {
      clearTimeout(timer);
      pending = null;
      failures = 0;
      conflicted = false;
    },
  };
}

// Lets code outside the editor (the "Switch user" button) wait for unsaved
// work before the session cookie disappears.
const active = new Set<Saver>();

export function registerSaver(saver: Saver): () => void {
  active.add(saver);
  return () => active.delete(saver);
}

export async function flushAllSavers(): Promise<boolean> {
  await Promise.all([...active].map((s) => s.flush()));
  return [...active].every((s) => !s.atRisk());
}

export function discardAllSavers(): void {
  active.forEach((s) => s.discard());
}
