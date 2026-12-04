// Markdown export. A small, dependency-free HTML to Markdown converter written
// for the node set our TipTap editor produces: paragraphs, headings, bold,
// italic, underline, lists (nested), line breaks. A few extra nodes that TipTap
// shortcuts can create (links, code, blockquote, horizontal rule) are handled
// too, and tables become GFM tables. Any other tag keeps its text and loses the tag.
//
// Known limits: empty paragraphs are dropped (Markdown has no blank-paragraph
// node), underline stays as inline <u>…</u> because Markdown has no underline,
// merged table cells (colspan/rowspan) become empty cells, and a table cell
// holds one line (blocks inside it are joined with <br>).

// ---------- tiny HTML parser ----------

export interface TextNode {
  type: "text";
  text: string;
}
export interface ElementNode {
  type: "el";
  tag: string;
  attrs: string;
  children: Node[];
}
export type Node = TextNode | ElementNode;

const VOID_TAGS = new Set(["br", "hr", "img", "input", "meta", "link", "wbr"]);
const DROP_CONTENT_TAGS = new Set(["script", "style", "head", "template"]);
const TOKEN = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+)|</g;

export function parse(html: string): Node[] {
  const root: ElementNode = { type: "el", tag: "#root", attrs: "", children: [] };
  const stack: ElementNode[] = [root];
  const top = () => stack[stack.length - 1];
  let m: RegExpExecArray | null;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(html))) {
    if (m[4] !== undefined) {
      top().children.push({ type: "text", text: m[4] });
    } else if (m[2] !== undefined) {
      const tag = m[2].toLowerCase();
      const attrs = m[3] ?? "";
      if (m[1]) {
        // closing tag: pop to the nearest matching open tag, ignore stray ones
        for (let i = stack.length - 1; i > 0; i--) {
          if (stack[i].tag === tag) {
            stack.length = i;
            break;
          }
        }
      } else {
        const el: ElementNode = { type: "el", tag, attrs, children: [] };
        top().children.push(el);
        if (!VOID_TAGS.has(tag) && !attrs.trimEnd().endsWith("/")) stack.push(el);
      }
    } else if (m[0] === "<") {
      top().children.push({ type: "text", text: "<" });
    }
    // comments fall through and are skipped
  }
  return root.children;
}

// ---------- text helpers ----------

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return whole;
      try {
        return String.fromCodePoint(code);
      } catch {
        return whole;
      }
    }
    return NAMED_ENTITIES[body] ?? whole;
  });
}

