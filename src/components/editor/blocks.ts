// Document features TipTap does not ship: page breaks and a table of contents.
import { Extension, Node, mergeAttributes } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    pageBreak: { insertPageBreak: () => ReturnType };
    tableOfContents: {
      insertTableOfContents: () => ReturnType;
      /** Rebuilds every table of contents from the current H1–H3 headings. */
      updateTableOfContents: () => ReturnType;
    };
  }
}

export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,
  parseHTML: () => [{ tag: "div[data-page-break]" }],
  renderHTML: ({ HTMLAttributes }) => [
    "div",
    mergeAttributes(HTMLAttributes, { "data-page-break": "true" }),
  ],
  addCommands() {
    return {
      insertPageBreak:
        () =>
        ({ commands }) =>
          commands.insertContent([{ type: this.name }, { type: "paragraph" }]),
    };
  },
});

export interface TocItem {
  anchor: string;
  level: number;
  text: string;
}

const ANCHOR = /^h-[a-z0-9]{4,12}$/;
const EMPTY_TOC = "Add headings (Heading 1–3), then click Update.";

/** Gives headings a stable id, so table of contents links can point at them. */
export const HeadingAnchor = Extension.create({
  name: "headingAnchor",
  addGlobalAttributes: () => [
    {
      types: ["heading"],
      attributes: {
        anchor: {
          default: null,
          keepOnSplit: false,
          parseHTML: (element) => (ANCHOR.test(element.id) ? element.id : null),
          renderHTML: (attributes) => (attributes.anchor ? { id: attributes.anchor } : {}),
        },
      },
    },
  ],
});

/** Assigns missing or duplicated heading ids and returns the list of headings. */
function collectHeadings(tr: Transaction): TocItem[] {
  const items: TocItem[] = [];
  const used = new Set<string>();
  tr.doc.descendants((node, pos) => {
    if (node.type.name !== "heading") return true;
    const text = node.textContent.trim();
    if (!text || node.attrs.level > 3) return false;
    let anchor: string = node.attrs.anchor;
    if (!anchor || used.has(anchor)) {
      anchor = `h-${Math.random().toString(36).slice(2, 10).padEnd(8, "0")}`;
      // Changing attributes keeps all positions, so the walk stays valid.
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, anchor });
    }
    used.add(anchor);
    items.push({ anchor, level: node.attrs.level, text });
    return false;
  });
  return items;
}

function readItems(element: HTMLElement): TocItem[] {
  return Array.from(element.querySelectorAll("li")).flatMap((li) => {
    const link = li.querySelector("a");
    const anchor = link?.getAttribute("href")?.slice(1) ?? "";
    const text = li.textContent?.trim() ?? "";
    if (!ANCHOR.test(anchor) || !text) return [];
    const level = Number(li.getAttribute("data-level"));
    return [{ anchor, level: level === 2 || level === 3 ? level : 1, text }];
  });
}

export const TableOfContents = Node.create({
  name: "tableOfContents",
  group: "block",
  atom: true,
  selectable: true,

  addAttributes: () => ({
    items: { default: [], parseHTML: readItems, renderHTML: () => ({}) },
  }),

  parseHTML: () => [{ tag: "div[data-toc]" }],

  // Stored as a plain list of links, which also reads well in exports.
  renderHTML({ node, HTMLAttributes }) {
    const items = node.attrs.items as TocItem[];
    const attributes = mergeAttributes(HTMLAttributes, { "data-toc": "true" });
    if (items.length === 0) return ["div", attributes];
    return [
      "div",
      attributes,
      [
        "ul",
        ...items.map((item) => [
          "li",
          { "data-level": String(item.level) },
          ["a", { href: `#${item.anchor}` }, item.text],
        ]),
      ],
    ];
  },

  addCommands() {
    return {
      updateTableOfContents:
        () =>
        ({ tr, dispatch }) => {
          if (!dispatch) return true;
          const items = collectHeadings(tr);
          tr.doc.descendants((node, pos) => {
            if (node.type.name === this.name) {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, items });
            }
          });
          return true;
        },
      insertTableOfContents:
        () =>
        ({ chain }) =>
          chain().insertContent({ type: this.name }).updateTableOfContents().run(),
    };
  },

  addNodeView() {
    return ({ node, editor }) => {
      const dom = document.createElement("div");
      dom.setAttribute("data-toc", "true");
      dom.contentEditable = "false";

      const render = (items: TocItem[]) => {
        dom.replaceChildren();
        if (editor.isEditable) {
          const update = document.createElement("button");
          update.type = "button";
          update.className = "toc-update print-hide";
          update.textContent = "Update";
          update.setAttribute("aria-label", "Update table of contents");
          update.addEventListener("click", () => editor.commands.updateTableOfContents());
          dom.append(update);
        }
        if (items.length === 0) {
          const hint = document.createElement("p");
          hint.className = "toc-empty print-hide";
          hint.textContent = EMPTY_TOC;
          dom.append(hint);
          return;
        }
        const list = document.createElement("ul");
        for (const item of items) {
          const li = document.createElement("li");
          li.dataset.level = String(item.level);
          const link = document.createElement("a");
          link.href = `#${item.anchor}`;
          link.textContent = item.text;
          link.addEventListener("click", (event) => {
            event.preventDefault();
            // Scoped to this editor: the history preview holds the same ids.
            editor.view.dom
              .querySelector(`[id="${item.anchor}"]`)
              ?.scrollIntoView({ block: "start" });
          });
          li.append(link);
          list.append(li);
        }
        dom.append(list);
      };
      render(node.attrs.items);

      return {
        dom,
        update: (next) => {
          if (next.type !== node.type) return false;
          render(next.attrs.items);
          return true;
        },
        stopEvent: (event) => Boolean((event.target as Element).closest?.("a, button")),
        ignoreMutation: () => true,
      };
    };
  },
});
