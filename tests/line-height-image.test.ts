import { beforeEach, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { Schema } from "@tiptap/pm/model";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import type { CommandProps } from "@tiptap/core";
import mammoth from "mammoth";
import { LineHeight } from "@/components/editor-addons/line-height";
import { isHttpsImageUrl, validateImageFile } from "@/components/editor-addons/image/InsertImageButton";
import { __setDbForTests, SEED_USERS } from "@/lib/db";
import { createDocument, updateDocument } from "@/lib/documents";
import { htmlToMarkdown } from "@/lib/export";
import { htmlToDocxBuffer } from "@/lib/export-docx";
import { stripDangerousHtml } from "@/lib/sanitize";
import { MAX_IMAGE_BYTES } from "@/lib/types";

const PIXEL_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==";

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

describe("image URL and upload safety", () => {
  beforeEach(() => __setDbForTests(createClient({ url: "file::memory:" })));

  it("accepts only HTTPS URLs in the URL tab", () => {
    expect(isHttpsImageUrl("https://example.com/image.png")).toBe(true);
    for (const url of ["http://example.com/a", "javascript:alert(1)", "data:image/png;base64,AAAA", "https://u:p@example.com/a"]) {
      expect(isHttpsImageUrl(url)).toBe(false);
    }
  });

  it("validates uploaded raster files (png/jpg/gif/webp <= 1 MB) and rejects SVG", () => {
    expect(validateImageFile({ name: "photo.png", type: "image/png", size: 2048 })).toBeNull();
    expect(validateImageFile({ name: "photo.webp", type: "image/webp", size: MAX_IMAGE_BYTES })).toBeNull();
    expect(validateImageFile({ name: "icon.svg", type: "image/svg+xml", size: 512 })).toContain("SVG");
    expect(validateImageFile({ name: "huge.jpg", type: "image/jpeg", size: MAX_IMAGE_BYTES + 1 })).toContain("1 MB");
    expect(validateImageFile({ name: "notes.txt", type: "text/plain", size: 100 })).toContain("PNG, JPEG, GIF, and WebP");
  });

  it("preserves safe raster data:image on img[src] and strips SVG, HTML, oversized, and href data URLs", () => {
    expect(stripDangerousHtml(`<img src="${PIXEL_PNG}" alt="ok">`)).toContain(`src="${PIXEL_PNG}"`);
    expect(stripDangerousHtml('<img src="https://example.com/a.png">')).toContain('src="https://example.com/a.png"');
    for (const bad of [
      "javascript:alert(1)",
      "data:image/svg+xml;base64,PHN2Zz4=",
      "data:text/html;base64,PHNjcmlwdD4=",
      `data:image/png;base64,${"A".repeat(1_500_000)}`,
    ]) {
      expect(stripDangerousHtml(`<img src="${bad}">`)).not.toContain("src=");
    }
    expect(stripDangerousHtml(`<a href="${PIXEL_PNG}">x</a>`)).toBe("<a>x</a>");
  });

  it("enforces inline image rules on server PATCH and exports raster data URLs to MD and DOCX", async () => {
    const [alice] = SEED_USERS;
    const doc = await createDocument(alice, { title: "Images" });
    const html = `<p>Here is a pic:</p><img src="${PIXEL_PNG}" alt="pixel.png">`;
    const updated = await updateDocument(alice, doc.id, { content: html });
    expect(updated.content).toContain(PIXEL_PNG);

    expect(htmlToMarkdown(updated.content)).toContain("![pixel.png]");
    const docxBuf = await htmlToDocxBuffer(updated.content, "Images");
    const mammothOut = await mammoth.convertToHtml({ buffer: docxBuf });
    expect(mammothOut.value).toContain("Here is a pic:");
    expect(mammothOut.value).toContain("<img");

    await expect(
      updateDocument(alice, doc.id, { content: '<img src="data:image/svg+xml;base64,PHN2Zz4=">' }),
    ).rejects.toMatchObject({ status: 400 });

    const tooBigB64 = "A".repeat(1_500_000);
    await expect(
      updateDocument(alice, doc.id, { content: `<img src="data:image/png;base64,${tooBigB64}">` }),
    ).rejects.toMatchObject({ status: 400 });
  });
});
