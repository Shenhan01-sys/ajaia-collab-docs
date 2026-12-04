import type { Mark } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/react";

export type CaseMode = "lower" | "upper" | "title";

/** Transforms text casing for lowercase, UPPERCASE, or Title Case. */
export function transformCase(text: string, mode: CaseMode): string {
  if (mode === "lower") return text.toLocaleLowerCase();
  if (mode === "upper") return text.toLocaleUpperCase();
  return text
    .toLocaleLowerCase()
    .replace(/(^|[\s\-/("“'‘]+)(\p{L})/gu, (_whole, sep: string, letter: string) => {
      return `${sep}${letter.toLocaleUpperCase()}`;
    });
}

/** Applies case transformation to the current selection while preserving inline marks. */
export function applyCaseTransform(editor: Editor, mode: CaseMode): boolean {
  const { from, to, empty } = editor.state.selection;
  if (empty) return false;
  const edits: Array<{ from: number; to: number; text: string; marks: readonly Mark[] }> = [];
  editor.state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText || !node.text) return true;
    const start = Math.max(from, pos);
    const end = Math.min(to, pos + node.nodeSize);
    if (start >= end) return false;
    const slice = node.text.slice(start - pos, end - pos);
    const next = transformCase(slice, mode);
    if (next !== slice) {
      edits.push({ from: start, to: end, text: next, marks: node.marks });
    }
    return false;
  });
  if (edits.length === 0) return false;
  editor.view.focus();
  return editor
    .chain()
    .focus()
    .command(({ tr, state }) => {
      for (let i = edits.length - 1; i >= 0; i--) {
        const edit = edits[i];
        tr.replaceWith(edit.from, edit.to, state.schema.text(edit.text, edit.marks));
      }
      return true;
    })
    .run();
}

/** Formats today's date in the user's locale (medium date style). */
export function formatTodayDate(date = new Date(), locale?: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}
