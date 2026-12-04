// Suggesting mode: typed text is marked as a suggested insertion, and deleted
// text stays in place marked as a suggested deletion, until someone accepts or
// rejects it. Only text changes are tracked, so other changes are refused while
// suggesting.
import { Extension, Mark, mergeAttributes } from "@tiptap/core";
import { Fragment, type Node as PMNode, type Schema } from "@tiptap/pm/model";
import { Plugin, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Mapping, ReplaceStep } from "@tiptap/pm/transform";

/** Off unless the build sets NEXT_PUBLIC_SUGGESTING=1. */
export const isSuggestingEnabled = () => process.env.NEXT_PUBLIC_SUGGESTING === "1";

export interface SuggestionAuthor {
  id: string;
  name: string;
}

const INSERT = "suggestionInsert";
const DELETE = "suggestionDelete";
/** Marks our own transactions, which must not be tracked again. */
const SKIP = "suggestionSkip";

const dataAttribute = (name: string) => ({
  default: null,
  parseHTML: (element: HTMLElement) => element.getAttribute(name),
  renderHTML: (attributes: Record<string, unknown>) => {
    const key = { "data-suggestion-id": "id", "data-author": "author", "data-author-name": "authorName" }[
      name
    ] as string;
    return attributes[key] ? { [name]: attributes[key] as string } : {};
  },
});

function suggestionMark(name: string, kind: "insert" | "delete") {
  return Mark.create({
    name,
    inclusive: false,
    addAttributes: () => ({
      id: dataAttribute("data-suggestion-id"),
      author: dataAttribute("data-author"),
      authorName: dataAttribute("data-author-name"),
    }),
    parseHTML: () => [{ tag: `span[data-suggest="${kind}"]` }],
    renderHTML: ({ HTMLAttributes }) => [
      "span",
      mergeAttributes(HTMLAttributes, { "data-suggest": kind }),
      0,
    ],
  });
}

/** Part of the schema even when the mode is off, so suggestions are never lost. */
export const SuggestionInsert = suggestionMark(INSERT, "insert");
export const SuggestionDelete = suggestionMark(DELETE, "delete");

const isUserEdit = (tr: Transaction) =>
  tr.docChanged &&
  !tr.getMeta(SKIP) &&
  !tr.getMeta("history$") && // undo and redo
  !tr.getMeta("y-sync$") && // other people, when co-editing
  tr.getMeta("addToHistory") !== false;

function hasContent(doc: PMNode, from: number, to: number): boolean {
  let found = false;
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.isText || (node.isLeaf && pos >= from && pos + node.nodeSize <= to)) found = true;
    return !found;
  });
  return found;
}

const insideOneBlock = (doc: PMNode, from: number, to: number) => {
  const $from = doc.resolve(from);
  return $from.parent.inlineContent && $from.sameParent(doc.resolve(to));
};

/** Refuses what cannot be tracked: formatting, structure and multi-block deletions. */
export function canSuggest(tr: Transaction): boolean {
  if (!isUserEdit(tr)) return true;
  return tr.steps.every((step, i) => {
    if (!(step instanceof ReplaceStep)) return false;
    const doc = tr.docs[i];
    const { from, to } = step;
    return from === to || insideOneBlock(doc, from, to) || !hasContent(doc, from, to);
  });
}