/** Escapes characters that would be read as Markdown or HTML syntax. */
function escapeText(s: string): string {
  return s.replace(/([\\`*_<\[\]])/g, "\\$1");
}

/** Escapes block syntax at the start of each line (heading, quote, list). */
function escapeLineStarts(s: string): string {
  return s
    .split("  \n")
    .map((line) =>
      line
        .replace(/^(\s*)(#{1,6}(?=\s|$)|>|[-+](?=\s|$))/, "$1\\$2")
        .replace(/^(\s*)(\d+)([.)])(?=\s|$)/, "$1$2\\$3"),
    )
    .join("  \n");
}

/** Wraps text in a marker, keeping edge whitespace outside so the Markdown stays valid. */
function wrap(open: string, text: string, close = open): string {
  if (!text.trim()) return text;
  const lead = text.match(/^\s*/)?.[0] ?? "";
  const trail = text.match(/\s*$/)?.[0] ?? "";
  return `${lead}${open}${text.trim()}${close}${trail}`;
}

export function attr(attrs: string, name: string): string | null {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(attrs);
  return m ? decodeEntities(m[1] ?? m[2] ?? m[3] ?? "") : null;
}

// ---------- rendering ----------

const BLOCK_TAGS = new Set([
  "p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li",
  "blockquote", "pre", "hr", "section", "article", "header", "footer", "table",
]);

export const isBlock = (n: Node): n is ElementNode => n.type === "el" && BLOCK_TAGS.has(n.tag);

function renderInline(nodes: Node[]): string {
  let out = "";
  for (const n of nodes) {
    if (n.type === "text") {
      out += escapeText(decodeEntities(n.text.replace(/\s+/g, " ")));
      continue;
    }
    if (DROP_CONTENT_TAGS.has(n.tag)) continue;
    const inner = () => renderInline(n.children);
    switch (n.tag) {
      case "br":
        out += "  \n";
        break;
      case "strong":
      case "b":
        out += wrap("**", inner());
        break;
      case "em":
      case "i":
        out += wrap("*", inner());
        break;
      case "u":
        out += wrap("<u>", inner(), "</u>");
        break;
      case "sup":
        out += wrap("<sup>", inner(), "</sup>");
        break;
      case "sub":
        out += wrap("<sub>", inner(), "</sub>");
        break;
      case "mark":
        // Highlight has no CommonMark syntax; <mark> renders in GitHub and most previews.
        out += wrap("<mark>", inner(), "</mark>");
        break;
      case "s":
      case "del":
      case "strike":
        out += wrap("~~", inner());
        break;
      case "img": {
        // A data: image would put the whole file into the Markdown, so it is
        // reduced to a placeholder; a https image stays a normal image link.
        const src = (attr(n.attrs, "src") ?? "").trim();
        const alt = escapeText(decodeEntities(attr(n.attrs, "alt") ?? "").replace(/\s+/g, " ").trim()) || "image";
        if (/^https?:/i.test(src)) out += `![${alt}](${src.replace(/[()\s]/g, encodeURIComponent)})`;
        else if (/^data:image\//i.test(src)) out += `![${alt}]`;
        break;
      }
      case "code": {
        const raw = decodeEntities(textOf(n.children));
        const fence = raw.includes("`") ? "``" : "`";
        out += raw ? `${fence}${raw}${fence}` : "";
        break;
      }
      case "a": {
        const href = attr(n.attrs, "href");
        const text = inner();
        out += href && /^(https?:|mailto:)/i.test(href.trim()) && text.trim()
          ? `[${text}](${href.trim().replace(/[()\s]/g, encodeURIComponent)})`
          : text;
        break;
      }
      default:
        // Unknown inline tag: keep its text. A stray block tag adds a space.
        out += inner() + (BLOCK_TAGS.has(n.tag) ? " " : "");
    }
  }
  return out;
}

/** Plain text of a subtree (used for code, where nothing is escaped). */
function textOf(nodes: Node[]): string {
  return nodes
    .map((n) => (n.type === "text" ? n.text : n.tag === "br" ? "\n" : textOf(n.children)))
    .join("");
}

// trim() only touches the ends, so hard breaks ("  \n") in the middle survive.
const tidy = (s: string): string => escapeLineStarts(s.trim());

/** Renders child nodes as a list of Markdown blocks. */
function renderBlocks(nodes: Node[]): string[] {
  const blocks: string[] = [];
  let buffer: Node[] = [];
  const flush = () => {
    const text = tidy(renderInline(buffer));
    if (text) blocks.push(text);
    buffer = [];
  };
  for (const n of nodes) {
    if (!isBlock(n)) {
      buffer.push(n);
      continue;
    }
    flush();
    switch (n.tag) {
      case "h1":
      case "h2":
      case "h3":
      case "h4":
      case "h5":
      case "h6": {
        const text = renderInline(n.children).replace(/\s*\n\s*/g, " ").trim();
        if (text) blocks.push(`${"#".repeat(Number(n.tag[1]))} ${text}`);
        break;
      }
      case "ul":
      case "ol": {
        const list = renderList(n);
        if (list) blocks.push(list);
        break;
      }
      case "blockquote": {
        const inner = renderBlocks(n.children).join("\n\n");
        if (inner) blocks.push(inner.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n"));
        break;
      }
      case "pre": {
        const raw = decodeEntities(textOf(n.children)).replace(/\n+$/, "");
        if (raw) blocks.push(`\`\`\`\n${raw}\n\`\`\``);
        break;
      }
      case "hr":
        blocks.push("---");
        break;
      case "table": {
        const table = renderTable(n);
        if (table) blocks.push(table);
        break;
      }
      case "li": // li outside a list: treat as a paragraph
      case "p":
      default: {
        // p, div, section, ...: containers of inline content and/or blocks
        if (n.children.some(isBlock)) blocks.push(...renderBlocks(n.children));
        else {
          const text = tidy(renderInline(n.children));
          if (text) blocks.push(text);
        }
      }
    }
  }
  flush();
  return blocks;
}

/**
 * Children of a list item as the Markdown renderer should see them. The editor
 * wraps task items as <li><label><input></label><div>content</div></li>: the
 * label is only the checkbox widget (dropped, the state is read from
 * data-checked) and the div is just a wrapper (unwrapped).
 */
export function listItemChildren(li: ElementNode): Node[] {
  const out: Node[] = [];
  for (const n of li.children) {
    if (n.type === "el" && n.tag === "label") continue;
    if (n.type === "el" && n.tag === "div") out.push(...listItemChildren(n));
    else out.push(n);
  }
  return out;
}

// ---------- tables ----------

const ROW_GROUPS = new Set(["thead", "tbody", "tfoot"]);

function collectRows(nodes: Node[], inHead = false): { cells: ElementNode[]; head: boolean }[] {
  const rows: { cells: ElementNode[]; head: boolean }[] = [];
  for (const n of nodes) {
    if (n.type !== "el") continue;
    if (n.tag === "tr") {
      rows.push({
        cells: n.children.filter((c): c is ElementNode => c.type === "el" && (c.tag === "td" || c.tag === "th")),
        head: inHead,
      });
    } else if (ROW_GROUPS.has(n.tag)) {
      rows.push(...collectRows(n.children, n.tag === "thead"));
    }
  }
  return rows;
}

