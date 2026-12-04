import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
  type IBorderOptions,
  type IParagraphOptions,
  type IRunStylePropertiesOptions,
  type ParagraphChild,
} from "docx";
import {
  attr,
  decodeEntities,
  isBlock,
  listItemChildren,
  parse,
  type ElementNode,
  type Node,
} from "./export";

const DROP_CONTENT_TAGS = new Set(["script", "style", "head", "template"]);
const ROW_GROUPS = new Set(["thead", "tbody", "tfoot"]);
const MAX_IMAGE_WIDTH_PX = 520;
const ORDERED_LIST_REF = "ordered-list";

type AlignmentValue = (typeof AlignmentType)[keyof typeof AlignmentType];
type HeadingValue = (typeof HeadingLevel)[keyof typeof HeadingLevel];

interface InlineStyle {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
  strike?: boolean;
  subScript?: boolean;
  superScript?: boolean;
  code?: boolean;
  color?: string;
  size?: number;
  font?: string;
  shadingFill?: string;
  boldByDefault?: boolean;
}

interface BlockStyle {
  indentLeft?: number;
  leftBorder?: IBorderOptions;
  shadingFill?: string;
}

interface ExportContext {
  nextOlInstance: () => number;
}

const NAMED_COLORS: Record<string, string> = {
  black: "000000",
  white: "FFFFFF",
  red: "FF0000",
  green: "008000",
  blue: "0000FF",
  yellow: "FFFF00",
  orange: "FFA500",
  purple: "800080",
  gray: "808080",
  grey: "808080",
};

function parseCssDeclarations(styleAttr: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!styleAttr) return out;
  for (const part of styleAttr.split(";")) {
    const idx = part.indexOf(":");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim().toLowerCase();
    const val = part.slice(idx + 1).trim();
    if (key && val) out[key] = val;
  }
  return out;
}

function cssColorToHex(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (NAMED_COLORS[v]) return NAMED_COLORS[v];
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(v);
  if (hex) {
    const digits = hex[1];
    if (digits.length === 3) {
      return `${digits[0]}${digits[0]}${digits[1]}${digits[1]}${digits[2]}${digits[2]}`.toUpperCase();
    }
    return digits.slice(0, 6).toUpperCase();
  }
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i.exec(v);
  if (rgb) {
    const toHex = (s: string) => Math.max(0, Math.min(255, Number(s))).toString(16).padStart(2, "0").toUpperCase();
    return `${toHex(rgb[1])}${toHex(rgb[2])}${toHex(rgb[3])}`;
  }
  return undefined;
}

function cssFontSizeToHalfPoints(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const m = /^(\d+(?:\.\d+)?)\s*(pt|px)?$/i.exec(raw.trim());
  if (!m) return undefined;
  const num = Number(m[1]);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  const unit = (m[2] ?? "px").toLowerCase();
  const pt = unit === "pt" ? num : num * 0.75;
  const halfPts = Math.round(pt * 2);
  return Math.max(8, Math.min(144, halfPts));
}

