"use client";

// What each menu contains. Items that change the document are disabled for
// viewers; downloading, copying and commenting stay available to them.
import type { Editor } from "@tiptap/react";
import { useEffect, useState } from "react";
import type { Role } from "@/lib/types";
import { openFindReplace } from "../editor-addons/find-replace";
import { LINE_HEIGHTS } from "../editor-addons/line-height";
import { Modal, button } from "../ui";
import { MenuBar, type Menu, type MenuItem } from "./MenuBar";
import { SpecialCharactersModal } from "./SpecialCharactersModal";
import { applyCaseTransform, formatTodayDate, insertFootnote } from "./textTools";
import { getWordCountReport, type WordCountReport } from "./wordCount";

export interface EditorMenusProps {
  editor: Editor;
  role: Role;
  onNewDocument: () => void;
  onMakeCopy: () => void;
  onDownloadMarkdown: () => void;
  onDownloadWord: () => void;
  onRename: () => void;
  onHistory: () => void;
  onDelete: () => void;
  onComment: () => void;
}

const SHORTCUTS: [string, string][] = [
  ["Bold", "Ctrl/⌘ + B"],
  ["Italic", "Ctrl/⌘ + I"],
  ["Underline", "Ctrl/⌘ + U"],
  ["Strikethrough", "Ctrl/⌘ + Shift + S"],
  ["Highlight", "Ctrl/⌘ + Shift + H"],
  ["Superscript / Subscript", "Ctrl/⌘ + . / Ctrl/⌘ + ,"],
  ["Insert or edit link", "Ctrl/⌘ + K"],
  ["Normal text", "Ctrl/⌘ + Alt + 0"],
  ["Heading 1, 2, 3", "Ctrl/⌘ + Alt + 1, 2, 3"],
  ["Numbered list", "Ctrl/⌘ + Shift + 7"],
  ["Bulleted list", "Ctrl/⌘ + Shift + 8"],
  ["Checklist", "Ctrl/⌘ + Shift + 9"],
  ["Quote", "Ctrl/⌘ + Shift + B"],
  ["Align left, center, right, justify", "Ctrl/⌘ + Shift + L, E, R, J"],
  ["Indent or outdent paragraph or list item", "Tab / Shift + Tab"],
  ["Next or previous table cell", "Tab / Shift + Tab"],
  ["Undo / Redo", "Ctrl/⌘ + Z / Ctrl/⌘ + Shift + Z"],
  ["Select all", "Ctrl/⌘ + A"],
  ["Find", "Ctrl/⌘ + F"],
  ["Find and replace", "Ctrl + H"],
  ["Print or save as PDF", "Ctrl/⌘ + P"],
  ["Word count", "Ctrl/⌘ + Shift + C"],
  ["Clear formatting", "Ctrl/⌘ + \\"],
  ["Show this list", "Ctrl/⌘ + /"],
];

