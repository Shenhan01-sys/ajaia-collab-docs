"use client";

import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  MAX_TITLE_LENGTH,
  type DocumentDetail,
  type PageSettings,
  type User,
  type VersionSummary,
} from "@/lib/types";
import { ApiRequestError, api, errorMessage } from "./api";
import { createSaver, registerSaver, type SaveState } from "./autosave";
import { isRealtimeEnabled } from "@/lib/collab/flag";
import { useCollab, type CollabHandle } from "@/lib/collab/useCollab";
import { COMMENT_ANCHOR_EVENT, CommentAnchors } from "./comments/CommentAnchors";
import CommentsPanel from "./comments/CommentsPanel";
import { useConfirm, type ConfirmRequest } from "./ConfirmDialog";
import { FindReplace, FindReplaceBar } from "./editor-addons/find-replace";
import { Notice } from "./Notice";
import { Ruler } from "./editor-addons/ruler/Ruler";
import { EditorMenus } from "./editor/EditorMenus";
import { PageSetupModal } from "./editor/PageSetupModal";
import { buildPrintPageCss, normalizePageSettings, pageContainerStyle } from "./editor/pageSetup";
import { EditorToolbar, type EditMode } from "./editor/EditorToolbar";
import { SuggestionList } from "./editor/SuggestionList";
import { isSuggestingEnabled, Suggesting } from "./editor/suggestions";
import { editorExtensions } from "./editor/extensions";
import { LastEdit } from "./editor/LastEdit";
import { useZoom } from "./editor/useZoom";
import HistoryPanel from "./history/HistoryPanel";
import OutlinePanel from "./outline/OutlinePanel";
import PresenceAvatars from "./presence/PresenceAvatars";
import { usePresence } from "./presence/usePresence";
import { ShareDialog } from "./ShareDialog";
import { ErrorAlert, Modal, RoleBadge, button } from "./ui";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; doc: DocumentDetail }
  | { kind: "error"; status: number; message: string };

export function DocumentEditor({ id, currentUser }: { id: string; currentUser: User }) {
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

  if (load.kind === "loading") return <DocumentSkeleton />;
  if (load.kind === "error") {
    const missing = load.status === 404 || load.status === 403;
    return (
      <Notice title={missing ? "Document unavailable" : "Couldn't open this document"}>
        <p>{load.message}</p>
        {missing && <p>It may have been deleted, or you don&apos;t have access to it.</p>}
      </Notice>
    );
  }
  return (
    <CollabWorkspace
      key={load.doc.id}
      doc={load.doc}
      currentUser={currentUser}
      onReload={reload}
    />
  );
}

/**
 * Waits for the shared document before the editor is built. The workspace is
 * rebuilt when co-editing restarts (for example after a version restore).
 */
function CollabWorkspace(props: { doc: DocumentDetail; currentUser: User; onReload: () => void }) {
  const { doc, currentUser } = props;
  const collab = useCollab({
    documentId: doc.id,
    canEdit: doc.role !== "viewer",
    user: currentUser,
    enabled: isRealtimeEnabled(),
    onReset: props.onReload,
  });
  if (!collab.ready) return <DocumentSkeleton />;
  return <Workspace {...props} collab={collab} />;
}

/** Grey placeholder shaped like the editor, shown while the document loads. */
function DocumentSkeleton() {
  return (
    <div role="status" className="h-full animate-pulse bg-[#f1f3f4]">
      <span className="sr-only">Loading document…</span>
      <div aria-hidden="true">
        <div className="space-y-2 border-b border-zinc-200 bg-white px-4 py-3">
          <div className="h-5 w-52 max-w-full rounded bg-zinc-200" />
          <div className="h-3 w-64 max-w-full rounded bg-zinc-100" />
          <div className="h-9 rounded-3xl bg-[#edf2fa]" />
        </div>
        <div className="px-3 py-5">
          <div className="doc-page space-y-4 p-[8%]">
            <div className="h-7 w-2/5 rounded bg-zinc-200" />
            {["w-full", "w-11/12", "w-full", "w-3/5"].map((width, i) => (
              <div key={i} className={`h-3 rounded bg-zinc-100 ${width}`} />
            ))}
            <div className="h-64" />
          </div>
        </div>
      </div>
    </div>
  );
}

type Panel = "comments" | "history" | "outline" | null;