function cssFontFamily(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const first = raw.split(",")[0]?.trim().replace(/^["']|["']$/g, "");
  return first || undefined;
}

function parseAlignment(align: string | undefined | null): AlignmentValue | undefined {
  switch (align?.trim().toLowerCase()) {
    case "left":
      return AlignmentType.LEFT;
    case "center":
      return AlignmentType.CENTER;
    case "right":
      return AlignmentType.RIGHT;
    case "justify":
      return AlignmentType.JUSTIFIED;
    default:
      return undefined;
  }
}

function parseLineSpacing(raw: string | undefined): { line: number } | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  const mult = /^(\d+(?:\.\d+)?)$/.exec(v);
  if (mult) {
    const n = Number(mult[1]);
    if (Number.isFinite(n) && n >= 0.5 && n <= 4) {
      return { line: Math.round(n * 240) };
    }
  }
  return undefined;
}

function applyElementStyle(el: ElementNode, inherited: InlineStyle): InlineStyle {
  const next: InlineStyle = { ...inherited };
  switch (el.tag) {
    case "strong":
    case "b":
      next.bold = true;
      break;
    case "em":
    case "i":
      next.italics = true;
      break;
    case "u":
      next.underline = true;
      break;
    case "s":
    case "del":
    case "strike":
      next.strike = true;
      break;
    case "sub":
      next.subScript = true;
      next.superScript = false;
      break;
    case "sup":
      next.superScript = true;
      next.subScript = false;
      break;
    case "code":
      next.code = true;
      next.font = "Courier New";
      next.shadingFill = next.shadingFill ?? "F1F5F9";
      break;
    case "mark":
      next.shadingFill = "FEF08A";
      break;
    default:
      break;
  }

  const css = parseCssDeclarations(attr(el.attrs, "style"));
  const color = cssColorToHex(css["color"] ?? attr(el.attrs, "data-color") ?? undefined);
  if (color) next.color = color;
  const bg = cssColorToHex(css["background-color"]);
  if (bg) next.shadingFill = bg;
  const size = cssFontSizeToHalfPoints(css["font-size"]);
  if (size) next.size = size;
  const font = cssFontFamily(css["font-family"]);
  if (font) next.font = font;

  return next;
}

function toRunProps(style: InlineStyle): IRunStylePropertiesOptions {
  const bold = style.bold ?? style.boldByDefault;
  return {
    ...(bold ? { bold: true } : {}),
    ...(style.italics ? { italics: true } : {}),
    ...(style.underline ? { underline: { type: UnderlineType.SINGLE } } : {}),
    ...(style.strike ? { strike: true } : {}),
    ...(style.subScript ? { subScript: true } : {}),
    ...(style.superScript ? { superScript: true } : {}),
    ...(style.color ? { color: style.color } : {}),
    ...(style.size ? { size: style.size } : {}),
    ...(style.font ? { font: style.font } : {}),
    ...(style.shadingFill ? { shading: { type: ShadingType.CLEAR, fill: style.shadingFill } } : {}),
  };
}

function textOf(nodes: Node[]): string {
  return nodes
    .map((n) => (n.type === "text" ? n.text : DROP_CONTENT_TAGS.has(n.tag) ? "" : textOf(n.children)))
    .join("");
}

function readImageDimensions(type: "png" | "jpg" | "gif", buf: Buffer): { width: number; height: number } | null {
  try {
    if (type === "png") {
      if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
        const width = buf.readUInt32BE(16);
        const height = buf.readUInt32BE(20);
        if (width > 0 && height > 0) return { width, height };
      }
      return null;
    }
    if (type === "gif") {
      if (buf.length >= 10 && buf.toString("ascii", 0, 3) === "GIF") {
        const width = buf.readUInt16LE(6);
        const height = buf.readUInt16LE(8);
        if (width > 0 && height > 0) return { width, height };
      }
      return null;
    }
    if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
    let i = 2;
    while (i + 3 < buf.length) {
      if (buf[i] !== 0xff) {
        i += 1;
        continue;
      }
      while (i < buf.length && buf[i] === 0xff) i += 1;
      if (i >= buf.length) break;
      const marker = buf[i];
      i += 1;
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
        continue;
      }
      if (i + 1 >= buf.length) break;
      const segLen = buf.readUInt16BE(i);
      if (segLen < 2) break;
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && i + 7 < buf.length) {
        const height = buf.readUInt16BE(i + 3);
        const width = buf.readUInt16BE(i + 5);
        if (width > 0 && height > 0) return { width, height };
        return null;
      }
      i += segLen;
    }
  } catch {
    return null;
  }
  return null;
}

