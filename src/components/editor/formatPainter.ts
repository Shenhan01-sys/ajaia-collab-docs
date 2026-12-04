import type { Mark } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";

/** Inline formatting mark names copied and replaced by the Paint format tool. */
export const FORMAT_MARK_NAMES = new Set([
  "bold",
  "italic",
  "underline",
  "strike",
  "superscript",
  "subscript",
  "highlight",
  "textStyle",
]);

/**
 * Captures inline formatting marks at the current selection.
 * For a range selection, reads marks from the first text node inside [from, to]
 * so selecting a formatted word after unformatted text still captures its style.
 */
export function captureFormatMarks(state: EditorState): Mark[] {
  const { selection, doc, storedMarks } = state;
  if (selection.empty) {
    const active = storedMarks ?? selection.$from.marks();
    return active.filter((m) => FORMAT_MARK_NAMES.has(m.type.name));
  }
  let found: Mark[] | null = null;
  doc.nodesBetween(selection.from, selection.to, (node) => {
    if (found) return false;
    if (node.isText) {
      found = node.marks.filter((m) => FORMAT_MARK_NAMES.has(m.type.name));
      return false;
    }
    return true;
  });
  return found ?? [];
}

/** Replaces inline formatting marks in [from, to] with the captured marks. */
export function applyFormatMarks(
  tr: Transaction,
  state: EditorState,
  from: number,
  to: number,
  marks: Mark[],
): Transaction {
  if (from >= to) return tr;
  for (const name of FORMAT_MARK_NAMES) {
    const type = state.schema.marks[name];
    if (type) tr.removeMark(from, to, type);
  }
  for (const mark of marks) {
    if (FORMAT_MARK_NAMES.has(mark.type.name)) {
      tr.addMark(from, to, mark);
    }
  }
  return tr;
}