/** A GFM table cell is one line: blocks and line breaks become <br>, and "|" is escaped. */
function renderCell(cell: ElementNode): string {
  return renderBlocks(cell.children)
    .join("\n")
    .replace(/ {2}\n/g, "\n")
    .split(/\s*\n\s*/)
    .filter(Boolean)
    .join("<br>")
    .replace(/\|/g, "\\|");
}

/**
 * GFM table. GFM needs a header row: the first row is used when all its cells are
 * <th> (or it sits in <thead>), otherwise an empty header row is written. colspan
 * and rowspan have no GFM equivalent, so the covered cells become empty ones and
 * the text stays in the top-left cell. Lists inside a cell are flattened to text.
 */
function renderTable(table: ElementNode): string {
  const rows = collectRows(table.children);
  if (rows.length === 0) return "";

  const carry: number[] = []; // rows still covered by a rowspan, per column
  const grid: string[][] = rows.map((row) => {
    const line: string[] = [];
    const fill = () => {
      while ((carry[line.length] ?? 0) > 0) {
        carry[line.length]--;
        line.push("");
      }
    };
    for (const cell of row.cells) {
      fill();
      const colspan = Math.max(1, parseInt(attr(cell.attrs, "colspan") ?? "1", 10) || 1);
      const rowspan = Math.max(1, parseInt(attr(cell.attrs, "rowspan") ?? "1", 10) || 1);
      for (let i = 0; i < colspan; i++) {
        if (rowspan > 1) carry[line.length] = rowspan - 1;
        line.push(i === 0 ? renderCell(cell) : "");
      }
    }
    fill();
    return line;
  });

  const width = Math.max(...grid.map((r) => r.length));
  if (width === 0) return "";
  const firstRow = rows[0];
  const hasHeader = firstRow.head || (firstRow.cells.length > 0 && firstRow.cells.every((c) => c.tag === "th"));
  const body = hasHeader ? grid.slice(1) : grid;
  const header = hasHeader ? grid[0] : [];
  const line = (cells: string[]) =>
    `| ${Array.from({ length: width }, (_, i) => cells[i] ?? "").join(" | ")} |`.replace(/ +\|/g, " |");
  return [line(header), `| ${Array.from({ length: width }, () => "---").join(" | ")} |`, ...body.map(line)].join("\n");
}

function renderList(list: ElementNode): string {
  const ordered = list.tag === "ol";
  const start = ordered ? parseInt(attr(list.attrs, "start") ?? "1", 10) || 1 : 1;
  const taskList = attr(list.attrs, "data-type") === "taskList";
  const lines: string[] = [];
  let index = 0;
  for (const child of list.children) {
    if (child.type !== "el" || child.tag !== "li") continue;
    const isTask = taskList || attr(child.attrs, "data-type") === "taskItem";
    const box = isTask ? (attr(child.attrs, "data-checked") === "true" ? "[x] " : "[ ] ") : "";
    const marker = ordered ? `${start + index}.` : "-";
    index++;
    const indent = " ".repeat(marker.length + 1);

    // Direct inline text and <p> become paragraphs; nested lists render below them.
    const paragraphs: string[] = [];
    const nested: string[] = [];
    let buffer: Node[] = [];
    const flush = () => {
      const text = tidy(renderInline(buffer));
      if (text) paragraphs.push(text);
      buffer = [];
    };
    for (const n of listItemChildren(child)) {
      if (n.type === "el" && (n.tag === "ul" || n.tag === "ol")) {
        flush();
        const sub = renderList(n);
        if (sub) nested.push(sub);
      } else if (n.type === "el" && n.tag === "p") {
        flush();
        const text = tidy(renderInline(n.children));
        if (text) paragraphs.push(text);
      } else if (isBlock(n)) {
        flush();
        paragraphs.push(...renderBlocks([n]));
      } else {
        buffer.push(n);
      }
    }
    flush();

    const head = (paragraphs[0] ?? "").split("\n").join(`\n${indent}`);
    lines.push(`${marker} ${box}${head}`.trimEnd());
    for (const p of paragraphs.slice(1)) lines.push("", `${indent}${p.split("\n").join(`\n${indent}`)}`);
    for (const sub of nested) lines.push(sub.split("\n").map((l) => `${indent}${l}`).join("\n"));
  }
  return lines.join("\n");
}

/** Converts editor HTML to Markdown. Always ends with a single newline (or is empty). */
export function htmlToMarkdown(html: string): string {
  const md = renderBlocks(parse(html ?? "")).join("\n\n");
  return md ? `${md}\n` : "";
}

/** ASCII-safe file name (without extension) built from a document title. */
export function safeFilename(title: string): string {
  const cleaned = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._ -]+/g, "-")
    .replace(/\s+/g, " ")
    .replace(/-{2,}/g, "-")
    .replace(/^[\s.-]+|[\s.-]+$/g, "")
    .slice(0, 80)
    .trim();
  return cleaned || "document";
}
