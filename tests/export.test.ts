import { describe, expect, it } from "vitest";
import { decodeEntities, htmlToMarkdown, safeFilename } from "@/lib/export";

const md = htmlToMarkdown;

describe("htmlToMarkdown", () => {
  it("converts paragraphs and separates them with a blank line", () => {
    expect(md("<p>one</p><p>two</p>")).toBe("one\n\ntwo\n");
  });

  it("converts headings h1 to h3", () => {
    expect(md("<h1>A</h1><h2>B</h2><h3>C</h3>")).toBe("# A\n\n## B\n\n### C\n");
  });

  it("converts bold, italic and underline (underline stays as <u>)", () => {
    expect(md("<p><strong>b</strong> <b>b2</b> <em>i</em> <i>i2</i> <u>u</u></p>")).toBe(
      "**b** **b2** *i* *i2* <u>u</u>\n",
    );
  });

  it("nests marks and keeps edge whitespace outside the markers", () => {
    expect(md("<p><strong><em>both</em></strong></p>")).toBe("***both***\n");
    expect(md("<p><strong>bold </strong>text</p>")).toBe("**bold** text\n");
    expect(md("<p><strong> </strong>x</p>")).toBe("x\n");
  });

  it("converts bullet lists", () => {
    expect(md("<ul><li><p>a</p></li><li><p>b</p></li></ul>")).toBe("- a\n- b\n");
  });

  it("converts numbered lists, honouring the start attribute", () => {
    expect(md("<ol><li><p>a</p></li><li><p>b</p></li></ol>")).toBe("1. a\n2. b\n");
    expect(md('<ol start="3"><li>x</li><li>y</li></ol>')).toBe("3. x\n4. y\n");
  });

  it("handles nested lists, including a numbered list inside a bullet", () => {
    const html = "<ul><li><p>a</p><ul><li><p>a1</p></li><li><p>a2</p></li></ul></li><li><p>b</p></li></ul>";
    expect(md(html)).toBe("- a\n  - a1\n  - a2\n- b\n");
    expect(md("<ul><li><p>a</p><ol><li><p>x</p></li></ol></li></ul>")).toBe("- a\n  1. x\n");
  });

  it("converts <br> to a Markdown hard break", () => {
    expect(md("<p>line1<br>line2<br />line3</p>")).toBe("line1  \nline2  \nline3\n");
  });

  it("decodes basic entities", () => {
    expect(md("<p>Tom &amp; Jerry &nbsp;&#8212; &#x41; &copy;</p>")).toBe("Tom & Jerry  \u2014 A &copy;\n");
    expect(decodeEntities("&lt;b&gt; &quot;q&quot; &#39;s&#39;")).toBe("<b> \"q\" 's'");
  });

  it("escapes characters that would be read as Markdown or HTML", () => {
    expect(md("<p>2 * 3 _x_ `c` [a] &lt;b&gt;</p>")).toBe("2 \\* 3 \\_x\\_ \\`c\\` \\[a\\] \\<b>\n");
    expect(md("<p># not a heading</p>")).toBe("\\# not a heading\n");
    expect(md("<p>1. not a list</p>")).toBe("1\\. not a list\n");
    expect(md("<p>- not a bullet</p>")).toBe("\\- not a bullet\n");
  });

  it("keeps only the text of unknown tags and drops script and style content", () => {
    expect(md('<p>a <span class="x">b</span> <abbr>c</abbr></p>')).toBe("a b c\n");
    expect(md("<p>safe</p><script>alert(1)</script><style>p{}</style>")).toBe("safe\n");
  });

  it("drops empty paragraphs and returns an empty string for empty input", () => {
    expect(md("<p></p><p>x</p><p> </p>")).toBe("x\n");
    expect(md("")).toBe("");
    expect(md("<p></p>")).toBe("");
  });

  it("treats bare text outside any block as a paragraph", () => {
    expect(md("just text")).toBe("just text\n");
  });

  it("converts links (http, https, mailto only), code, blockquote and rules", () => {
    expect(md('<p><a href="https://x.test/a b">site</a></p>')).toBe("[site](https://x.test/a%20b)\n");
    expect(md('<p><a href="javascript:alert(1)">bad</a></p>')).toBe("bad\n");
    expect(md("<p>use <code>a*b</code></p>")).toBe("use `a*b`\n");
    expect(md("<blockquote><p>q</p></blockquote>")).toBe("> q\n");
    expect(md("<pre><code>x &lt; y\nz</code></pre>")).toBe("```\nx < y\nz\n```\n");
    expect(md("<p>a</p><hr><p>b</p>")).toBe("a\n\n---\n\nb\n");
  });

  it("survives malformed HTML without throwing", () => {
    expect(() => md("<p>open <strong>bold")).not.toThrow();
    expect(md("<p>open <strong>bold")).toBe("open **bold**\n");
    expect(md("</p></div><p>x</p>")).toBe("x\n");
    expect(md("<p>a < b</p>")).toBe("a \\< b\n");
  });

  it("converts a realistic mixed document", () => {
    const html =
      "<h1>Plan</h1><p>Intro with <strong>bold</strong> and <em>italic</em>.</p>" +
      "<h2>Steps</h2><ol><li><p>First</p></li><li><p>Second</p></li></ol>" +
      "<ul><li><p><u>Underlined</u> item</p></li></ul>";
    expect(md(html)).toBe(
      "# Plan\n\nIntro with **bold** and *italic*.\n\n## Steps\n\n1. First\n2. Second\n\n- <u>Underlined</u> item\n",
    );
  });
});

