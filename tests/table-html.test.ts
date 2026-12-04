import { describe, expect, it } from "vitest";
import { stripDangerousHtml } from "@/lib/documents";

// Table markup as the editor stores it, read back from the API.
const EDITOR_TABLE =
  '<table style="min-width: 75px;"><colgroup><col style="min-width: 25px;"><col style="min-width: 25px;">' +
  '<col style="min-width: 25px;"></colgroup><tbody><tr><th colspan="1" rowspan="1"><p>Task</p></th><th><p>Owner</p></th>' +
  "<th><p>Due</p></th></tr><tr><td><p>Ship tables</p></td><td><p>Alice</p></td><td><p>Friday</p></td></tr></tbody></table><p></p>";

describe("stored table HTML", () => {
  it("is not changed by the server-side strip", () => {
    expect(stripDangerousHtml(EDITOR_TABLE)).toBe(EDITOR_TABLE);
  });

  it("still loses an event handler placed on a cell", () => {
    expect(stripDangerousHtml('<table><tbody><tr><td onclick="x()"><p>a</p></td></tr></tbody></table>')).toBe(
      "<table><tbody><tr><td><p>a</p></td></tr></tbody></table>",
    );
  });
});
