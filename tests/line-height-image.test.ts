import { describe, expect, it } from "vitest";
import { Schema } from "@tiptap/pm/model";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import type { CommandProps } from "@tiptap/core";
import { LineHeight } from "@/components/editor-addons/line-height";
import { isHttpsImageUrl } from "@/components/editor-addons/image/InsertImageButton";
import { stripDangerousHtml } from "@/lib/sanitize";

const schema = new Schema({ nodes: {
  doc: { content: "block+" },
  paragraph: { content: "text*", group: "block", attrs: { lineHeight: { default: null } } },
  heading: { content: "text*", group: "block", attrs: { lineHeight: { default: null } } },
  text: {},
} });

describe("line height", () => {
  it("sets and clears the selected paragraph and heading", () => {
    const doc = schema.node("doc", null, [schema.node("paragraph", null, [schema.text("one")]), schema.node("heading", null, [schema.text("two")])]);
    const state = EditorState.create({ doc, selection: TextSelection.create(doc, 1, 8) });
    const commands = LineHeight.config.addCommands!.call({} as never);
    const tr = state.tr;
    const props = { tr, state, dispatch: () => {} } as unknown as CommandProps;
    expect(commands.setLineHeight!("1.5")(props)).toBe(true);
    expect(tr.doc.child(0).attrs.lineHeight).toBe("1.5");
    expect(tr.doc.child(1).attrs.lineHeight).toBe("1.5");
    const changed = EditorState.create({ doc: tr.doc, selection: TextSelection.create(tr.doc, 1, 8) });
    const unset = changed.tr;
    expect(commands.unsetLineHeight!()({ tr: unset, state: changed, dispatch: () => {} } as unknown as CommandProps)).toBe(true);
    expect(unset.doc.child(0).attrs.lineHeight).toBeNull();
    expect(unset.doc.child(1).attrs.lineHeight).toBeNull();
    expect(commands.setLineHeight!("99")(props)).toBe(false);
  });
});

describe("image URL safety", () => {
  it("accepts only HTTPS URLs in the insert dialog", () => {
    expect(isHttpsImageUrl("https://example.com/image.png")).toBe(true);
    for (const url of ["http://example.com/a", "javascript:alert(1)", "data:image/png;base64,AAAA", "https://u:p@example.com/a"]) expect(isHttpsImageUrl(url)).toBe(false);
  });
  it("preserves HTTPS image src and removes dangerous schemes", () => {
    expect(stripDangerousHtml('<img src="https://example.com/a.png">')).toContain('src="https://example.com/a.png"');
    for (const src of ["javascript:alert(1)", "data:image/png;base64,AAAA"]) expect(stripDangerousHtml(`<img src="${src}">`)).not.toContain("src=");
  });
});
