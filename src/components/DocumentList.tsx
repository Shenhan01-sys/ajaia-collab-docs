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
import { Select } from "./tiptap-ui-primitive/select";
import { ErrorAlert, Modal, RoleBadge, button } from "./ui";
import { TrashView } from "./TrashView";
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
  const [appliedSearch, setAppliedSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const searchSeq = useRef(0);
  const firstLoad = useRef(true);
  const [ownership, setOwnership] = useState("anyone");
  const [sort, setSort] = useState("modified");
  const [view, setView] = useState<"all" | "starred" | "trash">("all");
  const [starredIds, setStarredIds] = useState<string[]>([]);

  const fetchDocs = useCallback(
    (query: string) => {
      const q = query.trim();
      const seq = ++searchSeq.current;
      if (q) setSearching(true);
      const docsUrl = q ? `/api/documents?q=${encodeURIComponent(q)}` : "/api/documents";
      return Promise.all([
        api<DocumentListResponse>(docsUrl),
        api<{ documentIds: string[] }>("/api/stars").catch(() => ({ documentIds: [] })),
      ])
        .then(([docs, stars]) => {
          if (seq !== searchSeq.current) return;
          setData(docs);
          setStarredIds(stars.documentIds);
          setAppliedSearch(q);
        })
        .catch((e) => {
          if (seq !== searchSeq.current) return;
          if (e instanceof ApiRequestError && e.status === 401) router.replace("/");
          else setError(errorMessage(e));
        })
        .finally(() => {
          if (seq === searchSeq.current) setSearching(false);
        });
    },
    [router],
  );

  const load = useCallback(() => fetchDocs(search), [fetchDocs, search]);

  useEffect(() => {
    const delay = firstLoad.current ? 0 : 180;
    firstLoad.current = false;
    const timer = window.setTimeout(() => {
      void fetchDocs(search);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [search, fetchDocs]);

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

  async function toggleStar(doc: DocumentSummary) {
    const currentlyStarred = starredIds.includes(doc.id);
    const nextStarred = !currentlyStarred;
    setStarredIds((cur) => (nextStarred ? [...cur, doc.id] : cur.filter((id) => id !== doc.id)));
    try {
      await api(`/api/documents/${doc.id}/star`, {
        method: "PUT",
        json: { starred: nextStarred },
      });
    } catch (e) {
      setStarredIds((cur) => (currentlyStarred ? [...cur, doc.id] : cur.filter((id) => id !== doc.id)));
      setError(errorMessage(e));
    }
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
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3">
              <div className="flex items-center gap-2" role="tablist" aria-label="Document view">
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "all"}
                  onClick={() => setView("all")}
                  className={
                    view === "all"
                      ? "rounded-full bg-blue-600 px-3 py-1.5 text-sm font-medium text-white"
                      : "rounded-full bg-zinc-100 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-200"
                  }
                >
                  All documents
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "starred"}
                  onClick={() => setView("starred")}
                  className={
                    view === "starred"
                      ? "rounded-full bg-blue-600 px-3 py-1.5 text-sm font-medium text-white"
                      : "rounded-full bg-zinc-100 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-200"
                  }
                >
                  Starred ({starredIds.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "trash"}
                  onClick={() => setView("trash")}
                  className={
                    view === "trash"
                      ? "rounded-full bg-blue-600 px-3 py-1.5 text-sm font-medium text-white"
                      : "rounded-full bg-zinc-100 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-200"
                  }
                >
                  Trash
                </button>
              </div>
              {view !== "trash" && (
                <div className="flex flex-wrap items-end gap-3">
                  <label className="text-xs font-medium text-zinc-600">
                    Search{searching ? " (searching…)" : ""}
                    <input
                      type="search"
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      placeholder="Search titles and content"
                      className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 sm:w-52"
                    />
                  </label>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-zinc-600">Owner</span>
                    <Select
                      ariaLabel="Owner"
                      value={ownership}
                      onValueChange={setOwnership}
                      options={[
                        { value: "anyone", label: "Owned by anyone" },
                        { value: "owned", label: "Owned by me" },
                        { value: "shared", label: "Shared with me" },
                      ]}
                      className="h-[38px] w-full sm:w-44"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-zinc-600">Sort by</span>
                    <Select
                      ariaLabel="Sort by"
                      value={sort}
                      onValueChange={setSort}
                      options={[
                        { value: "modified", label: "Last modified" },
                        { value: "title", label: "Title A–Z" },
                      ]}
                      className="h-[38px] w-full sm:w-40"
                    />
                  </div>
                </div>
              )}
            </div>
            {view === "trash" ? (
              <TrashView onRestored={() => void load()} />
            ) : (
              <>
                {ownership !== "shared" && (
                  <Section
                    title="Owned by me"
                    documents={data.owned
                      .filter((doc) => view !== "starred" || starredIds.includes(doc.id))
                      .filter((doc) => {
                        const q = search.trim().toLocaleLowerCase();
                        if (!q || appliedSearch === search.trim()) return true;
                        return doc.title.toLocaleLowerCase().includes(q) || (doc.snippet?.toLocaleLowerCase().includes(q) ?? false);
                      })
                      .sort((a, b) => (sort === "title" ? a.title.localeCompare(b.title) : Date.parse(b.updatedAt) - Date.parse(a.updatedAt)))}
                    searchQuery={appliedSearch}
                    starredIds={starredIds}
                    onToggleStar={(doc) => void toggleStar(doc)}
                    onDelete={setToDelete}
                    emptyMessage={view === "starred" ? "No starred owned documents match." : undefined}
                  />
                )}
                {ownership !== "owned" && (
                  <Section
                    title="Shared with me"
                    documents={data.shared
                      .filter((doc) => view !== "starred" || starredIds.includes(doc.id))
                      .filter((doc) => {
                        const q = search.trim().toLocaleLowerCase();
                        if (!q || appliedSearch === search.trim()) return true;
                        return doc.title.toLocaleLowerCase().includes(q) || (doc.snippet?.toLocaleLowerCase().includes(q) ?? false);
                      })
                      .sort((a, b) => (sort === "title" ? a.title.localeCompare(b.title) : Date.parse(b.updatedAt) - Date.parse(a.updatedAt)))}
                    searchQuery={appliedSearch}
                    starredIds={starredIds}
                    onToggleStar={(doc) => void toggleStar(doc)}
                    onDelete={setToDelete}
                    emptyMessage={view === "starred" ? "No starred shared documents match." : undefined}
                  />
                )}
              </>
            )}
          </section>
        </>
      )}

      {toDelete && (
        <Modal title="Move to trash?" onClose={() => setToDelete(null)}>
          <p className="text-sm break-words">
            <strong>{toDelete.title}</strong> will be moved to Trash. You can restore it or delete it permanently from Trash.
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
              Move to trash
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function highlightSnippet(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;
  const lower = text.toLocaleLowerCase();
  const qLower = q.toLocaleLowerCase();
  const parts: Array<{ value: string; match: boolean }> = [];
  let pos = 0;
  while (pos < text.length) {
    const idx = lower.indexOf(qLower, pos);
    if (idx === -1) {
      parts.push({ value: text.slice(pos), match: false });
      break;
    }
    if (idx > pos) parts.push({ value: text.slice(pos, idx), match: false });
    parts.push({ value: text.slice(idx, idx + q.length), match: true });
    pos = idx + q.length;
  }
  return parts.map((p, i) =>
    p.match ? (
      <mark key={i} className="rounded bg-yellow-200 px-0.5 text-zinc-900">
        {p.value}
      </mark>
    ) : (
      <span key={i}>{p.value}</span>
    ),
  );
}

function Section({ title, documents, searchQuery, starredIds, onToggleStar, onDelete, emptyMessage }: {
  title: string;
  documents: DocumentSummary[];
  searchQuery: string;
  starredIds: string[];
  onToggleStar: (doc: DocumentSummary) => void;
  onDelete: (doc: DocumentSummary) => void;
  emptyMessage?: string;
}) {
  return (
    <section className="mt-6" aria-label={title}>
      <div className="mb-2 flex items-center justify-between gap-3"><h3 className="text-sm font-semibold text-zinc-700">{title} · {documents.length}</h3><span className="w-28 text-xs font-medium text-zinc-500 sm:w-36">Owner</span></div>
      {documents.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 bg-white/60 px-4 py-6 text-center text-sm text-zinc-500">
          {emptyMessage ?? (title === "Owned by me" ? "No owned documents match. Create a document, upload a file, or change your search." : "No shared documents match. Documents shared with you appear here.")}
        </p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
          {documents.map((doc) => {
            const isStarred = starredIds.includes(doc.id);
            return (
              <li key={doc.id} className="flex items-center gap-2 pr-3">
                <button
                  type="button"
                  onClick={() => onToggleStar(doc)}
                  aria-pressed={isStarred}
                  aria-label={isStarred ? `Unstar ${doc.title}` : `Star ${doc.title}`}
                  title={isStarred ? "Remove star" : "Add star"}
                  className={`ml-2 rounded px-1.5 py-1 text-base leading-none hover:bg-zinc-100 ${
                    isStarred ? "text-amber-500" : "text-zinc-400 hover:text-zinc-600"
                  }`}
                >
                  {isStarred ? "★" : "☆"}
                </button>
                <Link
                  href={`/documents/${doc.id}`}
                  className="min-w-0 flex-1 px-2 py-3 hover:bg-zinc-50"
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
                  {doc.snippet && (
                    <span className="mt-1 block truncate text-xs text-zinc-600">
                      {highlightSnippet(doc.snippet, searchQuery)}
                    </span>
                  )}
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
            );
          })}
        </ul>
      )}
    </section>
  );
}
