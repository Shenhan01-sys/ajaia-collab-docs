"use client";

import { useEditorState, type Editor } from "@tiptap/react";

type Level = 1 | 2 | 3;

export function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      bulletList: e.isActive("bulletList"),
      orderedList: e.isActive("orderedList"),
      heading: ([1, 2, 3] as const).find((level) => e.isActive("heading", { level })) ?? 0,
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();

  function setBlock(value: number) {
    if (value === 0) chain().setParagraph().run();
    else chain().setHeading({ level: value as Level }).run();
  }

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-200 bg-white p-1 shadow-sm"
    >
      <select
        aria-label="Text style"
        value={state.heading}
        onChange={(e) => setBlock(Number(e.target.value))}
        className="rounded border border-zinc-200 bg-white px-2 py-1 text-sm"
      >
        <option value={0}>Normal text</option>
        <option value={1}>Heading 1</option>
        <option value={2}>Heading 2</option>
        <option value={3}>Heading 3</option>
      </select>
      <Divider />
      <ToolButton label="Bold" shortcut="⌘B" active={state.bold} onClick={() => chain().toggleBold().run()}>
        <strong>B</strong>
      </ToolButton>
      <ToolButton label="Italic" shortcut="⌘I" active={state.italic} onClick={() => chain().toggleItalic().run()}>
        <em className="font-serif">I</em>
      </ToolButton>
      <ToolButton label="Underline" shortcut="⌘U" active={state.underline} onClick={() => chain().toggleUnderline().run()}>
        <span className="underline">U</span>
      </ToolButton>
      <Divider />
      <ToolButton label="Bullet list" active={state.bulletList} onClick={() => chain().toggleBulletList().run()}>
        • List
      </ToolButton>
      <ToolButton label="Numbered list" active={state.orderedList} onClick={() => chain().toggleOrderedList().run()}>
        1. List
      </ToolButton>
      <Divider />
      <ToolButton label="Undo" shortcut="⌘Z" disabled={!state.canUndo} onClick={() => chain().undo().run()}>
        Undo
      </ToolButton>
      <ToolButton label="Redo" shortcut="⇧⌘Z" disabled={!state.canRedo} onClick={() => chain().redo().run()}>
        Redo
      </ToolButton>
    </div>
  );
}

const Divider = () => <span aria-hidden className="mx-1 h-5 w-px bg-zinc-200" />;

function ToolButton({
  label,
  shortcut,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={shortcut ? `${label} (${shortcut})` : label}
      disabled={disabled}
      // Keep the text selection in the editor while clicking.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`min-w-8 rounded px-2 py-1 text-sm disabled:opacity-40 ${
        active ? "bg-blue-100 text-blue-800" : "hover:bg-zinc-100"
      }`}
    >
      {children}
    </button>
  );
}
