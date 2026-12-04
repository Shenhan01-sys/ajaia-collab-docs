import { getSchema } from "@tiptap/core";
import { EditorState, TextSelection, type Transaction } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";
import { editorExtensions } from "@/components/editor/extensions";
import {
  canSuggest,
  listSuggestions,
  resolveSuggestion,
  trackChanges,
} from "@/components/editor/suggestions";

const schema = getSchema(editorExtensions({ canEdit: true }));
const bob = { id: "u-bob", name: "Bob" };

const start = (...paragraphs: string[]) =>
  EditorState.create({
    schema,
    doc: schema.node(
      "doc",
      null,
      paragraphs.map((text) => schema.node("paragraph", null, text ? schema.text(text) : [])),
    ),
  });

/** Applies a user edit the way the editor plugin does while suggesting. */
function suggest(state: EditorState, edit: (state: EditorState) => Transaction) {
  const tr = edit(state);
  const next = state.apply(tr);
  const extra = trackChanges([tr], state, next, bob);
  return extra ? next.apply(extra) : next;
}

const cursor = (state: EditorState, pos: number) =>
  state.apply(state.tr.setSelection(TextSelection.create(state.doc, pos)));
const type = (state: EditorState, text: string) => suggest(state, (s) => s.tr.insertText(text));
const backspace = (state: EditorState) =>
  suggest(state, (s) => s.tr.delete(s.selection.from - 1, s.selection.from));
const resolveAll = (state: EditorState, accept: boolean) =>
  listSuggestions(state.doc).reduce(
    (s, { id }) => s.apply(resolveSuggestion(s, id, accept)),
    state,
  );

describe("suggesting", () => {
  it("groups typed letters into one insertion", () => {
    const state = type(type(cursor(start("Hello"), 6), "!"), "?");
    expect(listSuggestions(state.doc)).toMatchObject([{ inserted: "!?", deleted: "" }]);
    expect(resolveAll(state, true).doc.textContent).toBe("Hello!?");
    expect(resolveAll(state, false).doc.textContent).toBe("Hello");
  });

  it("keeps backspaced text as one struck suggestion and moves left", () => {
    const state = backspace(backspace(cursor(start("Hello"), 6)));
    expect(state.doc.textContent).toBe("Hello");
    expect(state.selection.from).toBe(4);
    expect(listSuggestions(state.doc)).toMatchObject([{ deleted: "lo" }]);
    expect(resolveAll(state, true).doc.textContent).toBe("Hel");
    expect(resolveAll(state, false).doc.textContent).toBe("Hello");
  });

  it("pairs a replaced selection, and really removes your own insertion", () => {
    let state = start("old text");
    state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 1, 4)));
    state = type(state, "new");
    expect(listSuggestions(state.doc)).toMatchObject([{ inserted: "new", deleted: "old" }]);
    expect(resolveAll(state, true).doc.textContent).toBe("new text");
    expect(resolveAll(state, false).doc.textContent).toBe("old text");

    const taken = backspace(type(cursor(start("a"), 2), "b"));
    expect(taken.doc.textContent).toBe("a");
    expect(listSuggestions(taken.doc)).toEqual([]);
  });

  it("refuses formatting and deletions across paragraphs", () => {
    const state = start("one", "two");
    expect(canSuggest(state.tr.addMark(1, 4, schema.marks.bold.create()))).toBe(false);
    expect(canSuggest(state.tr.delete(2, 7))).toBe(false);
    expect(canSuggest(state.tr.insertText("x", 2))).toBe(true);
  });
});