/** Turns the user's replacements into suggestions. Returns null if there are none. */
export function trackChanges(
  transactions: readonly Transaction[],
  oldState: EditorState,
  newState: EditorState,
  author: SuggestionAuthor,
): Transaction | null {
  const schema: Schema = newState.schema;
  const insertType = schema.marks[INSERT];
  const deleteType = schema.marks[DELETE];
  const out = newState.tr.setMeta(SKIP, true);

  transactions.forEach((tr, k) => {
    if (!isUserEdit(tr)) return;
    tr.steps.forEach((step, i) => {
      if (!(step instanceof ReplaceStep)) return;
      // From "right after this step" to the document being built.
      const later = new Mapping();
      later.appendMapping(tr.mapping.slice(i + 1));
      for (const next of transactions.slice(k + 1)) later.appendMapping(next.mapping);
      const map = (pos: number, assoc: number) => out.mapping.map(later.map(pos, assoc), assoc);

      const start = map(step.from, -1);
      const end = map(step.from + step.slice.size, 1);

      const removed: PMNode[] = [];
      const before = tr.docs[i];
      if (step.to > step.from && insideOneBlock(before, step.from, step.to)) {
        before.slice(step.from, step.to).content.forEach((node) => {
          // Taking back your own suggested text really removes it.
          const mine = node.marks.some((m) => m.type === insertType && m.attrs.author === author.id);
          if (!mine) removed.push(node);
        });
      }
      const inserted = end > start && hasContent(out.doc, start, end);
      if (!inserted && removed.length === 0) return;

      // Continue the neighbouring suggestion, so a typed word is one suggestion.
      const neighbour = [
        out.doc.resolve(start).nodeBefore,
        out.doc.resolve(end).nodeAfter,
      ]
        .flatMap((node) => node?.marks ?? [])
        .find((m) => (m.type === insertType || m.type === deleteType) && m.attrs.author === author.id);
      const attrs = {
        id: neighbour?.attrs.id ?? `s-${Math.random().toString(36).slice(2, 10)}`,
        author: author.id,
        authorName: author.name,
      };

      if (inserted) {
        out.removeMark(start, end, deleteType).addMark(start, end, insertType.create(attrs));
      }
      if (removed.length === 0) return;
      const mark = deleteType.create(attrs);
      const kept = removed.map((node) =>
        node.marks.some((m) => m.type === deleteType) ? node : node.mark(mark.addToSet(node.marks)),
      );
      // Forward delete leaves the cursor after the struck text, Backspace before it.
      const forward = oldState.selection.empty && oldState.selection.from === step.from;
      out.insert(start, Fragment.from(kept));
      if (step.slice.size === 0 && !forward) {
        out.setSelection(TextSelection.create(out.doc, start));
      }
    });
  });

  return out.docChanged ? out : null;
}

export interface Suggestion {
  id: string;
  authorName: string;
  inserted: string;
  deleted: string;
}

export function listSuggestions(doc: PMNode): Suggestion[] {
  const found = new Map<string, Suggestion>();
  doc.descendants((node) => {
    for (const mark of node.marks) {
      if (mark.type.name !== INSERT && mark.type.name !== DELETE) continue;
      const id = String(mark.attrs.id);
      const item =
        found.get(id) ??
        { id, authorName: String(mark.attrs.authorName ?? "Someone"), inserted: "", deleted: "" };
      item[mark.type.name === INSERT ? "inserted" : "deleted"] += node.textContent || "▯";
      found.set(id, item);
    }
  });
  return [...found.values()];
}

/** Accept keeps insertions and removes deletions; reject does the opposite. */
export function resolveSuggestion(state: EditorState, id: string, accept: boolean): Transaction {
  const ranges: { from: number; to: number; remove: boolean; type: string }[] = [];
  state.doc.descendants((node, pos) => {
    for (const mark of node.marks) {
      const type = mark.type.name;
      if ((type !== INSERT && type !== DELETE) || mark.attrs.id !== id) continue;
      ranges.push({ from: pos, to: pos + node.nodeSize, remove: accept === (type === DELETE), type });
    }
  });
  const tr = state.tr.setMeta(SKIP, true);
  // Back to front, so earlier positions stay valid.
  for (const range of ranges.reverse()) {
    if (range.remove) tr.delete(range.from, range.to);
    else tr.removeMark(range.from, range.to, state.schema.marks[range.type]);
  }
  return tr;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    suggesting: { setSuggesting: (active: boolean) => ReturnType };
  }
}

/** Switched on and off with the setSuggesting command. */
export const Suggesting = Extension.create<{ author: SuggestionAuthor }, { active: boolean }>({
  name: "suggesting",
  addStorage: () => ({ active: false }),
  addCommands() {
    return {
      setSuggesting: (active: boolean) => () => {
        this.storage.active = active;
        return true;
      },
    };
  },
  addProseMirrorPlugins() {
    const storage = this.storage;
    const { author } = this.options;
    return [
      new Plugin({
        filterTransaction: (tr) => !storage.active || canSuggest(tr),
        appendTransaction: (transactions, oldState, newState) =>
          storage.active ? trackChanges(transactions, oldState, newState, author) : null,
      }),
    ];
  },
});
