import { describe, expect, it } from "vitest";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { getSchema } from "@tiptap/core";
import mammoth from "mammoth";
import { editorExtensions } from "@/components/editor/extensions";
import { applyFormatMarks, captureFormatMarks } from "@/components/editor/formatPainter";
import { clearIndent, MAX_INDENT, stepIndent } from "@/components/editor/indent";
import { SPECIAL_CHARACTERS } from "@/components/editor/SpecialCharactersModal";
import { formatTodayDate, transformCase } from "@/components/editor/textTools";
import { htmlToMarkdown } from "@/lib/export";
import { htmlToDocxBuffer } from "@/lib/export-docx";

function stateFromHtml(html: string) {
  const schema = getSchema(editorExtensions({ canEdit: true }));
  // Build simple formatted nodes directly from schema for deterministic unit testing.
  const bold = schema.marks.bold.create();
  const italic = schema.marks.italic.create();
  const textStyle = schema.marks.textStyle.create({ color: "#dc2626", fontSize: "18pt" });
  const highlight = schema.marks.highlight.create({ color: "#fef08a" });
  const link = schema.marks.link.create({ href: "https://example.com" });
  const underline = schema.marks.underline.create();

  const p = schema.nodes.paragraph.create(null, [
    schema.text("plain "),
    schema.text("styled", [bold, italic, textStyle, highlight, link]),
    schema.text(" "),
    schema.text("target", [underline]),
  ]);
  const doc = schema.nodes.doc.create(null, [p]);
  return { state: EditorState.create({ schema, doc }), html };
}

describe("formatPainter", () => {
  it("captures formatting marks from the first text in a range and excludes link marks", () => {
    const { state: base } = stateFromHtml("");
    // Position: "plain " = 6 chars (pos 1..7), "styled" = pos 7..13, " " = 13..14, "target" = 14..20
    const selected = base.apply(base.tr.setSelection(TextSelection.create(base.doc, 7, 13)));
    const marks = captureFormatMarks(selected);
    const names = marks.map((m) => m.type.name).sort();
    expect(names).toEqual(["bold", "highlight", "italic", "textStyle"]);

    // Apply onto "target" (14..20) which currently has underline -> underline is replaced.
    const tr = applyFormatMarks(selected.tr, selected, 14, 20, marks);
    const next = selected.apply(tr);
    let targetMarks: string[] = [];
    next.doc.nodesBetween(14, 20, (node) => {
      if (node.isText) targetMarks = node.marks.map((m) => m.type.name).sort();
    });
    expect(targetMarks).toEqual(["bold", "highlight", "italic", "textStyle"]);

    // Verify captured textStyle attributes survived.
    let color: string | undefined;
    next.doc.nodesBetween(14, 20, (node) => {
      const ts = node.marks.find((m) => m.type.name === "textStyle");
      if (ts) color = ts.attrs.color as string | undefined;
    });
    expect(color).toBe("#dc2626");
  });

  it("replaces existing marks with empty list when source is plain text", () => {
    const { state: base } = stateFromHtml("");
    // Caret inside "plain " at pos 3
    const atPlain = base.apply(base.tr.setSelection(TextSelection.create(base.doc, 3, 3)));
    const plainMarks = captureFormatMarks(atPlain);
    expect(plainMarks).toEqual([]);

    const tr = applyFormatMarks(atPlain.tr, atPlain, 14, 20, plainMarks);
    const next = atPlain.apply(tr);
    let targetMarks: string[] = [];
    next.doc.nodesBetween(14, 20, (node) => {
      if (node.isText) targetMarks = node.marks.map((m) => m.type.name);
    });
    expect(targetMarks).toEqual([]);
  });
});

describe("SPECIAL_CHARACTERS", () => {
  it("contains common symbols, arrows, and emoji without external dependencies", () => {
    const chars = new Set(SPECIAL_CHARACTERS.map((c) => c.char));
    for (const expected of ["→", "©", "™", "°", "±", "✓", "•", "—"]) {
      expect(chars.has(expected)).toBe(true);
    }
  });
});

describe("textTools", () => {
  it("transforms lowercase, UPPERCASE, and Title Case including hyphenated words", () => {
    expect(transformCase("Hello WORLD", "lower")).toBe("hello world");
    expect(transformCase("Hello world", "upper")).toBe("HELLO WORLD");
    expect(transformCase("hello FIRST-class \"world\"", "title")).toBe('Hello First-Class "World"');
  });

  it("formats today's date in locale medium style", () => {
    const out = formatTodayDate(new Date("2026-12-05T10:00:00Z"), "en-US");
    expect(out).toBe("Dec 5, 2026");
  });
});

describe("paragraph indent and export compatibility", () => {
  it("increases, decreases, clamps at MAX_INDENT, and clears indent on paragraphs and headings", () => {
    const schema = getSchema(editorExtensions({ canEdit: true }));
    const doc = schema.nodes.doc.create(null, [
      schema.nodes.paragraph.create(null, [schema.text("Alpha")]),
      schema.nodes.heading.create({ level: 2 }, [schema.text("Beta")]),
    ]);
    let state = EditorState.create({ schema, doc });
    // Select across both paragraph and heading
    state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 2, 10)));

    expect(stepIndent(state.tr, state, -1)).toBe(false);

    for (let i = 1; i <= MAX_INDENT; i++) {
      const tr = state.tr;
      expect(stepIndent(tr, state, 1)).toBe(true);
      state = state.apply(tr);
      expect(state.doc.child(0).attrs.indent).toBe(i);
      expect(state.doc.child(1).attrs.indent).toBe(i);
    }

    // Clamped at MAX_INDENT
    expect(stepIndent(state.tr, state, 1)).toBe(false);

    // Decrease once
    const decTr = state.tr;
    expect(stepIndent(decTr, state, -1)).toBe(true);
    state = state.apply(decTr);
    expect(state.doc.child(0).attrs.indent).toBe(MAX_INDENT - 1);

    // Clear indent
    const clrTr = state.tr;
    expect(clearIndent(clrTr, state)).toBe(true);
    state = state.apply(clrTr);
    expect(state.doc.child(0).attrs.indent).toBe(0);
    expect(state.doc.child(1).attrs.indent).toBe(0);
  });

  it("exports indented paragraphs and footnotes cleanly to Markdown and DOCX", async () => {
    const html =
      '<p data-indent="2" style="margin-left: 56px">Indented paragraph<sup>[1]</sup></p>' +
      "<hr><p><strong>Footnotes</strong></p><ol><li><p>First note</p></li></ol>";
    const md = htmlToMarkdown(html);
    expect(md).toContain("Indented paragraph<sup>\\[1\\]</sup>");
    expect(md).toContain("1. First note");
    const buf = await htmlToDocxBuffer(html, "Indent and Footnote Test");
    const result = await mammoth.convertToHtml({ buffer: buf });
    expect(result.value).toContain("Indented paragraph");
    expect(result.value).toContain("First note");
  });
});