function parsePositiveIntAttr(attrs: string, name: string): number | null {
  const raw = attr(attrs, name);
  if (!raw) return null;
  const n = Number(raw.replace(/px$/i, "").trim());
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

function buildImageChildren(el: ElementNode, style: InlineStyle): ParagraphChild[] {
  const src = (attr(el.attrs, "src") ?? "").trim();
  const alt = decodeEntities(attr(el.attrs, "alt") ?? "").replace(/\s+/g, " ").trim() || "image";
  if (!src) return [];

  const dataMatch = /^data:image\/(png|jpeg|jpg|gif);base64,([A-Za-z0-9+/=\s]+)$/i.exec(src);
  if (dataMatch) {
    const rawMime = dataMatch[1].toLowerCase();
    const imgType: "png" | "jpg" | "gif" = rawMime === "jpeg" ? "jpg" : (rawMime as "png" | "jpg" | "gif");
    const buf = Buffer.from(dataMatch[2].replace(/\s+/g, ""), "base64");
    if (buf.length > 0) {
      const parsed = readImageDimensions(imgType, buf);
      let width = parsePositiveIntAttr(el.attrs, "width") ?? parsed?.width ?? 320;
      let height = parsePositiveIntAttr(el.attrs, "height") ?? parsed?.height ?? 200;
      if (parsed && !parsePositiveIntAttr(el.attrs, "height") && parsePositiveIntAttr(el.attrs, "width")) {
        height = Math.max(1, Math.round((width * parsed.height) / parsed.width));
      }
      if (width > MAX_IMAGE_WIDTH_PX) {
        const ratio = MAX_IMAGE_WIDTH_PX / width;
        width = MAX_IMAGE_WIDTH_PX;
        height = Math.max(1, Math.round(height * ratio));
      }
      return [
        new ImageRun({
          type: imgType,
          data: buf,
          transformation: { width, height },
          altText: { name: alt, title: alt, description: alt },
        }),
      ];
    }
  }

  // External images are never fetched server-side (SSRF risk); keep safe links/placeholders.
  if (/^https?:/i.test(src)) {
    return [
      new ExternalHyperlink({
        link: src,
        children: [
          new TextRun({
            text: `[Image: ${alt}]`,
            ...toRunProps(style),
            color: style.color ?? "1155CC",
            underline: { type: UnderlineType.SINGLE },
          }),
        ],
      }),
    ];
  }

  if (/^data:image\//i.test(src)) {
    return [new TextRun({ text: `[Image: ${alt}]`, ...toRunProps(style), italics: true })];
  }
  return [];
}

function buildTextRunsFromElement(nodes: Node[], style: InlineStyle): TextRun[] {
  const runs: TextRun[] = [];
  for (const n of nodes) {
    if (n.type === "text") {
      const decoded = decodeEntities(n.text.replace(/\s+/g, " "));
      if (decoded) runs.push(new TextRun({ text: decoded, ...toRunProps(style) }));
      continue;
    }
    if (DROP_CONTENT_TAGS.has(n.tag)) continue;
    if (n.tag === "br") {
      runs.push(new TextRun({ break: 1 }));
      continue;
    }
    runs.push(...buildTextRunsFromElement(n.children, applyElementStyle(n, style)));
  }
  return runs;
}

function buildInlineChildren(nodes: Node[], style: InlineStyle = {}): ParagraphChild[] {
  const out: ParagraphChild[] = [];
  for (const n of nodes) {
    if (n.type === "text") {
      const decoded = decodeEntities(n.text.replace(/\s+/g, " "));
      if (decoded) {
        out.push(new TextRun({ text: decoded, ...toRunProps(style) }));
      }
      continue;
    }
    if (DROP_CONTENT_TAGS.has(n.tag)) continue;
    if (n.tag === "br") {
      out.push(new TextRun({ break: 1 }));
      continue;
    }
    if (n.tag === "img") {
      out.push(...buildImageChildren(n, style));
      continue;
    }
    if (n.tag === "a") {
      const href = (attr(n.attrs, "href") ?? "").trim();
      const childStyle = applyElementStyle(n, style);
      if (href && /^(https?:|mailto:)/i.test(href)) {
        const linkRuns = buildTextRunsFromElement(n.children, {
          ...childStyle,
          color: childStyle.color ?? "1155CC",
          underline: true,
        });
        if (linkRuns.length > 0) {
          out.push(new ExternalHyperlink({ link: href, children: linkRuns }));
          continue;
        }
      }
      out.push(...buildInlineChildren(n.children, childStyle));
      continue;
    }
    out.push(...buildInlineChildren(n.children, applyElementStyle(n, style)));
  }
  return out;
}

function headingForTag(tag: string): HeadingValue | undefined {
  switch (tag) {
    case "h1":
      return HeadingLevel.HEADING_1;
    case "h2":
      return HeadingLevel.HEADING_2;
    case "h3":
      return HeadingLevel.HEADING_3;
    case "h4":
      return HeadingLevel.HEADING_4;
    case "h5":
      return HeadingLevel.HEADING_5;
    case "h6":
      return HeadingLevel.HEADING_6;
    default:
      return undefined;
  }
}

function paragraphOptionsFromElement(el: ElementNode | null, blockStyle: BlockStyle): Partial<IParagraphOptions> {
  const css = el ? parseCssDeclarations(attr(el.attrs, "style")) : {};
  const alignment = parseAlignment(css["text-align"] ?? (el ? attr(el.attrs, "align") : null));
  const spacing = parseLineSpacing(css["line-height"]);
  const rawIndent = el ? Number(attr(el.attrs, "data-indent")) : 0;
  const paraIndent = Number.isFinite(rawIndent) && rawIndent > 0 ? Math.min(8, Math.floor(rawIndent)) * 360 : 0;
  const totalIndent = (blockStyle.indentLeft ?? 0) + paraIndent;
  const indent = totalIndent > 0 ? { left: totalIndent } : undefined;
  const border = blockStyle.leftBorder ? { left: blockStyle.leftBorder } : undefined;
  const shading = blockStyle.shadingFill ? { type: ShadingType.CLEAR, fill: blockStyle.shadingFill } : undefined;
  return {
    ...(alignment ? { alignment } : {}),
    ...(spacing ? { spacing } : {}),
    ...(indent ? { indent } : {}),
    ...(border ? { border } : {}),
    ...(shading ? { shading } : {}),
  };
}

function renderList(
  listEl: ElementNode,
  depth: number,
  inlineStyle: InlineStyle,
  blockStyle: BlockStyle,
  ctx: ExportContext,
): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = [];
  const isOrdered = listEl.tag === "ol";
  const isTaskList = attr(listEl.attrs, "data-type") === "taskList";
  const olInstance = isOrdered ? ctx.nextOlInstance() : 0;
  const level = Math.min(8, Math.max(0, depth));

  for (const child of listEl.children) {
    if (child.type !== "el" || child.tag !== "li") continue;
    const isTaskItem = isTaskList || attr(child.attrs, "data-type") === "taskItem" || attr(child.attrs, "data-checked") !== null;
    const checked = attr(child.attrs, "data-checked") === "true";
    const children = listItemChildren(child);

    let firstParagraphEmitted = false;
    let inlineBuf: Node[] = [];

    const makeListParagraphProps = (el: ElementNode | null): Partial<IParagraphOptions> => {
      const base = paragraphOptionsFromElement(el, blockStyle);
      if (isTaskItem) {
        const extraIndent = (depth + 1) * 360;
        return {
          ...base,
          indent: { left: (blockStyle.indentLeft ?? 0) + extraIndent },
        };
      }
      if (!firstParagraphEmitted) {
        if (isOrdered) {
          return {
            ...base,
            numbering: { reference: ORDERED_LIST_REF, level, instance: olInstance },
          };
        }
        return {
          ...base,
          bullet: { level },
        };
      }
      return {
        ...base,
        indent: { left: (blockStyle.indentLeft ?? 0) + (level + 1) * 720 },
      };
    };

    const emitRunsParagraph = (runs: ParagraphChild[], el: ElementNode | null) => {
      const prefixRuns: ParagraphChild[] =
        isTaskItem && !firstParagraphEmitted
          ? [new TextRun({ text: `${checked ? "☑" : "☐"} `, ...toRunProps(inlineStyle) })]
          : [];
      const props = makeListParagraphProps(el);
      firstParagraphEmitted = true;
      out.push(new Paragraph({ ...props, children: [...prefixRuns, ...runs] }));
    };

    const flushInline = () => {
      if (inlineBuf.length === 0) return;
      const runs = buildInlineChildren(inlineBuf, inlineStyle);
      inlineBuf = [];
      if (runs.length > 0) emitRunsParagraph(runs, null);
    };

    for (const itemChild of children) {
      if (!isBlock(itemChild)) {
        inlineBuf.push(itemChild);
        continue;
      }
      flushInline();
      if (itemChild.tag === "ul" || itemChild.tag === "ol") {
        if (!firstParagraphEmitted) {
          emitRunsParagraph([], null);
        }
        out.push(...renderList(itemChild, depth + 1, inlineStyle, blockStyle, ctx));
      } else if (itemChild.tag === "p" && !itemChild.children.some(isBlock)) {
        const runs = buildInlineChildren(itemChild.children, applyElementStyle(itemChild, inlineStyle));
        if (runs.length > 0 || !firstParagraphEmitted) {
          emitRunsParagraph(runs, itemChild);
        }
      } else {
        const nestedBlocks = renderBlocks([itemChild], inlineStyle, {
          ...blockStyle,
          indentLeft: (blockStyle.indentLeft ?? 0) + (level + 1) * 360,
        }, ctx);
        out.push(...nestedBlocks);
        firstParagraphEmitted = true;
      }
    }
    flushInline();
  }
  return out;
}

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

