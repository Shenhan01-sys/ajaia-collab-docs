"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useState } from "react";
import type { DocumentDetail, Role, VersionDetail, VersionSummary } from "@/lib/types";
import { api, errorMessage } from "../api";
import { editorExtensions } from "../editor/extensions";
import { ErrorAlert, button } from "../ui";

export interface HistoryPanelProps {
  documentId: string;
  role: Role;
  /** Called after a restore with the document as it is now. */
  onRestored: (doc: DocumentDetail) => void;
}

const timeFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : timeFmt.format(d);
}

/**
 * Read-only preview of a stored version. The HTML is loaded through the same
 * editor schema as the document itself, so tags and attributes the schema does
 * not know (scripts, event handlers, javascript: links) are dropped instead of
 * being injected into the page as raw HTML.
 */
function VersionPreview({ content }: { content: string }) {
  const editor = useEditor({
    editable: false,
    immediatelyRender: false,
    extensions: editorExtensions({ canEdit: false }),
    content: content || "<p><em>Empty document</em></p>",
    editorProps: { attributes: { "aria-label": "Version preview" } },
  });
  return (
    <div
      className="max-h-64 overflow-y-auto rounded border border-zinc-200 bg-white text-sm"
      style={{ minHeight: "4rem", padding: "0.75rem" }}
    >
      <EditorContent editor={editor} />
    </div>
  );
}

export default function HistoryPanel(props: HistoryPanelProps) {
  return <HistoryPanelInner key={props.documentId} {...props} />;
}

function HistoryPanelInner({ documentId, role, onRestored }: HistoryPanelProps) {
  const canRestore = role !== "viewer";
  const [versions, setVersions] = useState<VersionSummary[]>([]);
  const [loadingList, setLoadingList] = useState(canRestore);
  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [preview, setPreview] = useState<VersionDetail | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canRestore) return;
    let cancelled = false;
    api<VersionSummary[]>(`/api/documents/${encodeURIComponent(documentId)}/versions`)
      .then((list) => {
        if (!cancelled) setVersions(list);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canRestore, documentId, refreshTick]);

  function refresh() {
    setLoadingList(true);
    setError(null);
    setRefreshTick((t) => t + 1);
  }

  async function selectVersion(versionId: string) {
    setSelectedId(versionId);
    setConfirming(false);
    setLoadingPreview(true);
    setError(null);
    try {
      const detail = await api<VersionDetail>(
        `/api/documents/${encodeURIComponent(documentId)}/versions/${encodeURIComponent(versionId)}`,
      );
      setPreview(detail);
    } catch (e) {
      setPreview(null);
      setError(errorMessage(e));
    } finally {
      setLoadingPreview(false);
    }
  }

  async function confirmRestore() {
    if (!preview) return;
    setRestoring(true);
    setError(null);
    try {
      const doc = await api<DocumentDetail>(
        `/api/documents/${encodeURIComponent(documentId)}/versions/${encodeURIComponent(preview.id)}/restore`,
        { method: "POST" },
      );
      setConfirming(false);
      setSelectedId(null);
      setPreview(null);
      refresh();
      onRestored(doc);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setRestoring(false);
    }
  }

  if (!canRestore) {
    return (
      <div className="p-4 text-sm text-zinc-500">
        Version history is only available to owners and editors.
      </div>
    );
  }

  const isCurrentSelected = preview && versions[0]?.id === preview.id;

  return (
    <div className="flex h-full flex-col gap-3 p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-zinc-900">Version history</h3>
        <button
          type="button"
          onClick={refresh}
          disabled={loadingList || restoring}
          className="text-xs font-medium text-blue-700 hover:underline disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError(null)} />

      {loadingList ? (
        <p className="text-zinc-500">Loading versions…</p>
      ) : versions.length === 0 ? (
        <p className="text-zinc-500">No saved versions yet.</p>
      ) : (
        <ul className="max-h-60 divide-y divide-zinc-200 overflow-y-auto rounded-md border border-zinc-200 bg-white">
          {versions.map((v, index) => {
            const active = selectedId === v.id;
            return (
              <li key={v.id}>
                <button
                  type="button"
                  onClick={() => void selectVersion(v.id)}
                  className={`flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left transition ${
                    active ? "bg-blue-50" : "hover:bg-zinc-50"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="font-medium text-zinc-900">
                      {formatTimestamp(v.createdAt)}
                    </span>
                    {index === 0 && (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-800">
                        Current version
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-zinc-500">
                    {v.author.name} · {v.title}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {loadingPreview && <p className="text-xs text-zinc-500">Loading preview…</p>}

      {preview && !loadingPreview && (
        <div className="flex flex-col gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-medium text-zinc-900">{preview.title}</div>
              <div className="text-xs text-zinc-500">
                {formatTimestamp(preview.createdAt)} by {preview.author.name}
              </div>
            </div>
          </div>

          <VersionPreview key={preview.id} content={preview.content} />

          {isCurrentSelected ? (
            <p className="text-xs text-zinc-500">This is the current version.</p>
          ) : confirming ? (
            <div className="flex flex-col gap-2 rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
              <span>
                Restore this version? Your current document will be saved in history first.
              </span>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  disabled={restoring}
                  className={button.secondary}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void confirmRestore()}
                  disabled={restoring}
                  className={button.primary}
                >
                  {restoring ? "Restoring…" : "Confirm restore"}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className={button.primary}
              >
                Restore this version
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
