// Editor schema. Everything the toolbar can produce (and everything an upload
// can bring in) must be listed here, otherwise it is dropped on reload.
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import { CharacterCount, Selection } from "@tiptap/extensions";
import StarterKit from "@tiptap/starter-kit";
import { LineHeight } from "../editor-addons/line-height";

export function editorExtensions({ canEdit }: { canEdit: boolean }) {
  return [
    // All StarterKit nodes stay enabled so imported quotes, code and links survive.
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: !canEdit, defaultProtocol: "https" },
    }),
    TextStyleKit.configure({ lineHeight: false }),
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    TaskList,
    TaskItem.configure({ nested: true }),
    TableKit,
    Image,
    LineHeight,
    CharacterCount,
    // Keeps the selection visible while a toolbar popover has the focus.
    Selection,
  ];
}