const CELL_BORDER: IBorderOptions = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: "CBD5E1",
};

function renderTable(tableEl: ElementNode, inlineStyle: InlineStyle, ctx: ExportContext): Table | null {
  const rawRows = collectRows(tableEl.children).filter((r) => r.cells.length > 0);
  if (rawRows.length === 0) return null;

  const rows = rawRows.map(({ cells, head }) => {
    const isHeaderRow = head || cells.every((c) => c.tag === "th");
    const tableCells = cells.map((cell) => {
      const colSpanRaw = Number(attr(cell.attrs, "colspan") ?? "1");
      const rowSpanRaw = Number(attr(cell.attrs, "rowspan") ?? "1");
      const columnSpan = Number.isFinite(colSpanRaw) && colSpanRaw > 1 ? Math.floor(colSpanRaw) : undefined;
      const rowSpan = Number.isFinite(rowSpanRaw) && rowSpanRaw > 1 ? Math.floor(rowSpanRaw) : undefined;

      const cellStyle: InlineStyle = {
        ...inlineStyle,
        ...(cell.tag === "th" || head ? { boldByDefault: true } : {}),
      };
      const cellBlocks = renderBlocks(cell.children, cellStyle, {}, ctx);
      const children = cellBlocks.length > 0 ? cellBlocks : [new Paragraph("")];

      const css = parseCssDeclarations(attr(cell.attrs, "style"));
      const bgHex = cssColorToHex(css["background-color"] ?? attr(cell.attrs, "bgcolor") ?? undefined);
      const shading =
        bgHex
          ? { type: ShadingType.CLEAR, fill: bgHex }
          : cell.tag === "th" || head
            ? { type: ShadingType.CLEAR, fill: "F1F5F9" }
            : undefined;

      return new TableCell({
        children,
        ...(columnSpan ? { columnSpan } : {}),
        ...(rowSpan ? { rowSpan } : {}),
        ...(shading ? { shading } : {}),
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        borders: {
          top: CELL_BORDER,
          bottom: CELL_BORDER,
          left: CELL_BORDER,
          right: CELL_BORDER,
        },
      });
    });

    return new TableRow({
      children: tableCells,
      ...(isHeaderRow ? { tableHeader: true } : {}),
    });
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: CELL_BORDER,
      bottom: CELL_BORDER,
      left: CELL_BORDER,
      right: CELL_BORDER,
      insideHorizontal: CELL_BORDER,
      insideVertical: CELL_BORDER,
    },
    rows,
  });
}

