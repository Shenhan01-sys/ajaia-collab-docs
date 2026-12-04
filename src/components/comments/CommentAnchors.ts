import { Extension, type Editor } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { CommentEntry } from "@/lib/types";

type Anchor = Pick<CommentEntry, "id" | "quote" | "resolved">;
const key = new PluginKey<Anchor[]>("commentAnchors");
export const COMMENT_ANCHOR_EVENT = "ajaia:comment-anchor";

export function findCommentQuote(doc: ProseMirrorNode, quote: string): { from: number; to: number } | null {
  let found: { from: number; to: number } | null = null;
  if (!quote) return null;
  doc.descendants((node, pos) => {
    if (!node.isTextblock || found) return !found;
    const text = node.textBetween(0, node.content.size, "\n", "\n");
    const index = text.indexOf(quote);
    if (index !== -1) found = { from: pos + 1 + index, to: pos + 1 + index + quote.length };
    return false;
  });
  return found;
}

export const CommentAnchors = Extension.create({
  name: "commentAnchors",
  addProseMirrorPlugins() {
    return [new Plugin<Anchor[]>({
      key,
      state: { init: () => [], apply: (transaction, previous) => transaction.getMeta(key) ?? previous },
      props: {
        decorations(state) {
          const decorations: Decoration[] = [];
          for (const comment of key.getState(state) ?? []) {
            if (comment.resolved) continue;
            const match = findCommentQuote(state.doc, comment.quote);
            if (match) decorations.push(Decoration.inline(match.from, match.to, { class: "comment-anchor", style: "background-color: #fef08a; border-bottom: 2px solid #ca8a04; cursor: pointer;", "data-comment-id": comment.id }));
          }
          return DecorationSet.create(state.doc, decorations);
        },
        handleClick(view, _pos, event) {
          const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-comment-id]") : null;
          if (!target || !view.dom.contains(target) || !target.dataset.commentId) return false;
          view.dom.dispatchEvent(new CustomEvent(COMMENT_ANCHOR_EVENT, { bubbles: true, detail: { id: target.dataset.commentId } }));
          return true;
        },
      },
    })];
  },
});

/** Refresh decorations without modifying document content or undo history. */
export function setCommentAnchors(editor: Editor, comments: Anchor[]) {
  if (!editor.isDestroyed && key.getState(editor.state)) editor.view.dispatch(editor.state.tr.setMeta(key, comments).setMeta("addToHistory", false));
}

/** Scroll the editor to the first matching quote; returns false if it is absent. */
export function scrollToCommentAnchor(editor: Editor, id: string): boolean {
  const anchors = editor.view.dom.querySelectorAll<HTMLElement>("[data-comment-id]");
  const target = Array.from(anchors).find(element => element.dataset.commentId === id);
  if (!target) return false;
  target.scrollIntoView({ block: "center", behavior: "auto" });
  return true;
}
