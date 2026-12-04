"use client";

// Floating find and replace bar. Owns its open state and the keyboard shortcuts
// (Ctrl/⌘+F find, Ctrl+H replace); a menu item opens it with openFindReplace().
import { useEditorState, type Editor } from "@tiptap/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { findKey } from "./findReplace";

const OPEN_EVENT = "ajaia:find-replace";

/** Opens the bar from anywhere (for example from the Edit menu). */
export function openFindReplace(replace = false) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { replace } }));
}

const iconButton =
  "rounded px-2 py-1 text-sm text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40";

export function FindReplaceBar({ editor, canEdit }: { editor: Editor; canEdit: boolean }) {
  const [open, setOpen] = useState(false);
  const [showReplace, setShowReplace] = useState(false);
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [status, setStatus] = useState("");
  const findInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);

  const found = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const s = findKey.getState(e.state);
      return { count: s?.matches.length ?? 0, index: s?.index ?? 0 };
    },
  });

  const run = useCallback(
    (q: string, cs: boolean) => {
      editor.commands.setFind(q, cs);
      setStatus("");
    },
    [editor],
  );

  const openBar = useCallback(
    (withReplace: boolean) => {
      const { from, to } = editor.state.selection;
      const selected = from !== to ? editor.state.doc.textBetween(from, to, " ") : "";
      setOpen(true);
      setShowReplace(withReplace && canEdit);
      if (selected && selected.length <= 200 && !selected.includes("\n")) {
        setQuery(selected);
        editor.commands.setFind(selected, caseSensitive);
      } else if (query) {
        editor.commands.setFind(query, caseSensitive);
      }
      // The input exists after this render.
      setTimeout(() => {
        const input = withReplace && canEdit && selected ? replaceInput.current : findInput.current;
        input?.focus();
        input?.select();
      }, 0);
    },
    [editor, canEdit, caseSensitive, query],
  );

  const closeBar = useCallback(() => {
    setOpen(false);
    setStatus("");
    editor.commands.clearFind();
    if (canEdit) editor.commands.focus();
  }, [editor, canEdit]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && key === "f") {
        e.preventDefault();
        openBar(false);
      } else if (e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && key === "h") {
        e.preventDefault();
        openBar(true);
      }
    }
    function onOpen(e: Event) {
      openBar(Boolean((e as CustomEvent<{ replace?: boolean }>).detail?.replace));
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, [openBar]);

  // Leaving the page or reusing the component for another editor must not leave highlights behind.
  useEffect(() => {
    return () => {
      if (!editor.isDestroyed) editor.commands.clearFind();
    };
  }, [editor]);

  if (!open) return null;

  const hasQuery = query.length > 0;
  const label = !hasQuery ? "" : found.count === 0 ? "No results" : `${found.index + 1} of ${found.count}`;

  function onFindKey(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) editor.commands.findPrevious();
      else editor.commands.findNext();
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeBar();
    }
  }

  function onReplaceKey(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      replaceOne();
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeBar();
    }
  }

  function replaceOne() {
    if (!canEdit || found.count === 0) return;
    editor.commands.replaceCurrent(replacement);
    setStatus("");
  }

  function replaceEvery() {
    if (!canEdit || found.count === 0) return;
    const n = found.count;
    editor.commands.replaceAll(replacement);
    setStatus(`Replaced ${n} ${n === 1 ? "match" : "matches"}`);
  }

  return (
    <div
      role="search"
      aria-label="Find and replace"
      className="fixed right-6 top-44 z-40 w-[22rem] max-w-[calc(100vw-2rem)] rounded-lg border border-zinc-300 bg-white p-2 text-sm shadow-lg"
    >
      <div className="flex items-center gap-1">
        {canEdit && (
          <button
            type="button"
            className={iconButton}
            aria-label={showReplace ? "Hide replace" : "Show replace"}
            aria-expanded={showReplace}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setShowReplace((v) => !v)}
          >
            {showReplace ? "▾" : "▸"}
          </button>
        )}
        <input
          ref={findInput}
          type="text"
          value={query}
          placeholder="Find"
          aria-label="Find"
          onChange={(e) => {
            setQuery(e.target.value);
            run(e.target.value, caseSensitive);
          }}
          onKeyDown={onFindKey}
          className="min-w-0 flex-1 rounded border border-zinc-300 px-2 py-1 outline-none focus:border-blue-500"
        />
        <span className="w-16 shrink-0 text-center text-xs text-zinc-500" aria-live="polite">
          {label}
        </span>
        <button
          type="button"
          className={`${iconButton} ${caseSensitive ? "bg-blue-100 font-semibold text-blue-800" : ""}`}
          aria-label="Match case"
          aria-pressed={caseSensitive}
          title="Match case"
          onClick={() => {
            const next = !caseSensitive;
            setCaseSensitive(next);
            run(query, next);
          }}
        >
          Aa
        </button>
        <button
          type="button"
          className={iconButton}
          aria-label="Previous match"
          title="Previous match (Shift+Enter)"
          disabled={found.count === 0}
          onClick={() => editor.commands.findPrevious()}
        >
          ↑
        </button>
        <button
          type="button"
          className={iconButton}
          aria-label="Next match"
          title="Next match (Enter)"
          disabled={found.count === 0}
          onClick={() => editor.commands.findNext()}
        >
          ↓
        </button>
        <button type="button" className={iconButton} aria-label="Close find and replace" onClick={closeBar}>
          ✕
        </button>
      </div>

      {canEdit && showReplace && (
        <div className="mt-2 flex items-center gap-1 pl-8">
          <input
            ref={replaceInput}
            type="text"
            value={replacement}
            placeholder="Replace with"
            aria-label="Replace with"
            onChange={(e) => setReplacement(e.target.value)}
            onKeyDown={onReplaceKey}
            className="min-w-0 flex-1 rounded border border-zinc-300 px-2 py-1 outline-none focus:border-blue-500"
          />
          <button
            type="button"
            className="rounded border border-zinc-300 px-2 py-1 text-xs font-medium hover:bg-zinc-50 disabled:opacity-40"
            disabled={found.count === 0}
            onClick={replaceOne}
          >
            Replace
          </button>
          <button
            type="button"
            className="rounded border border-zinc-300 px-2 py-1 text-xs font-medium hover:bg-zinc-50 disabled:opacity-40"
            disabled={found.count === 0}
            onClick={replaceEvery}
          >
            Replace all
          </button>
        </div>
      )}
      {status && (
        <p className="mt-1 pl-8 text-xs text-zinc-600" role="status">
          {status}
        </p>
      )}
    </div>
  );
}