// HTML below is what the editor actually stores (read back from the API after
// ticking a box and after the editor re-serialised a document), not hand-written.
const REAL_TASK_LIST =
  '<h1>To-do list</h1><ul data-type="taskList">' +
  '<li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Add a task</p></div></li>' +
  '<li data-checked="false" data-type="taskItem"><label><input type="checkbox"><span></span></label><div><p>Add another task</p></div></li>' +
  "</ul><p></p>";

const REAL_MARKS =
  '<p style="text-align: center;"><mark data-color="#fef08a" style="background-color: rgb(254, 240, 138); color: inherit;">hl</mark> <s>strike</s> ' +
  '<a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com/a?b=1">link</a> ' +
  '<span style="color: rgb(220, 38, 38);">red</span> <span style="font-family: Georgia;">serif</span> <span style="font-size: 14pt;">big</span> ' +
  "<strong><em>be</em></strong></p><blockquote><p>quoted</p></blockquote>" +
  '<ul data-type="taskList"><li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>done</p>' +
  '<ul data-type="taskList"><li data-checked="false" data-type="taskItem"><label><input type="checkbox"><span></span></label><div><p>sub</p></div></li></ul>' +
  "</div></li></ul><p></p>";

describe("htmlToMarkdown with real editor output", () => {
  it("keeps the checked state of task list items", () => {
    expect(md(REAL_TASK_LIST)).toBe("# To-do list\n\n- [x] Add a task\n- [ ] Add another task\n");
  });

  it("renders nested task items under their parent with the right state", () => {
    const html =
      '<ul data-type="taskList"><li data-checked="false" data-type="taskItem"><label><input type="checkbox"><span></span></label><div><p>parent</p>' +
      '<ul data-type="taskList"><li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>child</p></div></li></ul>' +
      "</div></li></ul>";
    expect(md(html)).toBe("- [ ] parent\n  - [x] child\n");
  });

  it("does not treat an ordinary bullet list as a checklist", () => {
    expect(md("<ul><li><p>a</p></li></ul>")).toBe("- a\n");
  });

  it("escapes text that looks like a checkbox in a normal paragraph", () => {
    expect(md("<p>[x] not a task</p>")).toBe("\\[x\\] not a task\n");
  });

  it("converts highlight, strike, link, font, colour and size spans, quote and alignment", () => {
    expect(md(REAL_MARKS)).toBe(
      "<mark>hl</mark> ~~strike~~ [link](https://example.com/a?b=1) red serif big ***be***\n\n" +
        "> quoted\n\n" +
        "- [x] done\n  - [ ] sub\n",
    );
  });

  it("ignores text-align and keeps only the text of style spans", () => {
    expect(md('<p style="text-align: right;"><span style="color: red;">x</span></p>')).toBe("x\n");
  });
});

describe("safeFilename", () => {
  it("keeps normal titles and removes unsafe characters", () => {
    expect(safeFilename("Q4 plan")).toBe("Q4 plan");
    expect(safeFilename('a/b\\c:d*e?"f<g>h|i')).toBe("a-b-c-d-e-f-g-h-i");
    expect(safeFilename("../../etc/passwd")).toBe("etc-passwd");
  });

  it("strips accents, falls back for empty or non-latin titles, and caps the length", () => {
    expect(safeFilename("Rencana café")).toBe("Rencana cafe");
    expect(safeFilename("日本語")).toBe("document");
    expect(safeFilename("   ")).toBe("document");
    expect(safeFilename("x".repeat(300)).length).toBe(80);
  });
});
