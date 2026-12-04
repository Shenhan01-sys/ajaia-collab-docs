// Server-side defence in depth for stored document HTML.
//
// This is NOT a full HTML sanitizer. The main protection is on the client: the
// editor and the version preview load content through the ProseMirror schema,
// which drops every tag and attribute it does not know. This function only
// removes the obvious script vectors before the HTML is stored, so a hand-made
// API request cannot park a payload in the database. It is a regex pass, so it
// can miss exotic markup; it must not be the only line of defence.
//
// Removed: script, style, iframe, frame, frameset, object, embed, applet, link,
// meta, base and noscript elements (with their content when they have any);
// every on* event handler attribute; href, src, action, formaction, poster,
// background, xlink:href and data attributes whose value starts with
// javascript:, vbscript: or data: (after entities and whitespace are
// normalised); srcdoc; style attributes that call expression() or javascript:.
// Attributes such as data-type and data-checked are left alone.

import { MAX_IMAGE_BYTES } from "./types";

const BLOCK_TAGS = "script|style|iframe|frame|frameset|object|applet|noscript";
const ALL_TAGS = `${BLOCK_TAGS}|embed|link|meta|base`;

const PAIRED = new RegExp(`<(${BLOCK_TAGS})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`, "gi");
const LOOSE = new RegExp(`<\\/?(?:${ALL_TAGS})\\b[^>]*>?`, "gi");
const TAG = /<([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;

const ENTITY = /&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);?/g;
const NAMED: Record<string, string> = {
  colon: ":",
  tab: "\t",
  newline: "\n",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeForCheck(raw: string): string {
  return raw.replace(ENTITY, (whole, body: string) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      try {
        return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
      } catch {
        return whole;
      }
    }
    return NAMED[body.toLowerCase()] ?? whole;
  });
}

/** True when an attribute value is a javascript:, vbscript: or data: URL. */
function isScriptUrl(value: string): boolean {
  // Browsers ignore whitespace and control characters inside the scheme.
  const cleaned = decodeForCheck(value).replace(/[\u0000- \u007f-\u009f]+/g, "").toLowerCase();
  return /^(?:javascript|vbscript|data):/.test(cleaned);
}

const URL_ATTRS = new Set([
  "href",
  "src",
  "action",
  "formaction",
  "poster",
  "background",
  "xlink:href",
  "data",
]);

// One attribute per match, so a quoted value is always consumed as a whole.
const ATTR = /([\s/]+)([^\s"'<>/=]+)(?:(\s*=\s*)("[^"]*"|'[^']*'|[^\s>]+))?/g;

const unquote = (v: string): string =>
  (v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")) ? v.slice(1, -1) : v;

function hasScriptCss(css: string): boolean {
  const flat = decodeForCheck(css).replace(/\s+/g, "").toLowerCase();
  return flat.includes("expression(") || flat.includes("javascript:");
}

const SAFE_RASTER_DATA_IMAGE = /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,([A-Za-z0-9+/=]+)$/i;

/** Decoded byte length of a base64 string without allocating a full Buffer. */
function base64ByteLength(b64: string): number {
  const padding = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - padding;
}

/** True when value is an inline raster image data URL (png/jpeg/gif/webp) within MAX_IMAGE_BYTES. */
export function isAllowedRasterImageDataUrl(value: string): boolean {
  const trimmed = decodeForCheck(value).replace(/[\u0000-\u0020\u007f-\u009f]+/g, "");
  const m = SAFE_RASTER_DATA_IMAGE.exec(trimmed);
  if (!m) return false;
  const b64 = m[1];
  if (b64.length % 4 !== 0) return false;
  const bytes = base64ByteLength(b64);
  return bytes > 0 && bytes <= MAX_IMAGE_BYTES;
}

/** Returns an error message when HTML contains a disallowed or oversized data:image URL (e.g. SVG or >1 MB). */
export function findInvalidInlineImageError(html: string): string | null {
  TAG.lastIndex = 0;
  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = TAG.exec(html))) {
    const tagName = tagMatch[1].toLowerCase();
    const attrs = tagMatch[2];
    ATTR.lastIndex = 0;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = ATTR.exec(attrs))) {
      const name = attrMatch[2].toLowerCase();
      const rawVal = attrMatch[4] === undefined ? "" : unquote(attrMatch[4]);
      if (tagName === "img" && name === "src") {
        const cleaned = decodeForCheck(rawVal).replace(/[\u0000-\u0020\u007f-\u009f]+/g, "").toLowerCase();
        if (cleaned.startsWith("data:image/") && !isAllowedRasterImageDataUrl(rawVal)) {
          return "Only PNG, JPEG, GIF, and WebP images up to 1 MB are allowed";
        }
      }
    }
  }
  return null;
}

function cleanAttrs(tagName: string, attrs: string): string {
  return attrs.replace(ATTR, (whole: string, _sep: string, name: string, _eq: string, value?: string) => {
    const n = name.toLowerCase();
    const v = value === undefined ? "" : unquote(value);
    if (n.startsWith("on") || n === "srcdoc") return "";
    if (URL_ATTRS.has(n) && isScriptUrl(v)) {
      if (tagName === "img" && n === "src" && isAllowedRasterImageDataUrl(v)) return whole;
      return "";
    }
    if (n === "style" && hasScriptCss(v)) return "";
    return whole;
  });
}

export function stripDangerousHtml(html: string): string {
  let out = html;
  // Repeat until stable so reassembled markup such as "<scr<script></script>ipt>" is caught.
  for (let i = 0; i < 10; i++) {
    const before = out;
    out = out
      .replace(PAIRED, "")
      .replace(LOOSE, "")
      .replace(TAG, (_whole, name: string, attrs: string) => `<${name}${cleanAttrs(name.toLowerCase(), attrs)}>`);
    if (out === before) break;
  }
  return out;
}
