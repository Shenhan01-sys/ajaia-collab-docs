// Debounced autosave for document content. Framework-free on purpose:
// one request at a time (an older save can never overwrite a newer one),
// retry with backoff on network/server errors, and a last-chance flush
// when the page is closed.
import { ApiRequestError, api, errorMessage } from "./api";

export type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "retrying"; message: string }
  | { kind: "failed"; message: string }; // retrying would not help

const DEBOUNCE_MS = 800;
const MAX_RETRY_MS = 15_000;
// Browsers reject keepalive request bodies above 64 KB.
const KEEPALIVE_LIMIT = 60_000;

export interface Saver {
  queue(content: string): void;
  /** Save now. Resolves once nothing is left to send, or a save fails. */
  flush(): Promise<void>;
  /** For `pagehide`: fire a request that outlives the page. */
  flushOnExit(): void;
  /** True when leaving now could lose work. */
  atRisk(): boolean;
  /** Give up on unsaved text, after the user chose to leave anyway. */
  discard(): void;
}

export function createSaver(
  documentId: string,
  onState: (state: SaveState) => void,
): Saver {
  let pending: string | null = null;
  let sending: string | null = null;
  let inFlight: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;

  const url = `/api/documents/${encodeURIComponent(documentId)}`;
  const tooBigForExit = (content: string) =>
    new Blob([JSON.stringify({ content })]).size > KEEPALIVE_LIMIT;

  function schedule(ms: number) {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), ms);
  }

  async function send(): Promise<void> {
    while (pending !== null) {
      clearTimeout(timer);
      sending = pending;
      pending = null;
      onState({ kind: "saving" });
      try {
        await api(url, { method: "PATCH", json: { content: sending } });
        failures = 0;
        sending = null;
      } catch (e) {
        pending ??= sending; // keep the unsaved text; newer text wins
        sending = null;
        failures += 1;
        const status = e instanceof ApiRequestError ? e.status : 0;
        if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
          onState({ kind: "failed", message: errorMessage(e) });
        } else {
          onState({ kind: "retrying", message: errorMessage(e) });
          schedule(Math.min(2000 * 2 ** (failures - 1), MAX_RETRY_MS));
        }
        return;
      }
    }
    onState({ kind: "saved" });
  }

  function flush(): Promise<void> {
    inFlight ??= send().finally(() => {
      inFlight = null;
    });
    return inFlight;
  }

  return {
    queue(content) {
      pending = content;
      onState({ kind: "saving" });
      schedule(DEBOUNCE_MS);
    },
    flush: () => (pending === null && !inFlight ? Promise.resolve() : flush()),
    flushOnExit() {
      const content = pending ?? sending;
      if (content === null || tooBigForExit(content)) return;
      void api(url, { method: "PATCH", json: { content }, keepalive: true }).catch(
        () => {},
      );
    },
    atRisk() {
      const content = pending ?? sending;
      return content !== null && (failures > 0 || tooBigForExit(content));
    },
    discard() {
      clearTimeout(timer);
      pending = null;
      failures = 0;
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
