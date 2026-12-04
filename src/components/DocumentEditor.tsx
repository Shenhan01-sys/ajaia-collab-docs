"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MAX_TITLE_LENGTH, type DocumentDetail } from "@/lib/types";
import { ApiRequestError, api, errorMessage } from "./api";
import { createSaver, registerSaver, type SaveState } from "./autosave";
import { ShareDialog } from "./ShareDialog";
import { Toolbar } from "./Toolbar";
import { ErrorAlert, RoleBadge, button } from "./ui";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; doc: DocumentDetail }
  | { kind: "error"; status: number; message: string };

export function DocumentEditor({ id }: { id: string }) {
  const router = useRouter();
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [version, setVersion] = useState(0); // bumped to load the latest copy

  useEffect(() => {
    let cancelled = false;
    api<DocumentDetail>(`/api/documents/${encodeURIComponent(id)}`)
      .then((doc) => !cancelled && setLoad({ kind: "ready", doc }))
      .catch((e) => {
        if (cancelled) return;
        const status = e instanceof ApiRequestError ? e.status : 0;
        if (status === 401) router.replace("/");
        else setLoad({ kind: "error", status, message: errorMessage(e) });
      });
    return () => {
      cancelled = true;
    };
  }, [id, router, version]);

  const reload = () => {
    setLoad({ kind: "loading" });
    setVersion((v) => v + 1);
  };

  if (load.kind === "loading") {
    return <p className="p-8 text-center text-sm text-zinc-500">Loading document…</p>;
  }
  if (load.kind === "error") {
    const missing = load.status === 404 || load.status === 403;
    return (
      <div className="mx-auto mt-10 max-w-md rounded-lg border border-zinc-200 bg-white p-6 text-center">
        <h1 className="text-lg font-semibold">
          {missing ? "Document unavailable" : "Couldn't open this document"}
        </h1>
        <p className="mt-2 text-sm text-zinc-600">{load.message}</p>
        {missing && (
          <p className="mt-1 text-sm text-zinc-600">
            It may have been deleted, or you don&apos;t have access to it.
          </p>
        )}
        <Link href="/documents" className={`${button.primary} mt-4 inline-block`}>
          Back to documents
        </Link>
      </div>
    );
  }
  return <Workspace key={load.doc.id} doc={load.doc} onReload={reload} />;
}

