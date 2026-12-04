"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  MAX_UPLOAD_BYTES,
  type DocumentDetail,
  type DocumentListResponse,
  type DocumentSummary,
} from "@/lib/types";
import { ApiRequestError, api, errorMessage } from "./api";
import { ErrorAlert, Modal, RoleBadge, button } from "./ui";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function DocumentList() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<DocumentListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"create" | "upload" | "delete" | null>(null);
  const [toDelete, setToDelete] = useState<DocumentSummary | null>(null);

  const load = useCallback(
    () =>
      api<DocumentListResponse>("/api/documents")
        .then(setData)
        .catch((e) => {
          if (e instanceof ApiRequestError && e.status === 401) router.replace("/");
          else setError(errorMessage(e));
        }),
    [router],
  );

  useEffect(() => {
    void load();
  }, [load]);

  async function createDocument() {
    setBusy("create");
    setError(null);
    try {
      const doc = await api<DocumentDetail>("/api/documents", {
        method: "POST",
        json: {},
      });
      router.push(`/documents/${doc.id}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(null);
    }
  }

  async function upload(file: File) {
    setError(null);
    // Quick client-side checks; the server validates again.
    const name = file.name.toLowerCase();
    if (!ALLOWED_UPLOAD_EXTENSIONS.some((ext) => name.endsWith(ext))) {
      setError(`"${file.name}" is not supported. Choose a .txt, .md or .docx file.`);
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError(`"${file.name}" is larger than 2 MB.`);
      return;
    }
    setBusy("upload");
    try {
      const body = new FormData();
      body.append("file", file);
      const doc = await api<DocumentDetail>("/api/import", { method: "POST", body });
      router.push(`/documents/${doc.id}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(null);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setBusy("delete");
    setError(null);
    try {
      await api(`/api/documents/${toDelete.id}`, { method: "DELETE" });
    } catch (e) {
      setError(errorMessage(e));
    }
    setToDelete(null);
    await load();
    setBusy(null);
  }

  return (
    <div className="mx-auto w-full max-w-[800px] px-4 py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-semibold">Documents</h1>
        <div className="flex flex-col items-end gap-1">
          <div className="flex gap-2">
            <button
              type="button"
              className={button.secondary}
              disabled={busy !== null}
              onClick={() => fileInput.current?.click()}
            >
              {busy === "upload" ? "Uploading…" : "Upload"}
            </button>
            <button
              type="button"
              className={button.primary}
              disabled={busy !== null}
              onClick={createDocument}
            >
              {busy === "create" ? "Creating…" : "New document"}
            </button>
          </div>
          <p className="text-xs text-zinc-500">Supported: .txt, .md, .docx (max 2 MB)</p>
          <input
            ref={fileInput}
            type="file"
            aria-label="Upload a file"
            accept={ALLOWED_UPLOAD_EXTENSIONS.join(",")}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // allow picking the same file again
              if (file) void upload(file);
            }}
          />
        </div>
      </div>

      <div className="mt-4">
        <ErrorAlert message={error} onDismiss={() => setError(null)} />
      </div>

      {!data ? (
        error ? (
          <button type="button" className={`${button.secondary} mt-4`} onClick={() => {
            setError(null);
            void load();
          }}>
            Try again
          </button>
        ) : (
          <p className="mt-6 text-sm text-zinc-500">Loading documents…</p>
        )
      ) : (
        <>
          <Section
            title="Owned by me"
            documents={data.owned}
            empty="You have no documents yet. Create one or upload a file to start."
            onDelete={setToDelete}
          />
          <Section
            title="Shared with me"
            documents={data.shared}
            empty="Nothing has been shared with you yet."
          />
        </>
      )}

      {toDelete && (
        <Modal title="Delete document?" onClose={() => setToDelete(null)}>
          <p className="text-sm break-words">
            <strong>{toDelete.title}</strong> will be permanently deleted, including for
            everyone it is shared with.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className={button.secondary} onClick={() => setToDelete(null)}>
              Cancel
            </button>
            <button
              type="button"
              className={button.danger}
              disabled={busy === "delete"}
              onClick={confirmDelete}
            >
              Delete
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Section({
  title,
  documents,
  empty,
  onDelete,
}: {
  title: string;
  documents: DocumentSummary[];
  empty: string;
  onDelete?: (doc: DocumentSummary) => void;
}) {
  return (
    <section className="mt-8" aria-label={title}>
      <h2 className="mb-2 text-sm font-semibold tracking-wide text-zinc-600 uppercase">
        {title}
      </h2>
      {documents.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 bg-white/60 px-4 py-6 text-center text-sm text-zinc-500">
          {empty}
        </p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
          {documents.map((doc) => (
            <li key={doc.id} className="flex items-center gap-3 pr-3">
              <Link
                href={`/documents/${doc.id}`}
                className="min-w-0 flex-1 px-4 py-3 hover:bg-zinc-50"
              >
                <span className="flex items-center gap-2">
                  <span className="truncate font-medium">{doc.title}</span>
                  <RoleBadge role={doc.role} />
                </span>
                <span className="block text-xs text-zinc-500">
                  Updated {dateFormat.format(new Date(doc.updatedAt))}
                  {doc.role !== "owner" && ` · Shared by ${doc.owner.name}`}
                </span>
              </Link>
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(doc)}
                  aria-label={`Delete ${doc.title}`}
                  className="rounded px-2 py-1 text-sm text-red-700 hover:bg-red-50"
                >
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
