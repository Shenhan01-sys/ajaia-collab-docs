"use client";

// Hook that connects an editor to the shared Yjs document of a document page.
// Create the editor only when `ready` is true. When `active` is false (flag off,
// no shared state for a viewer, or the first sync failed) the editor works as
// before: plain `content`, no collaboration extensions.
import { Editor, type Extension } from "@tiptap/core";
import Collaboration, { isChangeOrigin } from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import { prosemirrorJSONToYDoc } from "@tiptap/y-tiptap";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Y from "yjs";
import { editorExtensions } from "@/components/editor/extensions";
import { HttpCollabProvider, type CollabStatus } from "./http-provider";

export interface UseCollabOptions {
  documentId: string;
  canEdit: boolean;
  user: { id: string; name: string };
  enabled: boolean;
  /** Called when the server reset collab state (for example after a version restore). */
  onReset?: () => void;
}

export interface CollabHandle {
  /** False until the first sync is done; do not create the editor before. */
  ready: boolean;
  /** True when the editor should run in collaboration mode (add `extensions`, give no `content`). */
  active: boolean;
  /** Collaboration and caret extensions; empty when not active. */
  extensions: Extension[];
  status: CollabStatus | "off";
  /** True for a transaction that came from another person. */
  isRemote: typeof isChangeOrigin;
}

const COLORS = ["#ef4444", "#f97316", "#d97706", "#16a34a", "#0d9488", "#2563eb", "#7c3aed", "#db2777"];

export function colorFor(userId: string): string {
  let h = 0;
  for (const ch of userId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

/** Yjs state for a document that has none yet: the current HTML run through the editor schema. */
async function buildInitialUpdate(documentId: string): Promise<Uint8Array> {
  const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}`);
  if (!res.ok) throw new Error("Could not load the document");
  const { content } = (await res.json()) as { content: string };
  const headless = new Editor({ extensions: editorExtensions({ canEdit: true }), content });
  try {
    const ydoc = prosemirrorJSONToYDoc(headless.schema, headless.getJSON(), "default");
    return Y.encodeStateAsUpdate(ydoc);
  } finally {
    headless.destroy();
  }
}

interface State {
  /** Which document/role/restart this state belongs to; a stale one counts as "not ready". */
  key: string;
  ready: boolean;
  provider: HttpCollabProvider | null;
  status: CollabStatus | "off";
}

export function useCollab({ documentId, canEdit, user, enabled, onReset }: UseCollabOptions): CollabHandle {
  const [restart, setRestart] = useState(0);
  const onResetRef = useRef(onReset);
  useEffect(() => {
    onResetRef.current = onReset;
  }, [onReset]);
  const key = `${documentId}|${canEdit}|${restart}`;
  const [loaded, setState] = useState<State | null>(null);
  const state: State =
    !enabled
      ? { key, ready: true, provider: null, status: "off" }
      : loaded && loaded.key === key
        ? loaded
        : { key, ready: false, provider: null, status: "connecting" };

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const provider = new HttpCollabProvider({
      documentId,
      canEdit,
      buildInitialUpdate: () => buildInitialUpdate(documentId),
      onStatus: (status) => {
        if (!cancelled) setState((s) => (s && s.provider === provider ? { ...s, status } : s));
      },
      onReset: () => {
        if (cancelled) return;
        if (onResetRef.current) onResetRef.current();
        else setRestart((n) => n + 1);
      },
    });
    provider
      .start()
      .then((hasState) => {
        if (cancelled) return;
        setState(
          hasState
            ? { key, ready: true, provider, status: "live" }
            : { key, ready: true, provider: null, status: "off" },
        );
      })
      .catch(() => {
        provider.destroy();
        if (!cancelled) setState({ key, ready: true, provider: null, status: "offline" });
      });
    return () => {
      cancelled = true;
      provider.destroy();
    };
  }, [enabled, documentId, canEdit, key]);

  const { provider } = state;
  const extensions = useMemo<Extension[]>(
    () =>
      provider
        ? [
            Collaboration.configure({ document: provider.doc }),
            CollaborationCaret.configure({ provider, user: { name: user.name, color: colorFor(user.id) } }),
          ]
        : [],
    [provider, user.id, user.name],
  );

  return { ready: state.ready, active: provider !== null, extensions, status: state.status, isRemote: isChangeOrigin };
}
