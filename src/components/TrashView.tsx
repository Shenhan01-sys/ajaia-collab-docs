"use client";

import { useCallback, useEffect, useState } from "react";
import type { TrashedDocument } from "@/lib/documents";
import { api, errorMessage } from "./api";
import { ErrorAlert, Modal, button } from "./ui";

function formatDeletedAt(value: string) {
  const date = new Date(value);
  const minutes = Math.floor(Math.max(0, Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ago`;
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(date);
}

export function TrashView({ onRestored }: { onRestored?: () => void }) {
  const [items, setItems] = useState<TrashedDocument[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmPermanent, setConfirmPermanent] = useState<TrashedDocument | null>(null);

  const loadTrash = useCallback(() => {
    api<{ documents: TrashedDocument[] }>("/api/trash")
      .then((res) => setItems(res.documents))
      .catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(() => {
    void loadTrash();
  }, [loadTrash]);

  async function restore(doc: TrashedDocument) {
    setBusyId(doc.id);
    setError(null);
    try {
      await api(`/api/documents/${doc.id}/restore-from-trash`, { method: "POST" });
      setItems((cur) => cur?.filter((d) => d.id !== doc.id) ?? []);
      onRestored?.();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  async function deleteForever(doc: TrashedDocument) {
    setBusyId(doc.id);
    setError(null);
    try {
      await api(`/api/documents/${doc.id}?permanent=1`, { method: "DELETE" });
      setItems((cur) => cur?.filter((d) => d.id !== doc.id) ?? []);
      setConfirmPermanent(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-3">
      <ErrorAlert message={error} onDismiss={() => setError(null)} />
      {!items ? (
        <p className="text-sm text-zinc-500">Loading trash…</p>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
          Trash is empty. Deleted documents you own appear here until restored or deleted forever.
        </div>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
          {items.map((doc) => (
            <li
              key={doc.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-zinc-900">{doc.title}</p>
                <p className="text-xs text-zinc-500">Deleted {formatDeletedAt(doc.deletedAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === doc.id}
                  onClick={() => void restore(doc)}
                  className={button.secondary}
                >
                  Restore
                </button>
                <button
                  type="button"
                  disabled={busyId === doc.id}
                  onClick={() => setConfirmPermanent(doc)}
                  className={button.danger}
                >
                  Delete forever
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {confirmPermanent && (
        <Modal
          title="Delete forever?"
          onClose={() => (busyId ? null : setConfirmPermanent(null))}
        >
          <p className="mb-4 text-sm text-zinc-700">
            <span className="font-medium">&ldquo;{confirmPermanent.title}&rdquo;</span> will be
            permanently deleted and cannot be restored.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => setConfirmPermanent(null)}
              className={button.secondary}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => void deleteForever(confirmPermanent)}
              className={button.danger}
            >
              {busyId ? "Deleting…" : "Delete forever"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
