import { describe, expect, it } from "vitest";
import { getSchema } from "@tiptap/core";
import { EditorState } from "@tiptap/pm/state";
import { editorExtensions } from "@/components/editor/extensions";
import {
  applyReplaceAll,
  applyReplaceCurrent,
  applySearch,
  applyStep,
  createFindPlugin,
  findKey,
  findMatches,
} from "@/components/editor-addons/find-replace/findReplace";

const schema = getSchema(editorExtensions({ canEdit: true }));

const p = (...content: unknown[]) => ({ type: "paragraph", content });
const t = (text: string, marks?: { type: string }[]) => ({ type: "text", text, ...(marks ? { marks } : {}) });

function stateOf(...blocks: unknown[]): EditorState {
  const doc = schema.nodeFromJSON({ type: "doc", content: blocks });
  return EditorState.create({ doc, plugins: [createFindPlugin()] });
}

function run<T>(state: EditorState, fn: (tr: EditorState["tr"], s: EditorState) => T): [EditorState, T] {
  const tr = state.tr;
  const result = fn(tr, state);
  return [state.apply(tr), result];
}

const text = (s: EditorState) => s.doc.textBetween(0, s.doc.content.size, "|");

describe("findMatches", () => {
  it("finds matches across paragraphs, case-insensitively by default", () => {
    const s = stateOf(p(t("Cat and cat")), p(t("CAT")));
    expect(findMatches(s.doc, "cat", false)).toHaveLength(3);
    expect(findMatches(s.doc, "cat", true)).toHaveLength(1);
  });

  it("returns nothing for an empty query and treats special characters literally", () => {
    const s = stateOf(p(t("a.b (x) [y] a*b")));
    expect(findMatches(s.doc, "", false)).toEqual([]);
    expect(findMatches(s.doc, ".", false)).toHaveLength(1);
    expect(findMatches(s.doc, "(x)", false)).toHaveLength(1);
    expect(findMatches(s.doc, "[y]", false)).toHaveLength(1);
    expect(findMatches(s.doc, "a*b", false)).toHaveLength(1);
  });

  it("matches across formatting boundaries inside one paragraph, not across paragraphs", () => {
    const s = stateOf(p(t("hel"), t("lo", [{ type: "bold" }])), p(t("wor")), p(t("ld")));
    expect(findMatches(s.doc, "hello", false)).toHaveLength(1);
    expect(findMatches(s.doc, "world", false)).toHaveLength(0);
  });

  it("positions point at exactly the matched text", () => {
    const s = stateOf(p(t("xx")), p(t("a "), t("foo", [{ type: "italic" }]), t(" b")));
    const [m] = findMatches(s.doc, "foo", false);
    expect(s.doc.textBetween(m.from, m.to)).toBe("foo");
  });

  it("does not match across a hard break", () => {
    const s = stateOf(p(t("ab"), { type: "hardBreak" }, t("cd")));
    expect(findMatches(s.doc, "abcd", false)).toHaveLength(0);
    expect(findMatches(s.doc, "cd", false)).toHaveLength(1);
  });

  it("finds text inside task lists and tables", () => {
    const s = stateOf(
      { type: "taskList", content: [{ type: "taskItem", attrs: { checked: false }, content: [p(t("buy milk"))] }] },
      { type: "table", content: [{ type: "tableRow", content: [{ type: "tableCell", content: [p(t("milk"))] }] }] },
    );
    expect(findMatches(s.doc, "milk", false)).toHaveLength(2);
  });
});

