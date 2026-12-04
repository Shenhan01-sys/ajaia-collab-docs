import { describe, expect, it } from "vitest";
import { Schema } from "@tiptap/pm/model";
import { findCommentQuote } from "@/components/comments/CommentAnchors";

const schema = new Schema({ nodes: { doc: { content: "paragraph+" }, paragraph: { content: "text*", group: "block" }, text: {} }, marks: { strong: {} } });
const doc = schema.node("doc", null, [
  schema.node("paragraph", null, [schema.text("one "), schema.text("bold", [schema.mark("strong")]), schema.text(" two")]),
  schema.node("paragraph", null, [schema.text("one bold")]),
]);

describe("comment quote anchors", () => {
  it("finds the first occurrence even across formatting marks", () => {
    expect(findCommentQuote(doc, "one bold")).toEqual({ from: 1, to: 9 });
    expect(findCommentQuote(doc, "bold two")).toEqual({ from: 5, to: 13 });
  });
  it("does not invent anchors for empty or missing quotes", () => {
    expect(findCommentQuote(doc, "")).toBeNull();
    expect(findCommentQuote(doc, "missing")).toBeNull();
  });
});
