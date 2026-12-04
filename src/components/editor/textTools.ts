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

/**
 * Inserts a numbered superscript footnote marker at the caret and appends the
 * note to a trailing "Footnotes" ordered list using standard schema nodes.
 */
export function insertFootnote(editor: Editor, noteText: string): number {
  const clean = noteText.trim();
  if (!clean) return 0;

  const { state } = editor;
  const { doc } = state;
  let endIndex = doc.childCount;
  let trailingEmptySize = 0;
  if (endIndex >= 1) {
    const tail = doc.child(endIndex - 1);
    if (tail.type.name === "paragraph" && tail.content.size === 0) {
      endIndex -= 1;
      trailingEmptySize = tail.nodeSize;
    }
  }
  const last = endIndex >= 1 ? doc.child(endIndex - 1) : null;
  const prev = endIndex >= 2 ? doc.child(endIndex - 2) : null;
  const hasFootnoteList =
    last?.type.name === "orderedList" &&
    prev?.type.name === "paragraph" &&
    prev.textContent.trim() === "Footnotes";

  const nextNum = hasFootnoteList ? last.childCount + 1 : 1;
  const listBoundary = doc.content.size - trailingEmptySize;
  const caretPos = Math.min(state.selection.from, hasFootnoteList ? listBoundary - last.nodeSize : doc.content.size);

  editor.view.focus();
  editor
    .chain()
    .focus()
    .command(({ tr, state: s }) => {
      const { schema } = s;
      const sup = schema.marks.superscript;
      const bold = schema.marks.bold;

      if (hasFootnoteList && last) {
        const listEnd = s.doc.content.size - trailingEmptySize - 1;
        const li = schema.nodes.listItem.create(
          null,
          schema.nodes.paragraph.create(null, schema.text(clean)),
        );
        tr.insert(listEnd, li);
      } else {
        const nodes = [
          schema.nodes.horizontalRule.create(),
          schema.nodes.paragraph.create(null, schema.text("Footnotes", bold ? [bold.create()] : [])),
          schema.nodes.orderedList.create(
            null,
            schema.nodes.listItem.create(
              null,
              schema.nodes.paragraph.create(null, schema.text(clean)),
            ),
          ),
        ];
        tr.insert(s.doc.content.size, nodes);
      }

      const inherited = s.doc.resolve(caretPos).marks().filter((m) => !sup || m.type !== sup);
      const marker = schema.text(`[${nextNum}]`, sup ? [sup.create(), ...inherited] : inherited);
      tr.insert(caretPos, [marker, schema.text(" ", inherited)]);
      tr.setStoredMarks(inherited);
      return true;
    })
    .run();

  return nextNum;
}
