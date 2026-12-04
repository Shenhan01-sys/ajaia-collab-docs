import { Extension } from "@tiptap/core";
import type { EditorState, Transaction } from "@tiptap/pm/state";

export const MAX_INDENT = 8;
export const INDENT_STEP_PX = 28;
const INDENT_TYPES = ["paragraph", "heading"] as const;

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    indent: {
      increaseIndent: () => ReturnType;
      decreaseIndent: () => ReturnType;
      unsetIndent: () => ReturnType;
    };
  }
}

function clampIndent(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(MAX_INDENT, Math.floor(n));
}

/** Adjusts indent level by +1 or -1 on paragraph/heading nodes in selection. */
export function stepIndent(tr: Transaction, state: EditorState, delta: 1 | -1): boolean {
  const { from, to } = state.selection;
  let changed = false;
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name !== "paragraph" && node.type.name !== "heading") return true;
    const cur = clampIndent(node.attrs.indent);
    const next = clampIndent(cur + delta);
    if (next !== cur) {
      changed = true;
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next });
    }
    return false;
  });
  return changed;
}

/** Resets indent level to 0 on paragraph/heading nodes in selection. */
export function clearIndent(tr: Transaction, state: EditorState): boolean {
  const { from, to } = state.selection;
  let changed = false;
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name !== "paragraph" && node.type.name !== "heading") return true;
    if (clampIndent(node.attrs.indent) > 0) {
      changed = true;
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: 0 });
    }
    return false;
  });
  return changed;
}

export const Indent = Extension.create({
  name: "indent",

  addGlobalAttributes() {
    return [
      {
        types: [...INDENT_TYPES],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (element) => {
              const attrVal = element.getAttribute("data-indent");
              if (attrVal !== null) return clampIndent(attrVal);
              const ml = element.style.marginLeft;
              if (ml && ml.endsWith("px")) return clampIndent(Math.round(parseFloat(ml) / INDENT_STEP_PX));
              return 0;
            },
            renderHTML: (attributes) => {
              const level = clampIndent(attributes.indent);
              if (level <= 0) return {};
              return {
                "data-indent": String(level),
                style: `margin-left: ${level * INDENT_STEP_PX}px`,
              };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    const adjust =
      (delta: 1 | -1) =>
      ({
        tr,
        state,
        dispatch,
        commands,
        editor,
      }: {
        tr: Transaction;
        state: EditorState;
        dispatch?: (tr: Transaction) => void;
        commands: import("@tiptap/core").SingleCommands;
        editor: import("@tiptap/core").Editor;
      }) => {
        if (editor.isActive("taskItem")) {
          return delta > 0 ? commands.sinkListItem("taskItem") : commands.liftListItem("taskItem");
        }
        if (editor.isActive("listItem")) {
          return delta > 0 ? commands.sinkListItem("listItem") : commands.liftListItem("listItem");
        }
        const changed = stepIndent(tr, state, delta);
        if (changed && dispatch) dispatch(tr);
        return changed;
      };

    return {
      increaseIndent: () => adjust(1),
      decreaseIndent: () => adjust(-1),
      unsetIndent:
        () =>
        ({ tr, state, dispatch }) => {
          const changed = clearIndent(tr, state);
          if (changed && dispatch) dispatch(tr);
          return changed;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      Tab: () => {
        if (
          this.editor.isActive("table") ||
          this.editor.isActive("listItem") ||
          this.editor.isActive("taskItem")
        ) {
          return false;
        }
        return this.editor.commands.increaseIndent();
      },
      "Shift-Tab": () => {
        if (
          this.editor.isActive("table") ||
          this.editor.isActive("listItem") ||
          this.editor.isActive("taskItem")
        ) {
          return false;
        }
        return this.editor.commands.decreaseIndent();
      },
    };
  },
});