const LEAVE_QUESTION: ConfirmRequest = {
  title: "Leave this page?",
  message: "You have unsaved changes. Leaving discards what could not be saved.",
  confirmLabel: "Leave anyway",
  cancelLabel: "Stay",
};

function Workspace({
  doc,
  currentUser,
  onReload,
  collab,
}: {
  doc: DocumentDetail;
  currentUser: User;
  onReload: () => void;
  collab: CollabHandle;
}) {
  const canEdit = doc.role !== "viewer";
  const [saveState, setSaveState] = useState<SaveState>({ kind: "idle" });
  const [saver] = useState(() => createSaver(doc, setSaveState, { snapshot: collab.active }));
  const [title, setTitle] = useState(doc.title); // what the input shows
  const [committedTitle, setCommittedTitle] = useState(doc.title);
  const [shares, setShares] = useState(doc.shares);
  const [generalAccess, setGeneralAccess] = useState(doc.generalAccess);
  const [sharing, setSharing] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [pageSettings, setPageSettings] = useState<PageSettings>(doc.pageSettings);
  const [pageSetupOpen, setPageSetupOpen] = useState(false);
  const layout = normalizePageSettings(pageSettings);
  const [zoom, setZoom] = useZoom();

  // The browser tab carries the document's name.
  useEffect(() => {
    document.title = `${committedTitle} – Ajaia Docs`;
    return () => {
      document.title = "Documents – Ajaia Docs";
    };
  }, [committedTitle]);
  const presence = usePresence(doc.id);
  const router = useRouter();
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const exportUrl = `/api/documents/${doc.id}/export`;
  const canSuggest = canEdit && isSuggestingEnabled();
  const [mode, setMode] = useState<EditMode>("editing");
  const viewing = mode === "viewing";

  const editor = useEditor({
    // Search and comment highlights are decorations; the saved HTML is unaffected.
    extensions: [
      ...editorExtensions({ canEdit, collab: collab.active }),
      FindReplace,
      CommentAnchors,
      ...collab.extensions,
      ...(canSuggest
        ? [Suggesting.configure({ author: { id: currentUser.id, name: currentUser.name } })]
        : []),
    ],
    // When co-editing, the text comes from the shared document.
    content: collab.active ? undefined : doc.content,
    editable: canEdit,
    immediatelyRender: false,
    editorProps: {
      attributes: { "aria-label": "Document content", role: "textbox", spellcheck: "true" },
    },
    onUpdate: ({ editor: e, transaction }) => {
      // Other people's changes are stored by their own browsers.
      if (!canEdit || (collab.active && collab.isRemote(transaction))) return;
      saver.queue({ content: e.getHTML() });
    },
  });

  function changeMode(next: EditMode) {
    if (!editor) return;
    editor.commands.setSuggesting(next === "suggesting");
    editor.setEditable(next !== "viewing", false);
    setMode(next);
  }

  /** Show a newer server copy in place, keeping the cursor where it was. */
  const showServerCopy = useCallback(
    (next: DocumentDetail) => {
      if (!editor) return;
      saver.adopt(next);
      setTitle(next.title);
      setCommittedTitle(next.title);
      setPageSettings(next.pageSettings);
      // A shared document must never be overwritten from the stored copy.
      if (!collab.active && next.content !== editor.getHTML()) {
        const { from, to } = editor.state.selection;
        editor
          .chain()
          .setMeta("addToHistory", false) // Undo must not revert other people
          .setContent(next.content, { emitUpdate: false })
          .run();
        const end = editor.state.doc.content.size;
        editor.commands.setTextSelection({ from: Math.min(from, end), to: Math.min(to, end) });
      }
      setSaveState({ kind: "idle" });
    },
    [editor, saver, collab.active],
  );

  // Live update: the presence heartbeat reports a newer version of the document.
  const remoteUpdatedAt = presence.remoteUpdatedAt;
  useEffect(() => {
    const isNewer = () =>
      remoteUpdatedAt !== null && saver.idle() && remoteUpdatedAt > saver.serverUpdatedAt();
    if (!editor || !isNewer()) return;
    let cancelled = false;
    api<DocumentDetail>(`/api/documents/${doc.id}`)
      .then((next) => {
        // The user may have started typing while we were fetching.
        if (cancelled || !isNewer()) return;
        if (next.role !== doc.role) onReload();
        else showServerCopy(next);
      })
      .catch((e) => {
        if (!cancelled && e instanceof ApiRequestError && e.status === 404) onReload();
      });
    return () => {
      cancelled = true;
    };
  }, [remoteUpdatedAt, editor, saver, doc.id, doc.role, onReload, showServerCopy]);

  const [confirm, confirmDialog] = useConfirm();
  const askToLeave = useCallback(() => confirm(LEAVE_QUESTION), [confirm]);

  useEffect(() => {
    const unregister = registerSaver(saver);
    const onPageHide = () => saver.flushOnExit();
    // Closing or reloading the page: warn while anything is still unsaved.
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!saver.idle()) e.preventDefault();
    };
    // In-app navigation saves what is pending, so only ask when that cannot work
    // (conflict, refused or failing save).
    // The dialog cannot block, so stop the navigation first and repeat it if
    // the user agrees.
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      // Downloads, new tabs and links inside the text do not leave this page.
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      if (link.origin !== window.location.origin || link.closest(".ProseMirror")) return;
      if (!saver.atRisk()) return;
      e.preventDefault();
      e.stopPropagation();
      void askToLeave().then((leave) => {
        if (leave) router.push(link.pathname + link.search + link.hash);
      });
    };
    // Back and Forward: popstate arrives after the router has already left, so
    // cancel the traversal itself. Browsers without the Navigation API skip this.
    const navigation = (
      window as Window & {
        navigation?: EventTarget & { traverseTo: (key: string) => unknown };
      }
    ).navigation;
    let agreed = false;
    const onNavigate = (e: Event) => {
      const { navigationType, destination } = e as Event & {
        navigationType?: string;
        destination?: { key: string };
      };
      if (navigationType !== "traverse" || !e.cancelable || agreed || !saver.atRisk()) return;
      e.preventDefault();
      void askToLeave().then((leave) => {
        if (!leave || !destination) return;
        agreed = true;
        navigation?.traverseTo(destination.key);
      });
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("click", onClick, true);
    navigation?.addEventListener("navigate", onNavigate);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("click", onClick, true);
      navigation?.removeEventListener("navigate", onNavigate);
      unregister();
      void saver.flush(); // in-app navigation: save what is still pending
    };
  }, [saver, askToLeave, router]);

  // Who saved the version we collided with, shown in the conflict banner.
  const [theirChange, setTheirChange] = useState<{ who: string; when: string } | null>(null);
  const conflicted = saveState.kind === "conflict";
  useEffect(() => {
    if (!conflicted) return;
    let cancelled = false;
    const url = `/api/documents/${doc.id}`;
    Promise.all([
      api<DocumentDetail>(url),
      api<VersionSummary[]>(`${url}/versions`).catch(() => [] as VersionSummary[]),
    ])
      .then(([latest, versions]) => {
        if (cancelled) return;
        const author = versions[0]?.author;
        const who = !author
          ? "Someone else"
          : author.id === currentUser.id
            ? "You, in another window,"
            : author.name;
        const when = new Date(latest.updatedAt).toLocaleString("en-US", {
          dateStyle: "medium",
          timeStyle: "short",
        });
        setTheirChange({ who, when });
      })
      .catch(() => {}); // the banner works without this line
    return () => {
      cancelled = true;
      setTheirChange(null);
    };
  }, [conflicted, doc.id, currentUser.id]);

  // Clicking a highlighted quote opens the comments tab.
  useEffect(() => {
    const showComments = () => setPanel("comments");
    document.addEventListener(COMMENT_ANCHOR_EVENT, showComments);
    return () => document.removeEventListener(COMMENT_ANCHOR_EVENT, showComments);
  }, []);

  const getSelectedText = useCallback(() => {
    if (!editor) return "";
    const { from, to } = editor.state.selection;
    return editor.state.doc.textBetween(from, to, " ");
  }, [editor]);

  /**
   * Inline rename. Typing is queued like the text (debounced, flushed when the
   * page closes); blur or Enter saves at once.
   */
  function typeTitle(raw: string) {
    setTitle(raw);
    const next = raw.trim();
    if (!next || next === committedTitle) return;
    setCommittedTitle(next);
    saver.queue({ title: next });
  }

  function commitTitle(raw: string) {
    typeTitle(raw);
    setTitle(raw.trim() || committedTitle);
    void saver.flush();
  }

  function reloadLatest() {
    saver.discard();
    onReload();
  }

  async function keepMine() {
    if (!editor) return;
    await saver.overwrite({ title: committedTitle, content: editor.getHTML(), pageSettings });
  }

  /** For actions that navigate without a link, such as File > New document. */
  const mayLeave = async () => !saver.atRisk() || (await askToLeave());

  function download(url: string) {
    // Save pending text first so the file matches what is on screen.
    void saver.flush().then(() => window.location.assign(url));
  }
  const downloadMarkdown = () => download(exportUrl);

  async function createAndOpen(body: { title?: string; content?: string }) {
    setActionError(null);
    try {
      const created = await api<DocumentDetail>("/api/documents", { method: "POST", json: body });
      router.push(`/documents/${created.id}`);
    } catch (e) {
      setActionError(errorMessage(e));
    }
  }

  async function makeCopy() {
    setActionError(null);
    if (canEdit && !saver.atRisk()) await saver.flush();
    if (!(await mayLeave())) return;
    try {
      const copied = await api<DocumentDetail>(`/api/documents/${doc.id}/copy`, {
        method: "POST",
      });
      router.push(`/documents/${copied.id}`);
    } catch (e) {
      setActionError(errorMessage(e));
    }
  }

  async function deleteDocument() {
    setDeleting(true);
    setActionError(null);
    try {
      await api(`/api/documents/${doc.id}`, { method: "DELETE" });
      saver.discard(); // nothing left to save to
      router.push("/documents");
    } catch (e) {
      setActionError(errorMessage(e));
      setConfirmingDelete(false);
      setDeleting(false);
    }
  }

  const togglePanel = (next: Exclude<Panel, null>) =>
    setPanel((current) => (current === next ? null : next));

  return (
    <div className="editor-shell flex h-full flex-col">
      <style media="print">{buildPrintPageCss(pageSettings)}</style>
      <div className="print-hide border-b border-zinc-200 bg-white px-3 pt-2 pb-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link
            href="/documents"
            aria-label="All documents"
            title="All documents"
            className="rounded-full px-2 py-1 text-lg text-blue-700 hover:bg-zinc-100"
          >
            ←
          </Link>
          <Title
            value={title}
            saved={committedTitle}
            readOnly={!canEdit}
            onChange={typeTitle}
            onCommit={commitTitle}
          />
          <RoleBadge role={doc.role} />
          {canEdit && <SaveIndicator state={saveState} />}
          <LastEdit
            documentId={doc.id}
            canViewHistory={canEdit}
            currentUserId={currentUser.id}
            updatedAt={saver.serverUpdatedAt()}
            onOpen={() => setPanel("history")}
          />
          <div className="ml-auto flex flex-wrap items-center gap-2 whitespace-nowrap">
            <PresenceAvatars users={presence.active} currentUserId={currentUser.id} />
            <button
              type="button"
              className={button.secondary}
              aria-pressed={panel !== null}
              onClick={() => setPanel((current) => (current ? null : "comments"))}
            >
              {panel ? "Hide panel" : canEdit ? "Comments & history" : "Comments"}
            </button>
            <a
              href={exportUrl}
              download
              // Phones use File > Download instead, to keep the header short.
              className={`${button.secondary} max-sm:hidden`}
              onClick={(e) => {
                e.preventDefault();
                downloadMarkdown();
              }}
            >
              Export .md
            </a>
            {doc.role === "owner" && (
              <button type="button" className={button.primary} onClick={() => setSharing(true)}>
                Share
              </button>
            )}
          </div>
        </div>
        {editor && (
          <EditorMenus
            editor={editor}
            role={viewing ? "viewer" : doc.role}
            onNewDocument={() => {
              void mayLeave().then((leave) => {
                if (leave) void createAndOpen({});
              });
            }}
            onMakeCopy={() => void makeCopy()}
            onDownloadMarkdown={downloadMarkdown}
            onDownloadWord={() => download(`${exportUrl}?format=docx`)}
            onRename={() =>
              setTimeout(() => {
                const input = document.getElementById("document-title") as HTMLInputElement | null;
                input?.focus();
                input?.select();
              }, 0)
            }
            onHistory={() => setPanel("history")}
            onPageSetup={() => setPageSetupOpen(true)}
            onDelete={() => setConfirmingDelete(true)}
            onComment={() => setPanel("comments")}
          />
        )}
        {editor && (
          // Positioned so the table bar can float under the toolbar.
          <div className="relative mt-1">
            <EditorToolbar
              editor={editor}
              disabled={!canEdit || viewing}
              onComment={() => setPanel("comments")}
              zoom={zoom}
              onZoomChange={setZoom}
              mode={canSuggest ? mode : undefined}
              onModeChange={changeMode}
            />
          </div>
        )}
      </div>

      {doc.role !== "owner" && (
        <p
          className={`print-hide border-b px-4 py-1.5 text-sm ${
            canEdit
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-amber-300 bg-amber-50 text-amber-900"
          }`}
        >
          {doc.viaLink
            ? `You have access through a link · ${canEdit ? "You can edit" : "View only"} · Owned by ${doc.owner.name}`
            : canEdit
              ? `You can edit · Shared by ${doc.owner.name}`
              : `View only — shared by ${doc.owner.name}`}
        </p>
      )}
      {mode === "suggesting" && (
        <p className="print-hide border-b border-emerald-200 bg-emerald-50 px-4 py-1.5 text-sm text-emerald-900">
          Suggesting: typed and deleted text is marked for review. Formatting changes are off in
          this mode.
        </p>
      )}
      {saveState.kind === "conflict" && (
        <div
          role="alert"
          className="print-hide flex flex-wrap items-center gap-3 border-b border-amber-400 bg-amber-50 px-4 py-2 text-sm text-amber-950"
        >
          <p className="min-w-60 flex-1">
            <strong className="block">
              {theirChange?.who ?? "Someone else"} edited this document while you were typing.
            </strong>
            {theirChange && <span className="block">Last change: {theirChange.when}.</span>}
            Autosave is paused. Reload latest drops your unsaved changes. Keep my version
            replaces their text and title with what you see here.
          </p>
          <button type="button" className={button.primary} onClick={reloadLatest}>
            Reload latest
          </button>
          <button type="button" className={button.secondary} onClick={keepMine}>
            Keep my version
          </button>
        </div>
      )}
      {saveState.kind === "failed" && (
        <div className="print-hide px-4 py-2">
          <ErrorAlert
            message={`Your latest changes were not saved: ${saveState.message}. Copy anything you need before leaving this page.`}
          />
        </div>
      )}

      {actionError && (
        <div className="print-hide px-4 py-2">
          <ErrorAlert message={actionError} onDismiss={() => setActionError(null)} />
        </div>
      )}

      <div className="editor-body relative flex min-h-0 flex-1">
        <div className="editor-canvas min-w-0 flex-1 overflow-auto bg-[#f1f3f4] px-3 py-5">
          <div
            className="doc-zoom"
            data-zoomed={zoom === 100 ? undefined : true}
            style={{ "--zoom": zoom / 100, "--page-width": `${layout.widthPx}px` } as React.CSSProperties}
          >
            {canEdit && (
              <div className="print-hide mb-2 hidden sm:block">
                <Ruler
                  value={{ left: layout.marginLeft, right: layout.marginRight }}
                  pageWidth={layout.widthPx}
                  onChange={(next) => {
                    setPageSettings((prev) => ({
                      ...prev,
                      marginLeft: next.left,
                      marginRight: next.right,
                    }));
                    saver.queue({
                      pageSettings: { marginLeft: next.left, marginRight: next.right },
                    });
                  }}
                />
              </div>
            )}
            <div className="doc-page" style={pageContainerStyle(pageSettings)}>
              {editor ? (
                <EditorContent editor={editor} />
              ) : (
                <p className="p-12 text-sm text-zinc-500">Loading editor…</p>
              )}
            </div>
          </div>
        </div>
        {/* Kept mounted while closed so quoted comments stay highlighted in the text. */}
        <aside
          aria-label="Document panel"
          className={`print-hide absolute inset-y-0 right-0 z-20 w-80 max-w-full flex-col border-l border-zinc-200 bg-white shadow-lg lg:static lg:shadow-none ${
            panel ? "flex" : "hidden"
          }`}
        >
          <div role="tablist" className="flex border-b border-zinc-200 text-sm">
            <PanelTab label="Comments" active={panel === "comments"} onClick={() => togglePanel("comments")} />
            {canEdit && (
              <PanelTab label="History" active={panel === "history"} onClick={() => togglePanel("history")} />
            )}
            <PanelTab label="Outline" active={panel === "outline"} onClick={() => togglePanel("outline")} />
            <button
              type="button"
              aria-label="Close panel"
              className="ml-auto px-3 text-lg text-zinc-500 hover:bg-zinc-100"
              onClick={() => setPanel(null)}
            >
              ×
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <div className={panel === "comments" ? "h-full" : "hidden"}>
              {editor && isSuggestingEnabled() && (
                <SuggestionList editor={editor} canResolve={canEdit && !viewing} />
              )}
              <CommentsPanel
                documentId={doc.id}
                currentUser={currentUser}
                role={doc.role}
                getSelectedText={getSelectedText}
                editor={editor}
              />
            </div>
            {panel === "history" && canEdit && (
              <HistoryPanel
                documentId={doc.id}
                role={doc.role}
                onRestored={(restored) => {
                  saver.discard();
                  if (collab.active) onReload();
                  else showServerCopy(restored);
                }}
              />
            )}
            {panel === "outline" && <OutlinePanel editor={editor} />}
          </div>
        </aside>
      </div>

      {editor && (
        <div className="print-hide">
          <FindReplaceBar editor={editor} canEdit={canEdit} />
        </div>
      )}

      {editor && <StatusBar editor={editor} />}

      {confirmDialog}

      {confirmingDelete && (
        <Modal title="Delete document?" onClose={() => setConfirmingDelete(false)}>
          <p className="text-sm break-words">
            <strong>{committedTitle}</strong> will be permanently deleted, including for
            everyone it is shared with.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              className={button.secondary}
              onClick={() => setConfirmingDelete(false)}
            >
              Cancel
            </button>
            <button type="button" className={button.danger} disabled={deleting} onClick={deleteDocument}>
              Delete
            </button>
          </div>
        </Modal>
      )}

      {pageSetupOpen && (
        <PageSetupModal
          value={pageSettings}
          onApply={(next) => {
            setPageSetupOpen(false);
            setPageSettings(next);
            saver.queue({ pageSettings: next });
            void saver.flush();
            if (canEdit && !viewing) editor?.view.focus();
          }}
          onClose={() => {
            setPageSetupOpen(false);
            if (canEdit && !viewing) editor?.view.focus();
          }}
        />
      )}

      {sharing && (
        <ShareDialog
          documentId={doc.id}
          title={committedTitle}
          owner={doc.owner}
          shares={shares}
          onChange={setShares}
          generalAccess={generalAccess}
          onAccessChange={setGeneralAccess}
          onClose={() => setSharing(false)}
        />
      )}
    </div>
  );
}

