"use client";
import { useEffect, useRef, useState } from "react";
import "@tiptap/extension-image";
import type { Editor } from "@tiptap/react";
import { MAX_IMAGE_BYTES } from "@/lib/types";

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);

export const OPEN_IMAGE_EVENT = "ajaia:open-image";

export function openImageDialog(mode: "upload" | "url" = "upload") {
  window.dispatchEvent(new CustomEvent(OPEN_IMAGE_EVENT, { detail: { mode } }));
}

export function isHttpsImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validateImageFile(file: { name: string; type: string; size: number }): string | null {
  const mime = file.type.toLowerCase();
  const lowerName = file.name.toLowerCase();
  if (mime === "image/svg+xml" || lowerName.endsWith(".svg") || !ALLOWED_IMAGE_TYPES.has(mime)) {
    return "Only PNG, JPEG, GIF, and WebP images are supported (SVG is not allowed).";
  }
  if (file.size <= 0) {
    return "Selected image file is empty.";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "Image must be 1 MB or smaller.";
  }
  return null;
}

export function InsertImageButton({ editor }: { editor: Editor | null }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"upload" | "url">("upload");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onOpen = (e: Event) => {
      if (!editor?.isEditable) return;
      const detail = (e as CustomEvent<{ mode?: "upload" | "url" }>).detail;
      setTab(detail?.mode === "url" ? "url" : "upload");
      setError("");
      setOpen(true);
    };
    window.addEventListener(OPEN_IMAGE_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_IMAGE_EVENT, onOpen);
  }, [editor]);

  function submitUrl(event: React.FormEvent) {
    event.preventDefault();
    const src = url.trim();
    if (!isHttpsImageUrl(src)) {
      setError("Enter a valid HTTPS image URL.");
      return;
    }
    if (!editor || !editor.isEditable) return;
    editor.chain().focus().setImage({ src }).run();
    setUrl("");
    setError("");
    setOpen(false);
  }

  function handleFileChange(file: File | undefined) {
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setError(err);
      return;
    }
    if (!editor || !editor.isEditable) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!/^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=]+$/i.test(dataUrl)) {
        setError("Could not read image as PNG, JPEG, GIF, or WebP.");
        return;
      }
      editor.chain().focus().setImage({ src: dataUrl, alt: file.name }).run();
      setError("");
      setOpen(false);
    };
    reader.onerror = () => setError("Could not read the selected image file.");
    reader.readAsDataURL(file);
  }

  return (
    <>
      <button
        type="button"
        disabled={!editor?.isEditable}
        onClick={() => {
          setError("");
          setOpen(true);
        }}
        className="rounded px-2 py-1 text-sm hover:bg-zinc-100 disabled:opacity-50"
      >
        Insert image
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="image-dialog-title"
            className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
            onKeyDown={(event) => {
              if (event.key === "Escape") setOpen(false);
            }}
          >
            <h2 id="image-dialog-title" className="font-semibold">
              Insert image
            </h2>
            <div className="mt-3 flex gap-2 border-b border-zinc-200 pb-2 text-sm">
              <button
                type="button"
                onClick={() => {
                  setTab("upload");
                  setError("");
                }}
                className={`rounded px-2.5 py-1 font-medium ${
                  tab === "upload" ? "bg-blue-50 text-blue-700" : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                Upload from computer
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("url");
                  setError("");
                }}
                className={`rounded px-2.5 py-1 font-medium ${
                  tab === "url" ? "bg-blue-50 text-blue-700" : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                By URL
              </button>
            </div>

            {tab === "upload" ? (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-zinc-600">
                  Supported: PNG, JPEG, GIF, WebP (max 1 MB). SVG is not supported.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  aria-label="Upload image from computer"
                  accept="image/png,image/jpeg,image/gif,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    handleFileChange(file);
                  }}
                  className="hidden"
                />
                {/* The native picker button is hidden behind this one. */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-3 py-5 text-sm font-medium text-blue-700 hover:border-blue-500 hover:bg-blue-50"
                >
                  Choose an image
                </button>
                {error && (
                  <p role="alert" className="text-sm text-red-700">
                    {error}
                  </p>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded border px-3 py-1.5 text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitUrl} className="mt-4 space-y-3">
                <label className="block text-sm">
                  HTTPS image URL
                  <input
                    autoFocus
                    type="url"
                    value={url}
                    onChange={(event) => {
                      setUrl(event.target.value);
                      setError("");
                    }}
                    placeholder="https://example.com/image.png"
                    className="mt-1 block w-full rounded border border-zinc-300 px-3 py-2"
                  />
                </label>
                {error && (
                  <p role="alert" className="text-sm text-red-700">
                    {error}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded border px-3 py-1.5 text-sm"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="rounded bg-blue-700 px-3 py-1.5 text-sm text-white">
                    Insert
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