describe("search state and stepping", () => {
  it("tracks matches, starts at the first match after the cursor and wraps around", () => {
    let s = stateOf(p(t("one two one two one")));
    let count = 0;
    [s, count] = run(s, (tr, st) => applySearch(tr, st, "one", false));
    expect(count).toBe(3);
    expect(findKey.getState(s)?.index).toBe(0);
    [s] = run(s, (tr, st) => applyStep(tr, st, 1));
    expect(findKey.getState(s)?.index).toBe(1);
    [s] = run(s, (tr, st) => applyStep(tr, st, 1));
    [s] = run(s, (tr, st) => applyStep(tr, st, 1));
    expect(findKey.getState(s)?.index).toBe(0);
    [s] = run(s, (tr, st) => applyStep(tr, st, -1));
    expect(findKey.getState(s)?.index).toBe(2);
    // The selection follows the current match.
    const cur = findKey.getState(s)!.matches[2];
    expect([s.selection.from, s.selection.to]).toEqual([cur.from, cur.to]);
  });

  it("step does nothing without matches", () => {
    let s = stateOf(p(t("abc")));
    [s] = run(s, (tr, st) => applySearch(tr, st, "zzz", false));
    const [, ok] = run(s, (tr, st) => applyStep(tr, st, 1));
    expect(ok).toBe(false);
  });
});

describe("replace", () => {
  it("replaces the current match and moves to the next", () => {
    let s = stateOf(p(t("cat dog cat")));
    [s] = run(s, (tr, st) => applySearch(tr, st, "cat", false));
    [s] = run(s, (tr, st) => applyReplaceCurrent(tr, st, "bird"));
    expect(text(s)).toBe("bird dog cat");
    expect(findKey.getState(s)?.matches).toHaveLength(1);
    [s] = run(s, (tr, st) => applyReplaceCurrent(tr, st, "bird"));
    expect(text(s)).toBe("bird dog bird");
    expect(findKey.getState(s)?.matches).toHaveLength(0);
  });

  it("does not loop when the replacement contains the query", () => {
    let s = stateOf(p(t("a b a")));
    [s] = run(s, (tr, st) => applySearch(tr, st, "a", false));
    [s] = run(s, (tr, st) => applyReplaceCurrent(tr, st, "aa"));
    expect(text(s)).toBe("aa b a");
    // The cursor moved to the second original "a", not into the inserted "aa".
    const cur = findKey.getState(s)!;
    expect(cur.matches[cur.index].from).toBeGreaterThan(3);
    [s] = run(s, (tr, st) => applyReplaceCurrent(tr, st, "aa"));
    expect(text(s)).toBe("aa b aa");
  });

  it("replace all handles several matches per paragraph, several paragraphs and an empty replacement", () => {
    let s = stateOf(p(t("x1 x2 x3")), p(t("x4")));
    [s] = run(s, (tr, st) => applySearch(tr, st, "x", false));
    let n = 0;
    [s, n] = run(s, (tr, st) => applyReplaceAll(tr, st, "yy"));
    expect(n).toBe(4);
    expect(text(s)).toBe("yy1 yy2 yy3|yy4");
    [s] = run(s, (tr, st) => applySearch(tr, st, "yy", false));
    [s, n] = run(s, (tr, st) => applyReplaceAll(tr, st, ""));
    expect(n).toBe(4);
    expect(text(s)).toBe("1 2 3|4");
  });

  it("replace all with a replacement containing the query replaces each match once", () => {
    let s = stateOf(p(t("a a")));
    [s] = run(s, (tr, st) => applySearch(tr, st, "a", false));
    [s] = run(s, (tr, st) => applyReplaceAll(tr, st, "aaa"));
    expect(text(s)).toBe("aaa aaa");
  });

  it("keeps the formatting of the replaced text", () => {
    let s = stateOf(p(t("say "), t("hello", [{ type: "bold" }]), t(" now")));
    [s] = run(s, (tr, st) => applySearch(tr, st, "hello", false));
    [s] = run(s, (tr, st) => applyReplaceAll(tr, st, "bye"));
    const content = (s.doc.toJSON().content[0].content ?? []) as { text: string; marks?: { type: string }[] }[];
    expect(content.map((n) => [n.text, n.marks?.map((m) => m.type) ?? []])).toEqual([
      ["say ", []],
      ["bye", ["bold"]],
      [" now", []],
    ]);
  });

  it("matches are recomputed after the document changes", () => {
    let s = stateOf(p(t("foo foo")));
    [s] = run(s, (tr, st) => applySearch(tr, st, "foo", false));
    expect(findKey.getState(s)?.matches).toHaveLength(2);
    [s] = run(s, (tr) => tr.insertText("foo ", 1));
    expect(findKey.getState(s)?.matches).toHaveLength(3);
  });
});
