// Editor schema. Everything the toolbar can produce (and everything an upload
// can bring in) must be listed here, otherwise it is dropped on reload.
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { TableKit } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import { CharacterCount, Selection } from "@tiptap/extensions";
import StarterKit from "@tiptap/starter-kit";
import { LineHeight } from "../editor-addons/line-height";
import { HeadingAnchor, PageBreak, TableOfContents } from "./blocks";
import { Indent } from "./indent";
import { SuggestionDelete, SuggestionInsert } from "./suggestions";

export function editorExtensions({
  canEdit,
  collab = false,
}: {
  canEdit: boolean;
  /** Co-editing brings its own undo/redo, so the local history is left out. */
  collab?: boolean;
}) {
  return [
    // All StarterKit nodes stay enabled so imported quotes, code and links survive.
    StarterKit.configure({
      // Each client would add its own empty last paragraph to the shared document, so it stacks up.
      ...(collab && { undoRedo: false as const, trailingNode: false as const }),
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: !canEdit, defaultProtocol: "https" },
    }),
    TextStyleKit.configure({ lineHeight: false }),
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    TaskList,
    TaskItem.configure({ nested: true }),
    TableKit,
    Image.configure({ allowBase64: true }),
    LineHeight,
    Indent,
    // A character is raised or lowered, never both.
    Superscript.extend({ excludes: "superscript subscript" }),
    Subscript.extend({ excludes: "superscript subscript" }),
    PageBreak,
    HeadingAnchor,
    TableOfContents,
    SuggestionInsert,
    SuggestionDelete,
    CharacterCount,
    // Keeps the selection visible while a toolbar popover has the focus.
    Selection,
  ];
}