function renderPre(el: ElementNode, blockStyle: BlockStyle): Paragraph {
  const raw = decodeEntities(textOf(el.children)).replace(/\n+$/, "");
  const lines = raw.split("\n");
  const children: ParagraphChild[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (i > 0) children.push(new TextRun({ break: 1 }));
    if (lines[i].length > 0) {
      children.push(
        new TextRun({
          text: lines[i],
          font: "Courier New",
          size: 20,
        }),
      );
    }
  }
  return new Paragraph({
    indent: { left: (blockStyle.indentLeft ?? 0) + 180 },
    shading: { type: ShadingType.CLEAR, fill: "F8FAFC" },
    border: {
      top: CELL_BORDER,
      bottom: CELL_BORDER,
      left: CELL_BORDER,
      right: CELL_BORDER,
    },
    spacing: { before: 120, after: 120 },
    children,
  });
}

function renderBlocks(
  nodes: Node[],
  inlineStyle: InlineStyle,
  blockStyle: BlockStyle,
  ctx: ExportContext,
): (Paragraph | Table)[] {
  const blocks: (Paragraph | Table)[] = [];
  let buffer: Node[] = [];

  const flush = () => {
    if (buffer.length === 0) return;
    const runs = buildInlineChildren(buffer, inlineStyle);
    buffer = [];
    if (runs.length > 0) {
      blocks.push(
        new Paragraph({
          ...paragraphOptionsFromElement(null, blockStyle),
          children: runs,
        }),
      );
    }
  };

  for (const n of nodes) {
    if (n.type === "el" && DROP_CONTENT_TAGS.has(n.tag)) continue;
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
        const heading = headingForTag(n.tag);
        const runs = buildInlineChildren(n.children, applyElementStyle(n, inlineStyle));
        if (runs.length > 0) {
          blocks.push(
            new Paragraph({
              heading,
              ...paragraphOptionsFromElement(n, blockStyle),
              children: runs,
            }),
          );
        }
        break;
      }
      case "ul":
      case "ol":
        blocks.push(...renderList(n, 0, inlineStyle, blockStyle, ctx));
        break;
      case "blockquote": {
        const quoteStyle: BlockStyle = {
          ...blockStyle,
          indentLeft: (blockStyle.indentLeft ?? 0) + 720,
          leftBorder: { style: BorderStyle.SINGLE, size: 12, space: 8, color: "CBD5E1" },
        };
        blocks.push(...renderBlocks(n.children, { ...inlineStyle, italics: inlineStyle.italics }, quoteStyle, ctx));
        break;
      }
      case "pre":
        blocks.push(renderPre(n, blockStyle));
        break;
      case "hr":
        blocks.push(new Paragraph({ thematicBreak: true, children: [] }));
        break;
      case "table": {
        const table = renderTable(n, inlineStyle, ctx);
        if (table) blocks.push(table);
        break;
      }
      case "li":
      case "p":
      default: {
        if (n.children.some(isBlock)) {
          blocks.push(...renderBlocks(n.children, applyElementStyle(n, inlineStyle), blockStyle, ctx));
        } else {
          const runs = buildInlineChildren(n.children, applyElementStyle(n, inlineStyle));
          blocks.push(
            new Paragraph({
              ...paragraphOptionsFromElement(n, blockStyle),
              children: runs,
            }),
          );
        }
      }
    }
  }
  flush();
  return blocks;
}

function buildOrderedNumberingLevels() {
  return Array.from({ length: 9 }, (_, level) => ({
    level,
    format: LevelFormat.DECIMAL,
    text: `%${level + 1}.`,
    alignment: AlignmentType.LEFT,
    style: {
      paragraph: {
        indent: { left: 720 * (level + 1), hanging: 360 },
      },
    },
  }));
}

/** Converts editor HTML into a styled .docx Buffer without external network fetches. */
export async function htmlToDocxBuffer(html: string, title?: string): Promise<Buffer> {
  let olCounter = 0;
  const ctx: ExportContext = {
    nextOlInstance: () => {
      olCounter += 1;
      return olCounter;
    },
  };

  const blocks = renderBlocks(parse(html), {}, {}, ctx);
  const children = blocks.length > 0 ? blocks : [new Paragraph("")];

  const doc = new Document({
    title: title?.trim() || "Document",
    numbering: {
      config: [
        {
          reference: ORDERED_LIST_REF,
          levels: buildOrderedNumberingLevels(),
        },
      ],
    },
    sections: [
      {
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