function Workspace({ doc, onReload }: { doc: DocumentDetail; onReload: () => void }) {
  const canEdit = doc.role !== "viewer";
  const [saveState, setSaveState] = useState<SaveState>({ kind: "idle" });
  const [saver] = useState(() => createSaver(doc, setSaveState));
  const [title, setTitle] = useState(doc.title); // what the input shows
  const [committedTitle, setCommittedTitle] = useState(doc.title);
  const [shares, setShares] = useState(doc.shares);
  const [sharing, setSharing] = useState(false);
  const exportUrl = `/api/documents/${doc.id}/export`;

  const editor = useEditor({
    // All StarterKit nodes stay enabled so imported quotes, code and links survive.
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: !canEdit },
      }),
    ],
    content: doc.content,
    editable: canEdit,
    immediatelyRender: false,
    editorProps: {
      attributes: { "aria-label": "Document content", role: "textbox" },
    },
    onUpdate: ({ editor: e }) => {
      if (canEdit) saver.queue({ content: e.getHTML() });
    },
  });

  useEffect(() => {
    const unregister = registerSaver(saver);
    const onPageHide = () => saver.flushOnExit();
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saver.atRisk()) e.preventDefault();
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      unregister();
      void saver.flush(); // in-app navigation: save what is still pending
    };
  }, [saver]);

  /** Inline rename, saved on blur or Enter through the same queue as the text. */
  function commitTitle(raw: string) {
    const next = raw.trim();
    setTitle(next || committedTitle);
    if (!next || next === committedTitle) return;
    setCommittedTitle(next);
    saver.queue({ title: next });
    void saver.flush();
  }

  function reloadLatest() {
    saver.discard();
    onReload();
  }

  async function keepMine() {
    if (!editor) return;
    await saver.overwrite(editor.getHTML());
    if (saver.atRisk()) return; // not saved yet; the indicator says why
    // Show a rename the other person made in the meantime.
    setTitle(saver.serverTitle());
    setCommittedTitle(saver.serverTitle());
  }

  return (
    <div className="mx-auto w-full max-w-[800px] px-4 py-6">
      <div className="flex items-center justify-between gap-3 text-sm">
        <Link
          href="/documents"
          className="text-blue-700 hover:underline"
          onClick={(e) => {
            if (
              saveState.kind === "conflict" &&
              !window.confirm("Your changes are not saved. Leave and discard them?")
            ) {
              e.preventDefault();
            }
          }}
        >
          ← All documents
        </Link>
        <div className="flex items-center gap-3">
          {canEdit && <SaveIndicator state={saveState} />}
          <a
            href={exportUrl}
            download
            className={button.secondary}
            onClick={(e) => {
              // Save pending text first so the file matches what is on screen.
              e.preventDefault();
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              void saver.flush().then(() => window.location.assign(exportUrl));
            }}
          >
            Export .md
          </a>
        </div>
      </div>

      <div className="mt-3 flex items-start gap-3">
        <Title
          value={title}
          saved={committedTitle}
          readOnly={!canEdit}
          onChange={setTitle}
          onCommit={commitTitle}
        />
        <span className="mt-2">
          <RoleBadge role={doc.role} />
        </span>
        {doc.role === "owner" && (
          <button type="button" className={`${button.primary} mt-0.5`} onClick={() => setSharing(true)}>
            Share
          </button>
        )}
      </div>

      {doc.role !== "owner" && (
        <p
          className={`mt-2 rounded-md border px-3 py-2 text-sm ${
            canEdit
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-300 bg-amber-50 text-amber-900"
          }`}
        >
          {canEdit
            ? `You can edit · Shared by ${doc.owner.name}`
            : `View only — shared by ${doc.owner.name}`}
        </p>
      )}

      {saveState.kind === "failed" && (
        <div className="mt-2">
          <ErrorAlert
            message={`Your latest changes were not saved: ${saveState.message}. Copy anything you need before leaving this page.`}
          />
        </div>
      )}

      {editor && canEdit && (
        <div className="sticky top-0 z-10 mt-3 space-y-2 bg-zinc-100 py-1">
          {saveState.kind === "conflict" && (
            <div
              role="alert"
              className="rounded-md border border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-950"
            >
              <p className="font-semibold">
                Someone else edited this document while you were typing.
              </p>
              <p>
                Autosave is paused. Reload latest drops your unsaved changes. Keep my
                version replaces their text with the text you see here.
              </p>
              <div className="mt-2 flex gap-2">
                <button type="button" className={button.primary} onClick={reloadLatest}>
                  Reload latest
                </button>
                <button type="button" className={button.secondary} onClick={keepMine}>
                  Keep my version
                </button>
              </div>
            </div>
          )}
          <Toolbar editor={editor} />
        </div>
      )}

      <div className="mt-3 rounded-sm border border-zinc-200 bg-white shadow-sm">
        {editor ? (
          <EditorContent editor={editor} />
        ) : (
          <p className="p-12 text-sm text-zinc-500">Loading editor…</p>
        )}
      </div>

      {sharing && (
        <ShareDialog
          documentId={doc.id}
          title={committedTitle}
          owner={doc.owner}
          shares={shares}
          onChange={setShares}
          onClose={() => setSharing(false)}
        />
      )}
    </div>
  );
}

function Title({
  value,
  saved,
  readOnly,
  onChange,
  onCommit,
}: {
  value: string;
  saved: string;
  readOnly: boolean;
  onChange: (value: string) => void;
  onCommit: (value: string) => void;
}) {
  return (
    <div className="min-w-0 flex-1">
      <input
        aria-label="Document title"
        value={value}
        readOnly={readOnly}
        maxLength={MAX_TITLE_LENGTH}
        onChange={(e) => onChange(e.target.value)}
        onBlur={(e) => {
          if (!readOnly) onCommit(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            e.currentTarget.value = saved; // blur reads the DOM value
            onChange(saved);
            e.currentTarget.blur();
          }
        }}
        className={`w-full rounded-md border border-transparent bg-transparent px-2 py-1 text-2xl font-semibold ${
          readOnly ? "" : "hover:border-zinc-300 focus:border-blue-500 focus:bg-white"
        }`}
      />
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const text = {
    idle: "Changes save automatically",
    saving: "Saving…",
    saved: "Saved",
    retrying: "Couldn't save — retrying",
    conflict: "Not saved — edit conflict",
    failed: "Couldn't save",
  }[state.kind];
  const bad = ["retrying", "conflict", "failed"].includes(state.kind);
  return (
    <span
      role="status"
      title={"message" in state ? state.message : undefined}
      className={bad ? "font-medium text-red-700" : "text-zinc-500"}
    >
      {text}
    </span>
  );
}
