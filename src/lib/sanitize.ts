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

function cleanAttrs(attrs: string): string {
  return attrs.replace(ATTR, (whole: string, _sep: string, name: string, _eq: string, value?: string) => {
    const n = name.toLowerCase();
    const v = value === undefined ? "" : unquote(value);
    if (n.startsWith("on") || n === "srcdoc") return "";
    if (URL_ATTRS.has(n) && isScriptUrl(v)) return "";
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
      .replace(TAG, (_whole, name: string, attrs: string) => `<${name}${cleanAttrs(attrs)}>`);
    if (out === before) break;
  }
  return out;
}
