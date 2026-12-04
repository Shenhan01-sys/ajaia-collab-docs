import { readFile } from "node:fs/promises";
import { describe, it, expect } from "vitest";
import { convertUpload } from "@/lib/import";
import { MAX_UPLOAD_BYTES } from "@/lib/types";

const bytes = (s: string) => new TextEncoder().encode(s);
describe("upload conversion", () => {
  it("escapes text and preserves line and paragraph breaks", async () => {
    const result = await convertUpload("notes.TXT", bytes("<script>x</script>\nnext\n\nend"));
    expect(result).toEqual({ title: "notes", html: "<p>&lt;script&gt;x&lt;/script&gt;<br>next</p><p>end</p>" });
  });
  it("renders markdown and escapes raw HTML", async () => {
    const { html } = await convertUpload("notes.md", bytes("# Heading\n\n- item\n\n<script>alert(1)</script>"));
    expect(html).toContain("<h1>Heading</h1>"); expect(html).toContain("<li>item</li>");
    expect(html).toContain("&lt;script&gt;"); expect(html).not.toContain("<script>");
  });
  it("converts a real DOCX", async () => {
    const { html } = await convertUpload("sample.docx", await readFile("tests/fixtures/sample.docx"));
    expect(html).toContain("Heading"); expect(html).toContain("<strong>bold</strong>");
  });
  it("keeps Word heading styles, lists and underline from the sample DOCX", async () => {
    const { title, html } = await convertUpload("project-brief.docx", await readFile("samples/project-brief.docx"));
    expect(title).toBe("project-brief");
    expect(html).toContain("<h1>Q1 Team Offsite Plan</h1>");
    expect(html).toContain("<h2>Goals</h2>");
    expect(html).toContain("<ol><li>Welcome and context</li>");
    expect(html).toContain("<u>underlined</u>");
  });
  it.each([["file.pdf", bytes("x"), 415], ["file.txt", new Uint8Array(MAX_UPLOAD_BYTES + 1), 413], ["file.txt", bytes(""), 400], ["file.docx", bytes("broken"), 400]] as const)("rejects %s with %i", async (name, data, status) => {
    await expect(convertUpload(name, data)).rejects.toMatchObject({ status });
  });
});
