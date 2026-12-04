import { beforeEach, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { __setDbForTests, getDb, SEED_USERS } from "@/lib/db";
import { createDocument, getDocument, stripDangerousHtml, updateDocument, upsertShare } from "@/lib/documents";

const strip = stripDangerousHtml;

// Editor output read back from the API (see export tests); must pass through unchanged.
const REAL_EDITOR_HTML =
  '<h1>Title</h1><p style="text-align: center;"><mark data-color="#fef08a" style="background-color: rgb(254, 240, 138); color: inherit;">hl</mark> <s>strike</s> ' +
  '<a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com/a?b=1&amp;c=2">link</a> ' +
  '<a href="mailto:a@b.test">mail</a> <span style="color: rgb(220, 38, 38);">red</span> <span style="font-family: Georgia;">serif</span> ' +
  '<span style="font-size: 14pt;">big</span> <strong><em>be</em></strong> <u>u</u><br></p>' +
  "<blockquote><p>quoted</p></blockquote><pre><code>if (a &lt; b &amp;&amp; c) {}</code></pre><hr>" +
  '<ul data-type="taskList"><li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>done</p></div></li></ul>' +
  "<ol><li><p>one</p></li></ol><p></p>";

describe("stripDangerousHtml", () => {
  it("removes event handler attributes (img onerror, p onclick) and keeps the rest", () => {
    expect(strip('<p>a</p><img src=x onerror=alert(document.cookie)>')).toBe("<p>a</p><img src=x>");
    expect(strip('<p onclick="steal()" class="k">hi</p>')).toBe('<p class="k">hi</p>');
    expect(strip("<p onMouseOver='x()'>hi</p>")).toBe("<p>hi</p>");
    // In an unquoted value "/" is part of the value, so browsers read this as src="x/onerror=alert(1)":
    // no handler exists and the tag is left as is. With a space or after a quoted value it is a real handler:
    expect(strip('<img/src=x/onerror=alert(1)>')).toBe('<img/src=x/onerror=alert(1)>');
    expect(strip('<img src="x"/onerror=alert(1)>')).toBe('<img src="x">');
    expect(strip('<img src=x onerror = alert(1) alt=ok>')).toBe("<img src=x alt=ok>");
    expect(strip('<svg onload="alert(1)"><a>x</a></svg>')).toBe("<svg><a>x</a></svg>");
  });

  it("removes script, style, iframe, object, embed, link, meta with their content", () => {
    expect(strip("<p>a</p><script>alert(1)</script><p>b</p>")).toBe("<p>a</p><p>b</p>");
    expect(strip("<SCRIPT SRC=//x.test/a.js></SCRIPT>ok")).toBe("ok");
    expect(strip("<style>body{display:none}</style>x")).toBe("x");
    expect(strip('<iframe src="https://evil.test"></iframe>x')).toBe("x");
    expect(strip('<object data="x.swf"></object><embed src="x.swf">x')).toBe("x");
    expect(strip('<link rel="stylesheet" href="x.css"><meta http-equiv="refresh" content="0;url=x">x')).toBe("x");
  });

  it("removes javascript:, vbscript: and data: URLs, also when disguised", () => {
    expect(strip('<a href="javascript:alert(1)">x</a>')).toBe("<a>x</a>");
    expect(strip("<a href='JaVaScRiPt:alert(1)'>x</a>")).toBe("<a>x</a>");
    expect(strip('<a href="  java\tscript:alert(1)">x</a>')).toBe("<a>x</a>");
    expect(strip('<a href="jav&#x61;script&colon;alert(1)">x</a>')).toBe("<a>x</a>");
    expect(strip('<a href="&#106;avascript:alert(1)">x</a>')).toBe("<a>x</a>");
    expect(strip('<a href="vbscript:msgbox(1)">x</a>')).toBe("<a>x</a>");
    expect(strip('<img src="data:text/html;base64,PHNjcmlwdD4=">')).toBe("<img>");
    expect(strip('<a href=javascript:alert(1)>x</a>')).toBe("<a>x</a>");
  });

  it("removes srcdoc and scripted style values", () => {
    expect(strip('<iframe srcdoc="<script>x</script>"></iframe>y')).toBe("y");
    expect(strip('<p style="width: expression(alert(1))">x</p>')).toBe("<p>x</p>");
    expect(strip('<p style="background: url(javascript:alert(1))">x</p>')).toBe("<p>x</p>");
  });

  it("catches markup that only forms after a removal", () => {
    const out = strip("<scr<script></script>ipt>alert(1)</scr<script></script>ipt>");
    expect(out).not.toMatch(/<script/i);
  });

  it("does not corrupt quotes when an attribute value mentions onclick=", () => {
    expect(strip('<a title="x onclick=y" href="https://a.test">t</a>')).toBe(
      '<a title="x onclick=y" href="https://a.test">t</a>',
    );
  });

  it("leaves normal editor HTML byte for byte unchanged (task list, spans, links, marks)", () => {
    expect(strip(REAL_EDITOR_HTML)).toBe(REAL_EDITOR_HTML);
    expect(strip("")).toBe("");
    expect(strip("plain text with a < b and c > d")).toBe("plain text with a < b and c > d");
  });

  it("keeps data-* attributes while removing data: URLs", () => {
    expect(strip('<li data-type="taskItem" data-checked="true">x</li>')).toBe(
      '<li data-type="taskItem" data-checked="true">x</li>',
    );
  });
});

describe("content is stripped on every write path", () => {
  beforeEach(() => __setDbForTests(createClient({ url: "file::memory:" })));
  const [alice, bob] = SEED_USERS;
  const payload = '<p onclick="x()">hi</p><img src=x onerror=alert(1)><script>alert(2)</script><a href="javascript:alert(3)">l</a>';
  const clean = "<p>hi</p><img src=x><a>l</a>";

  it("create strips the payload and the first version too", async () => {
    const doc = await createDocument(alice, { title: "A", content: payload });
    expect(doc.content).toBe(clean);
    const db = await getDb();
    const v = await db.execute({ sql: "SELECT content FROM versions WHERE document_id = ?", args: [doc.id] });
    expect(v.rows.map((r) => String(r.content))).toEqual([clean]);
  });

  it("an editor's PATCH payload is stripped in the document and in the recorded version", async () => {
    const doc = await createDocument(alice, { title: "A", content: "<p>start</p>" });
    await upsertShare(alice, doc.id, bob.email, "editor");
    const updated = await updateDocument(bob, doc.id, { content: payload });
    expect(updated.content).toBe(clean);
    expect((await getDocument(alice, doc.id))?.content).toBe(clean);
    const db = await getDb();
    const v = await db.execute({ sql: "SELECT content FROM versions WHERE document_id = ?", args: [doc.id] });
    for (const row of v.rows) expect(String(row.content)).not.toMatch(/onerror|onclick|<script|javascript:/i);
  });
});
