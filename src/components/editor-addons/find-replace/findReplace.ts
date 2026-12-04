// Find and replace for the editor, as a ProseMirror plugin plus a TipTap
// extension. Matches are decorations only: the document HTML is never touched
// until the user replaces something, so viewers can search too.
import { Extension } from "@tiptap/core";
import { TextSelection, Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";

export interface FindMatch {
  from: number;
  to: number;
}

export interface FindState {
  query: string;
  caseSensitive: boolean;
  matches: FindMatch[];
  /** Index of the current match in `matches`. */
  index: number;
  /** Bumped when the current match should be scrolled into view. */
  scrollTick: number;
}

export const MAX_MATCHES = 5000;

export const findKey = new PluginKey<FindState>("findReplace");

const EMPTY: FindState = { query: "", caseSensitive: false, matches: [], index: 0, scrollTick: 0 };

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * All non-overlapping matches of `query` in the document. Each text block is
 * searched on its own, so a match can span bold/italic/link boundaries but never
 * a paragraph break. Inline nodes that are not text (hard breaks) count as one
 * character that never matches.
 */
export function findMatches(doc: PMNode, query: string, caseSensitive: boolean): FindMatch[] {
  if (!query) return [];
  const re = new RegExp(escapeRegExp(query), caseSensitive ? "g" : "gi");
  const matches: FindMatch[] = [];
  doc.descendants((node, pos) => {
    if (matches.length >= MAX_MATCHES) return false;
    if (!node.isTextblock) return true;
    const text = node.textBetween(0, node.content.size, undefined, "￼");
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      // pos + 1 is the start of the block's content, and one char of text is one position.
      matches.push({ from: pos + 1 + m.index, to: pos + 1 + m.index + m[0].length });
      if (matches.length >= MAX_MATCHES) break;
    }
    return false;
  });
  return matches;
}

function clamp(index: number, length: number): number {
  if (length === 0) return 0;
  return Math.min(Math.max(index, 0), length - 1);
}

interface FindMeta {
  query?: string;
  caseSensitive?: boolean;
  index?: number;
  scroll?: boolean;
}

/** Scrolls the nearest scrollable ancestor (or the window) so that `pos` is visible. */
function scrollPosIntoView(view: EditorView, pos: number) {
  let coords: { top: number; bottom: number };
  try {
    coords = view.coordsAtPos(pos);
  } catch {
    return;
  }
  let el: HTMLElement | null = view.dom.parentElement;
  while (el && el !== document.body) {
    const overflowY = getComputedStyle(el).overflowY;
    if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight) break;
    el = el.parentElement;
  }
  const margin = 80;
  if (el && el !== document.body) {
    const rect = el.getBoundingClientRect();
    if (coords.top < rect.top + margin || coords.bottom > rect.bottom - margin) {
      el.scrollTop += coords.top - (rect.top + rect.height / 3);
    }
  } else if (coords.top < margin || coords.bottom > window.innerHeight - margin) {
    window.scrollBy(0, coords.top - window.innerHeight / 3);
  }
}

export function createFindPlugin(): Plugin<FindState> {
  return new Plugin<FindState>({
    key: findKey,
    state: {
      init: () => EMPTY,
      apply(tr, prev) {
        const meta = tr.getMeta(findKey) as FindMeta | undefined;
        if (!meta && !tr.docChanged) return prev;
        const query = meta?.query ?? prev.query;
        const caseSensitive = meta?.caseSensitive ?? prev.caseSensitive;
        const matches = findMatches(tr.doc, query, caseSensitive);
        let index = meta?.index;
        if (index === undefined) {
          // Keep the current match when text before it changes.
          const current = prev.matches[prev.index];
          const mapped = current ? tr.mapping.map(current.from) : 0;
          const found = matches.findIndex((m) => m.from >= mapped);
          index = found === -1 ? 0 : found;
        }
        return {
          query,
          caseSensitive,
          matches,
          index: clamp(index, matches.length),
          scrollTick: prev.scrollTick + (meta?.scroll ? 1 : 0),
        };
      },
    },
    view() {
      return {
        update(view, prevState) {
          const now = findKey.getState(view.state);
          const before = findKey.getState(prevState);
          if (!now || !before || now.scrollTick === before.scrollTick) return;
          const match = now.matches[now.index];
          if (match) scrollPosIntoView(view, match.from);
        },
      };
    },
    props: {
      decorations(state) {
        const s = findKey.getState(state);
        if (!s || s.matches.length === 0) return null;
        return DecorationSet.create(
          state.doc,
          s.matches.map((m, i) =>
            Decoration.inline(m.from, m.to, {
              class: i === s.index ? "find-match find-match-current" : "find-match",
              // Inline style so no global stylesheet change is needed.
              style:
                i === s.index
                  ? "background-color: #fb923c; border-radius: 2px;"
                  : "background-color: #fde68a; border-radius: 2px;",
            }),
          ),
        );
      },
    },
  });
}

