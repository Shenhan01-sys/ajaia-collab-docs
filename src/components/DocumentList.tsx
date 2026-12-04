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
import { templates, type DocumentTemplate } from "./templates";

function formatDate(value: string) {
  const date = new Date(value);
  const minutes = Math.floor(Math.max(0, Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ago`;
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(date);
}

export function DocumentList() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<DocumentListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"create" | "upload" | "delete" | null>(null);
  const [toDelete, setToDelete] = useState<DocumentSummary | null>(null);
  const [search, setSearch] = useState("");
  const [ownership, setOwnership] = useState("anyone");
  const [sort, setSort] = useState("modified");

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

  async function createDocument(template: DocumentTemplate) {
    setBusy("create");
    setError(null);
    try {
      const doc = await api<DocumentDetail>("/api/documents", {
        method: "POST",
        json: { title: template.title, content: template.content },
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
    <div className="mx-auto w-full max-w-[1040px] px-4 py-8 sm:px-6">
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

      <section className="mt-8" aria-labelledby="templates-heading">
        <div className="flex items-baseline justify-between gap-4"><h2 id="templates-heading" className="text-base font-semibold">Start a new document</h2>{busy === "create" && <span className="text-sm text-zinc-500">Creating…</span>}</div>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {templates.map((template) => <button key={template.label} type="button" disabled={busy !== null} onClick={() => void createDocument(template)} className="group min-w-0 text-left disabled:opacity-50">
            <span aria-hidden="true" className="flex h-40 w-full items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 p-4 transition-colors group-hover:border-blue-500 group-focus-visible:outline-2 group-focus-visible:outline-blue-600">
              <span className="flex h-full w-28 flex-col gap-2 overflow-hidden border border-zinc-200 bg-white px-3 py-3 shadow-sm">
                {template.preview.length === 0 ? <span className="m-auto text-4xl font-light text-blue-600">+</span> : template.preview.map((line, index) => <span key={line} className={index === 0 ? "truncate text-[9px] font-bold text-zinc-700" : "truncate border-b border-zinc-100 pb-1 text-[7px] text-zinc-500"}>{line}</span>)}
              </span>
            </span><span className="mt-2 block text-sm font-medium text-zinc-800">{template.label}</span>
          </button>)}
        </div>
      </section>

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
          <section className="mt-10" aria-label="Recent documents">
            <div className="flex flex-wrap items-end justify-between gap-3"><h2 className="text-base font-semibold">Recent documents</h2>
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs font-medium text-zinc-600">Search<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search titles" className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 sm:w-44" /></label>
                <label className="text-xs font-medium text-zinc-600">Owner<select value={ownership} onChange={e => setOwnership(e.target.value)} className="mt-1 block rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"><option value="anyone">Owned by anyone</option><option value="owned">Owned by me</option><option value="shared">Shared with me</option></select></label>
                <label className="text-xs font-medium text-zinc-600">Sort by<select value={sort} onChange={e => setSort(e.target.value)} className="mt-1 block rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"><option value="modified">Last modified</option><option value="title">Title A–Z</option></select></label>
              </div>
            </div>
            {ownership !== "shared" && <Section title="Owned by me" documents={data.owned.filter(doc => doc.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())).sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) : Date.parse(b.updatedAt) - Date.parse(a.updatedAt))} onDelete={setToDelete} />}
            {ownership !== "owned" && <Section title="Shared with me" documents={data.shared.filter(doc => doc.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())).sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) : Date.parse(b.updatedAt) - Date.parse(a.updatedAt))} onDelete={setToDelete} />}
          </section>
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

function Section({ title, documents, onDelete }: {
  title: string;
  documents: DocumentSummary[];
  onDelete: (doc: DocumentSummary) => void;
}) {
  return (
    <section className="mt-6" aria-label={title}>
      <div className="mb-2 flex items-center justify-between gap-3"><h3 className="text-sm font-semibold text-zinc-700">{title} · {documents.length}</h3><span className="w-28 text-xs font-medium text-zinc-500 sm:w-36">Owner</span></div>
      {documents.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 bg-white/60 px-4 py-6 text-center text-sm text-zinc-500">
          {title === "Owned by me" ? "No owned documents match. Create a document, upload a file, or change your search." : "No shared documents match. Documents shared with you appear here."}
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
                  {doc.role !== "owner" && <svg aria-label="Shared document" role="img" className="h-4 w-4 shrink-0 text-zinc-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="9" cy="8" r="3" /><path d="M3.5 19v-1a5.5 5.5 0 0 1 11 0v1M16 5.5a3 3 0 0 1 0 5.8M16 13a5 5 0 0 1 4.5 5v1" /></svg>}
                  <RoleBadge role={doc.role} />
                </span>
                <span className="block text-xs text-zinc-500">
                  Updated {formatDate(doc.updatedAt)}
                  {doc.role !== "owner" && ` · Shared by ${doc.owner.name}`}
                </span>
              </Link>
              <span className="w-20 shrink-0 truncate text-sm text-zinc-600 sm:w-28" aria-label={`Owner: ${doc.role === "owner" ? "me" : doc.owner.name}`}>{doc.role === "owner" ? "me" : doc.owner.name}</span>
              {doc.role === "owner" && (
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
