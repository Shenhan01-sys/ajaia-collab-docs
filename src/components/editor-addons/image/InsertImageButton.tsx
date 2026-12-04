"use client";
import { useState } from "react";
import "@tiptap/extension-image";
import type { Editor } from "@tiptap/react";

export function isHttpsImageUrl(value: string): boolean {
  try { const url = new URL(value); return url.protocol === "https:" && !!url.hostname && !url.username && !url.password; } catch { return false; }
}

export function InsertImageButton({ editor }: { editor: Editor | null }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  function submit(event: React.FormEvent) {
    event.preventDefault();
    const src = url.trim();
    if (!isHttpsImageUrl(src)) { setError("Enter a valid HTTPS image URL."); return; }
    if (!editor || !editor.isEditable) return;
    editor.chain().focus().setImage({ src }).run();
    setUrl(""); setError(""); setOpen(false);
  }
  return <><button type="button" disabled={!editor?.isEditable} onClick={() => setOpen(true)} className="rounded px-2 py-1 text-sm hover:bg-zinc-100 disabled:opacity-50">Insert image</button>
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation"><form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="image-url-title" className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl" onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}>
      <h2 id="image-url-title" className="font-semibold">Image URL</h2><label className="mt-3 block text-sm">HTTPS image URL<input autoFocus type="url" value={url} onChange={event => { setUrl(event.target.value); setError(""); }} placeholder="https://example.com/image.png" className="mt-1 block w-full rounded border border-zinc-300 px-3 py-2" /></label>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}<div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="rounded border px-3 py-1.5 text-sm">Cancel</button><button type="submit" className="rounded bg-blue-700 px-3 py-1.5 text-sm text-white">Insert</button></div>
    </form></div>}</>;
}
