import { describe, expect, it } from "vitest";
import { relativeTime } from "@/components/editor/LastEdit";
import { stripDangerousHtml } from "@/lib/documents";

// Markup as the editor stores it, read back from the API.
const STORED =
  '<div data-toc="true"><ul><li data-level="1"><a href="#h-3w917ndn">Intro</a></li></ul></div>' +
  '<h1 id="h-3w917ndn">Intro</h1><p>H<sub>2</sub>O, x<sup>2</sup></p><div data-page-break="true"></div><p></p>';

describe("stored contents, page break, superscript and subscript", () => {
  it("is not changed by the server-side strip", () => {
    expect(stripDangerousHtml(STORED)).toBe(STORED);
  });
});

describe("relativeTime", () => {
  const now = Date.parse("2026-01-02T12:00:00Z");
  it.each([
    ["2026-01-02T11:59:30Z", "just now"],
    ["2026-01-02T11:59:00Z", "1 minute ago"],
    ["2026-01-02T09:00:00Z", "3 hours ago"],
    ["2025-12-31T12:00:00Z", "2 days ago"],
  ])("describes %s as %s", (iso, text) => {
    expect(relativeTime(iso, now)).toBe(text);
  });
});
