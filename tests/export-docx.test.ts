import mammoth from "mammoth";
import { describe, expect, it } from "vitest";
import { htmlToDocxBuffer } from "@/lib/export-docx";

// Valid 1x1 transparent PNG
const PNG_1X1_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const PNG_DATA_URI = `data:image/png;base64,${PNG_1X1_BASE64}`;

async function roundTrip(html: string, title?: string): Promise<string> {
  const buf = await htmlToDocxBuffer(html, title);
  expect(buf.length).toBeGreaterThan(100);
  expect(buf[0]).toBe(0x50);
  expect(buf[1]).toBe(0x4b);
  const res = await mammoth.convertToHtml({ buffer: buf }, { styleMap: ["u => u"] });
  return res.value;
}

describe("htmlToDocxBuffer", () => {
  it("produces a valid docx archive for empty content", async () => {
    const out = await roundTrip("", "Empty Doc");
    expect(typeof out).toBe("string");
  });

  it("preserves headings h1-h3 and inline formatting in mammoth round-trip", async () => {
    const html = [
      "<h1>Title</h1>",
      "<h2>Section</h2>",
      "<h3>Subsection</h3>",
      '<p><strong>Bold</strong> <em>Italic</em> <u>Under</u> <s>Strike</s> <mark>Mark</mark> <sub>sub</sub> <sup>sup</sup> <span style="color: #dc2626; font-size: 16pt; font-family: Georgia">Styled</span></p>',
    ].join("");
    const out = await roundTrip(html, "Spec");
    expect(out).toContain("<h1>Title</h1>");
    expect(out).toContain("<h2>Section</h2>");
    expect(out).toContain("<h3>Subsection</h3>");
    expect(out).toContain("<strong>Bold</strong>");
    expect(out).toContain("<em>Italic</em>");
    expect(out).toContain("<u>Under</u>");
    expect(out).toContain("Strike");
    expect(out).toContain("Mark");
    expect(out).toContain("Styled");
  });

  it("handles nested bullet and numbered lists", async () => {
    const html = [
      "<ul><li><p>Alpha</p><ul><li><p>Alpha nested</p></li></ul></li><li><p>Beta</p></li></ul>",
      "<ol><li><p>First</p><ol><li><p>Nested step</p></li></ol></li><li><p>Second</p></li></ol>",
      "<ol><li><p>Restarted</p></li></ol>",
    ].join("");
    const out = await roundTrip(html);
    expect(out).toContain("<ul>");
    expect(out).toContain("<ol>");
    expect(out).toContain("Alpha nested");
    expect(out).toContain("Nested step");
    expect(out).toContain("Restarted");
  });

  it("renders TipTap checklists with checkbox glyphs", async () => {
    const html = [
      '<ul data-type="taskList">',
      '<li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked"></label><div><p>Shipped</p></div></li>',
      '<li data-type="taskItem" data-checked="false"><label><input type="checkbox"></label><div><p>Pending</p></div></li>',
      "</ul>",
    ].join("");
    const out = await roundTrip(html);
    expect(out).toContain("☑ Shipped");
    expect(out).toContain("☐ Pending");
  });

  it("renders tables including headers, colspan, and rowspan", async () => {
    const html = [
      "<table>",
      "<thead><tr><th colspan=\"2\">Merged Header</th></tr></thead>",
      "<tbody>",
      "<tr><td rowspan=\"2\"><p>Left Tall</p></td><td><p>Top Right</p></td></tr>",
      "<tr><td><p>Bottom Right</p></td></tr>",
      "</tbody>",
      "</table>",
    ].join("");
    const out = await roundTrip(html);
    expect(out).toContain("<table>");
    expect(out).toContain('colspan="2"');
    expect(out).toContain('rowspan="2"');
    expect(out).toContain("Merged Header");
    expect(out).toContain("Left Tall");
    expect(out).toContain("Bottom Right");
  });

  it("preserves safe hyperlinks and strips unsafe link schemes", async () => {
    const html =
      '<p><a href="https://example.com/docs">Docs</a> and <a href="javascript:alert(1)">BadLink</a></p>';
    const out = await roundTrip(html);
    expect(out).toMatch(/<a href="https:\/\/example\.com\/docs">(?:<u>)?Docs(?:<\/u>)?<\/a>/);
    expect(out).toContain("BadLink");
    expect(out).not.toContain("javascript:");
  });

  it("embeds base64 PNG images and avoids fetching external image URLs", async () => {
    const html = [
      `<p><img src="${PNG_DATA_URI}" alt="Dot"></p>`,
      '<p><img src="https://127.0.0.1:9/internal.png" alt="Remote"></p>',
      '<p><img src="data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=" alt="WebpImg"></p>',
    ].join("");
    const out = await roundTrip(html);
    expect(out).toContain('<img alt="Dot" src="data:image/png;base64,');
    expect(out).toContain('<a href="https://127.0.0.1:9/internal.png">');
    expect(out).toContain("[Image: Remote]");
    expect(out).toContain("[Image: WebpImg]");
  });
});