function StatusBar({ editor }: { editor: Editor }) {
  const counts = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      words: e.storage.characterCount.words() as number,
      characters: e.storage.characterCount.characters() as number,
    }),
  });
  return (
    <div className="print-hide flex justify-end gap-4 border-t border-zinc-200 bg-white px-4 py-1 text-xs text-zinc-500">
      <span>{counts.words} words</span>
      <span>{counts.characters} characters</span>
    </div>
  );
}

function PanelTab({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={() => {
        if (!active) onClick();
      }}
      className={`border-b-2 px-4 py-2 font-medium ${
        active ? "border-blue-600 text-blue-700" : "border-transparent text-zinc-600"
      }`}
    >
      {label}
    </button>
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
  const before = useRef(saved); // title when editing started, for Escape

  return (
    <div className="w-80 max-w-full min-w-0">
      <input
        id="document-title"
        aria-label="Document title"
        value={value}
        readOnly={readOnly}
        maxLength={MAX_TITLE_LENGTH}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => {
          before.current = saved;
        }}
        onBlur={(e) => {
          if (!readOnly) onCommit(e.target.value.trim() ? e.target.value : before.current);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            e.currentTarget.value = before.current; // blur reads the DOM value
            e.currentTarget.blur();
          }
        }}
        className={`w-full rounded-md border border-transparent bg-transparent px-2 py-0.5 text-lg font-medium ${
          readOnly ? "" : "hover:border-zinc-300 focus:border-blue-500 focus:bg-white"
        }`}
      />
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const text = {
    idle: "All changes saved",
    saving: "Saving…",
    saved: "All changes saved",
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
