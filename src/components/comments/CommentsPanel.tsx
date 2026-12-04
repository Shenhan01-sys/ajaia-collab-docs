"use client";
import { useCallback, useEffect, useState } from "react";
import { MAX_COMMENT_LENGTH, type CommentEntry, type Role, type User } from "@/lib/types";
import type { Editor } from "@tiptap/react";
import { COMMENT_ANCHOR_EVENT, scrollToCommentAnchor, setCommentAnchors } from "./CommentAnchors";

export interface CommentsPanelProps {
  documentId: string;
  currentUser: User;
  role: Role;
  getSelectedText: () => string;
  editor?: Editor | null;
}

function relativeTime(date: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 1000));
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export default function CommentsPanel({ documentId, currentUser, role, getSelectedText, editor }: CommentsPanelProps) {
  const [comments, setComments] = useState<CommentEntry[]>([]);
  const [body, setBody] = useState("");
  const [quote, setQuote] = useState("");
  const [error, setError] = useState("");
  const [showResolved, setShowResolved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const endpoint = `/api/documents/${encodeURIComponent(documentId)}/comments`;

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      if (!response.ok) throw new Error((await response.json()).error || "Could not load comments");
      setComments(await response.json());
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load comments"); }
  }, [endpoint]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void refresh(); }, 0);
    const interval = window.setInterval(() => { void refresh(); }, 10_000);
    return () => { window.clearTimeout(timer); window.clearInterval(interval); };
  }, [refresh]);

  useEffect(() => {
    if (editor && !editor.isDestroyed) setCommentAnchors(editor, comments);
  }, [editor, comments]);

  useEffect(() => {
    if (!editor) return;
    const onAnchor = (event: Event) => {
      if (!(event instanceof CustomEvent) || !(event.target instanceof Node) || !editor.view.dom.contains(event.target)) return;
      const id = event.detail?.id;
      if (typeof id !== "string") return;
      setActiveId(id);
      window.setTimeout(() => document.getElementById(`comment-${id}`)?.scrollIntoView({ block: "nearest" }), 0);
    };
    document.addEventListener(COMMENT_ANCHOR_EVENT, onAnchor);
    return () => document.removeEventListener(COMMENT_ANCHOR_EVENT, onAnchor);
  }, [editor]);

  function captureSelection() {
    const selected = getSelectedText().trim();
    if (selected) setQuote(selected.slice(0, 500));
  }

  async function mutate(url: string, method: string, payload?: object) {
    setBusy(true);
    try {
      const response = await fetch(url, { method, headers: payload ? { "Content-Type": "application/json" } : undefined, body: payload ? JSON.stringify(payload) : undefined });
      if (!response.ok) throw new Error((await response.json()).error || "Could not update comment");
      await refresh();
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update comment"); return false; }
    finally { setBusy(false); }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    if (await mutate(endpoint, "POST", { body, quote })) { setBody(""); setQuote(""); }
  }

  return <section className="flex h-full flex-col gap-4 p-4" aria-label="Comments">
    <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Comments</h2>
      <label className="flex items-center gap-1 text-xs text-gray-600"><input type="checkbox" checked={showResolved} onChange={e => setShowResolved(e.target.checked)} /> Show resolved</label>
    </div>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <div className="flex-1 space-y-4 overflow-auto" aria-live="polite">
      {comments.filter(comment => showResolved || !comment.resolved).map(comment => <article id={`comment-${comment.id}`} key={comment.id} onClick={(event) => { if (!(event.target as Element).closest("button, select, input")) { setActiveId(comment.id); if (editor && !editor.isDestroyed) scrollToCommentAnchor(editor, comment.id); } }} className={`rounded-lg border p-3 text-sm ${activeId === comment.id ? "border-amber-500 bg-amber-50" : "border-gray-200"}`}>
        <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-800">{comment.author.name.split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase()}</span>
          <div><div className="font-medium">{comment.author.name}</div><time dateTime={comment.createdAt} className="text-xs text-gray-500">{relativeTime(comment.createdAt)}</time></div>
          {comment.resolved && <span className="ml-auto text-xs text-gray-500">Resolved</span>}
        </div>
        {comment.quote && <button type="button" className="mt-2 block w-full border-l-2 border-gray-300 bg-gray-100 p-2 text-left text-gray-600 hover:bg-gray-200" onClick={() => { setActiveId(comment.id); if (editor && !editor.isDestroyed) scrollToCommentAnchor(editor, comment.id); }} aria-label={`Go to quoted text: ${comment.quote}`}><blockquote>{comment.quote}</blockquote></button>}
        <p className="mt-2 whitespace-pre-wrap break-words">{comment.body}</p>
        <div className="mt-2 flex gap-3 text-xs text-indigo-700">
          {(role !== "viewer" || comment.author.id === currentUser.id) && <button disabled={busy} onClick={() => void mutate(`${endpoint}/${encodeURIComponent(comment.id)}`, "PATCH", { resolved: !comment.resolved })}>{comment.resolved ? "Reopen" : "Resolve"}</button>}
          {(role === "owner" || comment.author.id === currentUser.id) && <button disabled={busy} onClick={() => void mutate(`${endpoint}/${encodeURIComponent(comment.id)}`, "DELETE")}>Delete</button>}
        </div>
      </article>)}
    </div>
    <form onSubmit={submit} className="space-y-2" onMouseDown={captureSelection}>
      {quote && <blockquote className="border-l-2 border-gray-300 bg-gray-100 p-2 text-sm text-gray-600">{quote} <button type="button" onClick={() => setQuote("")} aria-label="Remove quote">×</button></blockquote>}
      <textarea aria-label="Add a comment" placeholder="Add a comment" value={body} onChange={e => setBody(e.target.value)} maxLength={MAX_COMMENT_LENGTH} className="w-full rounded border border-gray-300 p-2 text-sm" rows={3} />
      <button type="submit" disabled={busy || !body.trim()} className="rounded bg-indigo-700 px-3 py-1.5 text-sm text-white disabled:opacity-50">Comment</button>
    </form>
  </section>;
}