// ---------- commands on a transaction (usable without a browser, so they are testable) ----------

function selectMatch(tr: Transaction, match: FindMatch | undefined) {
  if (!match) return;
  tr.setSelection(TextSelection.create(tr.doc, match.from, match.to));
}

/** Sets the search and jumps to the first match at or after the cursor. */
export function applySearch(tr: Transaction, state: EditorState, query: string, caseSensitive: boolean) {
  const matches = findMatches(tr.doc, query, caseSensitive);
  const from = state.selection.from;
  const found = matches.findIndex((m) => m.from >= from);
  const index = found === -1 ? 0 : found;
  tr.setMeta(findKey, { query, caseSensitive, index, scroll: true } satisfies FindMeta);
  selectMatch(tr, matches[index]);
  return matches.length;
}

/** Moves to the next (delta 1) or previous (delta -1) match, wrapping around. */
export function applyStep(tr: Transaction, state: EditorState, delta: 1 | -1): boolean {
  const s = findKey.getState(state);
  if (!s || s.matches.length === 0) return false;
  const index = (s.index + delta + s.matches.length) % s.matches.length;
  tr.setMeta(findKey, { index, scroll: true } satisfies FindMeta);
  selectMatch(tr, s.matches[index]);
  return true;
}

/** Replaces the current match and moves on to the next one. */
export function applyReplaceCurrent(tr: Transaction, state: EditorState, replacement: string): boolean {
  const s = findKey.getState(state);
  const match = s?.matches[s.index];
  if (!s || !match) return false;
  tr.insertText(replacement, match.from, match.to);
  // Continue after the inserted text, so a replacement that contains the query is not matched again.
  const after = findMatches(tr.doc, s.query, s.caseSensitive);
  const resume = match.from + replacement.length;
  const found = after.findIndex((m) => m.from >= resume);
  const index = found === -1 ? 0 : found;
  tr.setMeta(findKey, { index, scroll: true } satisfies FindMeta);
  selectMatch(tr, after[index]);
  return true;
}

/** Replaces every match in one transaction (one undo step). Returns how many. */
export function applyReplaceAll(tr: Transaction, state: EditorState, replacement: string): number {
  const s = findKey.getState(state);
  if (!s || s.matches.length === 0) return 0;
  // From the end, so earlier positions stay valid.
  for (let i = s.matches.length - 1; i >= 0; i--) {
    tr.insertText(replacement, s.matches[i].from, s.matches[i].to);
  }
  tr.setMeta(findKey, { index: 0 } satisfies FindMeta);
  return s.matches.length;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    findReplace: {
      /** Highlight every match of `query` and jump to the first one after the cursor. */
      setFind: (query: string, caseSensitive?: boolean) => ReturnType;
      findNext: () => ReturnType;
      findPrevious: () => ReturnType;
      /** Needs an editable editor. */
      replaceCurrent: (replacement: string) => ReturnType;
      /** Needs an editable editor. */
      replaceAll: (replacement: string) => ReturnType;
      clearFind: () => ReturnType;
    };
  }
}

export const FindReplace = Extension.create({
  name: "findReplace",

  addProseMirrorPlugins() {
    return [createFindPlugin()];
  },

  addCommands() {
    return {
      setFind:
        (query, caseSensitive) =>
        ({ tr, state, dispatch }) => {
          if (dispatch) {
            const cs = caseSensitive ?? findKey.getState(state)?.caseSensitive ?? false;
            applySearch(tr, state, query, cs);
          }
          return true;
        },
      findNext:
        () =>
        ({ tr, state, dispatch }) => (dispatch ? applyStep(tr, state, 1) : true),
      findPrevious:
        () =>
        ({ tr, state, dispatch }) => (dispatch ? applyStep(tr, state, -1) : true),
      replaceCurrent:
        (replacement) =>
        ({ tr, state, dispatch, editor }) => {
          if (!editor.isEditable) return false;
          return dispatch ? applyReplaceCurrent(tr, state, replacement) : true;
        },
      replaceAll:
        (replacement) =>
        ({ tr, state, dispatch, editor }) => {
          if (!editor.isEditable) return false;
          return dispatch ? applyReplaceAll(tr, state, replacement) > 0 : true;
        },
      clearFind:
        () =>
        ({ tr, dispatch }) => {
          if (dispatch) tr.setMeta(findKey, { query: "", index: 0 } satisfies FindMeta);
          return true;
        },
    };
  },
});