export function EditorMenus(props: EditorMenusProps) {
  const { editor, role } = props;
  const [helpOpen, setHelpOpen] = useState(false);
  const [charsOpen, setCharsOpen] = useState(false);
  const [footnoteOpen, setFootnoteOpen] = useState(false);
  const [footnoteText, setFootnoteText] = useState("");
  const [wordCount, setWordCount] = useState<WordCountReport | null>(null);
  const readOnly = role === "viewer";

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key === "/") {
        e.preventDefault();
        setHelpOpen(true);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        setWordCount((current) => (current ? null : getWordCountReport(editor)));
      } else if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key === "\\") {
        if (readOnly) return;
        e.preventDefault();
        editor.view.focus();
        editor.chain().focus().unsetAllMarks().clearNodes().unsetTextAlign().unsetLineHeight().unsetIndent().run();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editor, readOnly]);

  // Focus the text at once: TipTap's own focus() waits for a frame, and keys
  // pressed in between would still go to the menu bar.
  const chain = () => {
    editor.view.focus();
    return editor.chain().focus();
  };
  /** An item that edits the document. */
  const edit = (label: string, run: () => void, shortcut?: string): MenuItem => ({
    label,
    shortcut,
    disabled: readOnly,
    onSelect: run,
  });

  // Link and table pickers belong to toolbar buttons; open them after the menu closes.
  const openFromToolbar = (label: string) =>
    setTimeout(() => {
      const button = document.querySelector<HTMLButtonElement>(
        `[role="toolbar"] button[aria-label="${label}"]`,
      );
      // On phones the toolbar scrolls sideways, so bring the button into view first.
      button?.scrollIntoView({ block: "nearest", inline: "center" });
      button?.click();
    }, 0);

  const getMenus = (): Menu[] => [
    {
      label: "File",
      items: [
        { label: "New document", onSelect: props.onNewDocument },
        { label: "Make a copy", onSelect: props.onMakeCopy },
        "separator",
        { label: "Download as Markdown (.md)", onSelect: props.onDownloadMarkdown },
        { label: "Download as Word (.docx)", onSelect: props.onDownloadWord },
        { label: "Download as PDF (print)", shortcut: "Ctrl/⌘ P", onSelect: () => window.print() },
        "separator",
        edit("Rename", props.onRename),
        edit("Version history", props.onHistory),
        "separator",
        { label: "Delete", disabled: role !== "owner", onSelect: props.onDelete },
      ],
    },
    {
      label: "Edit",
      items: [
        {
          label: "Undo",
          shortcut: "Ctrl/⌘ Z",
          disabled: readOnly || !editor.can().undo(),
          onSelect: () => chain().undo().run(),
        },
        {
          label: "Redo",
          shortcut: "Ctrl/⌘ ⇧ Z",
          disabled: readOnly || !editor.can().redo(),
          onSelect: () => chain().redo().run(),
        },
        "separator",
        { label: "Select all", shortcut: "Ctrl/⌘ A", onSelect: () => chain().selectAll().run() },
        "separator",
        { label: "Find", shortcut: "Ctrl/⌘ F", onSelect: () => openFindReplace(false) },
        edit("Find and replace", () => openFindReplace(true), "Ctrl H"),
      ],
    },
    {
      label: "Insert",
      items: [
        edit("Link", () => openFromToolbar("Link"), "Ctrl/⌘ K"),
        {
          label: "Table",
          disabled: readOnly || editor.isActive("table"),
          onSelect: () => openFromToolbar("Insert table"),
        },
        edit("Image", () =>
          // The URL dialog belongs to the toolbar button.
          setTimeout(() => {
            Array.from(document.querySelectorAll<HTMLButtonElement>('[role="toolbar"] button'))
              .find((button) => button.textContent === "Insert image")
              ?.click();
          }, 0),
        ),
        edit("Checklist", () => chain().toggleTaskList().run()),
        edit("Horizontal line", () => chain().setHorizontalRule().run()),
        edit("Page break", () => chain().insertPageBreak().run()),
        edit("Table of contents", () => chain().insertTableOfContents().run()),
        edit("Special characters", () => setCharsOpen(true)),
        edit("Date", () => chain().insertContent(formatTodayDate()).run()),
        edit("Footnote", () => {
          setFootnoteText("");
          setFootnoteOpen(true);
        }),
        "separator",
        { label: "Comment", onSelect: props.onComment },
      ],
    },
    {
      label: "Format",
      items: [
        edit("Normal text", () => chain().setParagraph().run()),
        edit("Heading 1", () => chain().setHeading({ level: 1 }).run()),
        edit("Heading 2", () => chain().setHeading({ level: 2 }).run()),
        edit("Heading 3", () => chain().setHeading({ level: 3 }).run()),
        "separator",
        edit("Bold", () => chain().toggleBold().run(), "Ctrl/⌘ B"),
        edit("Italic", () => chain().toggleItalic().run(), "Ctrl/⌘ I"),
        edit("Underline", () => chain().toggleUnderline().run(), "Ctrl/⌘ U"),
        edit("Strikethrough", () => chain().toggleStrike().run()),
        edit("Superscript", () => chain().toggleSuperscript().run(), "Ctrl/⌘ ."),
        edit("Subscript", () => chain().toggleSubscript().run(), "Ctrl/⌘ ,"),
        "separator",
        edit("Align left", () => chain().setTextAlign("left").run()),
        edit("Align center", () => chain().setTextAlign("center").run()),
        edit("Align right", () => chain().setTextAlign("right").run()),
        edit("Justify", () => chain().setTextAlign("justify").run()),
        "separator",
        ...LINE_HEIGHTS.map((value) =>
          edit(`Line spacing ${value}`, () => chain().setLineHeight(value).run()),
        ),
        "separator",
        {
          label: "Capitalization: lowercase",
          disabled: readOnly || editor.state.selection.empty,
          onSelect: () => applyCaseTransform(editor, "lower"),
        },
        {
          label: "Capitalization: UPPERCASE",
          disabled: readOnly || editor.state.selection.empty,
          onSelect: () => applyCaseTransform(editor, "upper"),
        },
        {
          label: "Capitalization: Title Case",
          disabled: readOnly || editor.state.selection.empty,
          onSelect: () => applyCaseTransform(editor, "title"),
        },
        "separator",
        edit(
          "Clear formatting",
          () => chain().unsetAllMarks().clearNodes().unsetTextAlign().unsetLineHeight().unsetIndent().run(),
          "Ctrl/⌘ \\",
        ),
      ],
    },
    {
      label: "Tools",
      items: [
        {
          label: "Word count",
          shortcut: "Ctrl/⌘ ⇧ C",
          onSelect: () => setWordCount(getWordCountReport(editor)),
        },
      ],
    },
    {
      label: "Help",
      items: [
        { label: "Keyboard shortcuts", shortcut: "Ctrl/⌘ /", onSelect: () => setHelpOpen(true) },
      ],
    },
  ];

  return (
    <>
      <MenuBar getMenus={getMenus} />
      {charsOpen && (
        <SpecialCharactersModal
          onInsert={(char) => {
            setCharsOpen(false);
            chain().insertContent(char).run();
          }}
          onClose={() => {
            setCharsOpen(false);
            if (!readOnly) editor.view.focus();
          }}
        />
      )}
      {footnoteOpen && (
        <Modal
          title="Insert footnote"
          onClose={() => {
            setFootnoteOpen(false);
            if (!readOnly) editor.view.focus();
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!footnoteText.trim()) return;
              setFootnoteOpen(false);
              insertFootnote(editor, footnoteText);
              setFootnoteText("");
            }}
            className="space-y-3"
          >
            <input
              type="text"
              aria-label="Footnote text"
              placeholder="Enter footnote text..."
              value={footnoteText}
              onChange={(e) => setFootnoteText(e.target.value)}
              autoFocus
              className="w-full rounded-md border border-zinc-300 px-3 py-1.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className={button.secondary}
                onClick={() => {
                  setFootnoteOpen(false);
                  if (!readOnly) editor.view.focus();
                }}
              >
                Cancel
              </button>
              <button type="submit" className={button.primary} disabled={!footnoteText.trim()}>
                Insert
              </button>
            </div>
          </form>
        </Modal>
      )}
      {wordCount && (
        <Modal title="Word count" onClose={() => setWordCount(null)}>
          {wordCount.hasSelection && wordCount.selection ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-left text-zinc-500">
                  <th className="py-1.5 font-medium">Metric</th>
                  <th className="py-1.5 text-right font-medium">Selection</th>
                  <th className="py-1.5 text-right font-medium">Document</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                <tr>
                  <td className="py-2">Words</td>
                  <td className="py-2 text-right font-medium">{wordCount.selection.words}</td>
                  <td className="py-2 text-right text-zinc-500">{wordCount.document.words}</td>
                </tr>
                <tr>
                  <td className="py-2">Characters</td>
                  <td className="py-2 text-right font-medium">{wordCount.selection.characters}</td>
                  <td className="py-2 text-right text-zinc-500">{wordCount.document.characters}</td>
                </tr>
                <tr>
                  <td className="py-2">Characters excluding spaces</td>
                  <td className="py-2 text-right font-medium">
                    {wordCount.selection.charactersNoSpaces}
                  </td>
                  <td className="py-2 text-right text-zinc-500">
                    {wordCount.document.charactersNoSpaces}
                  </td>
                </tr>
              </tbody>
            </table>
          ) : (
            <dl className="divide-y divide-zinc-100 text-sm">
              <div className="flex justify-between gap-4 py-2">
                <dt>Words</dt>
                <dd className="font-medium">{wordCount.document.words}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt>Characters</dt>
                <dd className="font-medium">{wordCount.document.characters}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt>Characters excluding spaces</dt>
                <dd className="font-medium">{wordCount.document.charactersNoSpaces}</dd>
              </div>
            </dl>
          )}
          <div className="mt-4 flex justify-end">
            <button type="button" className={button.primary} onClick={() => setWordCount(null)}>
              Close
            </button>
          </div>
        </Modal>
      )}
      {helpOpen && (
        <Modal title="Keyboard shortcuts" onClose={() => setHelpOpen(false)}>
          <dl className="max-h-[60vh] divide-y divide-zinc-100 overflow-auto text-sm">
            {SHORTCUTS.map(([action, keys]) => (
              <div key={action} className="flex justify-between gap-4 py-1.5">
                <dt>{action}</dt>
                <dd className="text-right text-zinc-500">{keys}</dd>
              </div>
            ))}
          </dl>
        </Modal>
      )}
    </>
  );
}
