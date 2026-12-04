// Adapted from sanidhyy/google-docs-clone (MIT). See THIRD_PARTY_NOTICES.md.
import { Extension, type CommandProps } from "@tiptap/core";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    lineHeight: { setLineHeight: (value: string) => ReturnType; unsetLineHeight: () => ReturnType };
  }
}

export const LINE_HEIGHTS = ["1", "1.15", "1.5", "2"] as const;
export const LineHeight = Extension.create({
  name: "lineHeight",
  addGlobalAttributes() {
    return [{ types: ["paragraph", "heading"], attributes: { lineHeight: {
      default: null,
      parseHTML: element => LINE_HEIGHTS.includes(element.style.lineHeight as typeof LINE_HEIGHTS[number]) ? element.style.lineHeight : null,
      renderHTML: attributes => LINE_HEIGHTS.includes(attributes.lineHeight) ? { style: `line-height: ${attributes.lineHeight}` } : {},
    } } }];
  },
  addCommands() {
    const apply = (value: string | null) => ({ tr, state, dispatch }: CommandProps) => {
      const { from, to } = state.selection;
      state.doc.nodesBetween(from, to, (node, pos) => {
        if (node.type.name === "paragraph" || node.type.name === "heading") tr.setNodeMarkup(pos, undefined, { ...node.attrs, lineHeight: value });
      });
      if (dispatch) dispatch(tr);
      return true;
    };
    return { setLineHeight: value => props => LINE_HEIGHTS.includes(value as typeof LINE_HEIGHTS[number]) && apply(value)(props), unsetLineHeight: () => apply(null) };
  },
});
