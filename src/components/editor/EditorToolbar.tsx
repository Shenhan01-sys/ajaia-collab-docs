"use client";

// Docs-style toolbar. Marks, lists, alignment, quote, highlight, link and
// undo/redo come from the Tiptap Simple Editor UI components (MIT); the style,
// font, size, color, indent and clear-formatting controls are ours.
import type { Mark } from "@tiptap/pm/model";
import { EditorContext, useEditorState, type Editor } from "@tiptap/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BlockquoteButton } from "@/components/tiptap-ui/blockquote-button";
import { ColorHighlightPopover } from "@/components/tiptap-ui/color-highlight-popover";
import { LinkPopover } from "@/components/tiptap-ui/link-popover";
import { ListButton } from "@/components/tiptap-ui/list-button";
import { MarkButton } from "@/components/tiptap-ui/mark-button";
import { TextAlignButton } from "@/components/tiptap-ui/text-align-button";
import { UndoRedoButton } from "@/components/tiptap-ui/undo-redo-button";
import { Button } from "@/components/tiptap-ui-primitive/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/tiptap-ui-primitive/popover";
import { Select, type SelectOption } from "@/components/tiptap-ui-primitive/select";
import { InsertImageButton } from "../editor-addons/image/InsertImageButton";
import { LineHeightButton } from "../editor-addons/line-height/LineHeightButton";
import { applyFormatMarks, captureFormatMarks } from "./formatPainter";
import { InsertTableButton, TableBar } from "./TableTools";
import { ZOOM_LEVELS } from "./useZoom";
import "@/components/tiptap-styles/_variables.scss";
import "@/components/tiptap-styles/_keyframe-animations.scss";

const FONTS = [
  { label: "Arial", value: "Arial, Helvetica, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Times New Roman", value: "'Times New Roman', Times, serif" },
  { label: "Verdana", value: "Verdana, Geneva, sans-serif" },
  { label: "Trebuchet MS", value: "'Trebuchet MS', sans-serif" },
  { label: "Courier New", value: "'Courier New', Courier, monospace" },
];
const SIZES = [8, 9, 10, 11, 12, 14, 18, 24, 30, 36, 48];
const COLORS = [
  ["Black", "#000000"],
  ["Dark gray", "#52525b"],
  ["Gray", "#a1a1aa"],
  ["Red", "#dc2626"],
  ["Orange", "#ea580c"],
  ["Yellow", "#ca8a04"],
  ["Green", "#16a34a"],
  ["Teal", "#0d9488"],
  ["Blue", "#2563eb"],
  ["Indigo", "#4f46e5"],
  ["Purple", "#9333ea"],
  ["Pink", "#db2777"],
] as const;

export type EditMode = "editing" | "suggesting" | "viewing";

export function EditorToolbar({
  editor,
  disabled,
  onComment,
  zoom,
  onZoomChange,
  mode,
  onModeChange,
}: {
  editor: Editor;
  disabled: boolean;
  onComment: () => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  /** Shown only when suggesting mode is available to this user. */
  mode?: EditMode;
  onModeChange: (mode: EditMode) => void;
}) {
  const context = useMemo(() => ({ editor }), [editor]);
  const linkButton = useRef<HTMLButtonElement>(null);
  const [painterMarks, setPainterMarks] = useState<Mark[] | null>(null);

  // Ctrl/Cmd+K opens the link popover, as in Google Docs.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && editor.isFocused) {
        e.preventDefault();
        linkButton.current?.click();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editor]);

  // While Paint format is armed, apply captured marks to the next non-empty selection.
  useEffect(() => {
    if (!painterMarks || disabled) return;
    const applyIfSelected = () => {
      const { from, to, empty } = editor.state.selection;
      if (empty) return;
      editor
        .chain()
        .focus()
        .command(({ tr, state }) => {
          applyFormatMarks(tr, state, from, to, painterMarks);
          return true;
        })
        .run();
      setPainterMarks(null);
    };
    const onMouseUp = () => {
      if (editor.isFocused) window.setTimeout(applyIfSelected, 0);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPainterMarks(null);
        return;
      }
      if (editor.isFocused && !e.shiftKey && !editor.state.selection.empty) {
        applyIfSelected();
      }
    };
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [editor, painterMarks, disabled]);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const style = e.getAttributes("textStyle");
      const item = e.isActive("taskItem") ? "taskItem" : "listItem";
      const inList = e.isActive("listItem") || e.isActive("taskItem");
      const inTable = e.isActive("table");
      return {
        heading: ([1, 2, 3] as const).find((level) => e.isActive("heading", { level })) ?? 0,
        font: (style.fontFamily as string | undefined) ?? "",
        size: (style.fontSize as string | undefined) ?? "",
        color: (style.color as string | undefined) ?? "",
        listItem: item,
        canIndent: inList ? e.can().sinkListItem(item) : !inTable && e.can().increaseIndent(),
        canOutdent: inList ? e.can().liftListItem(item) : !inTable && e.can().decreaseIndent(),
        inTable,
      };
    },
  });

  const chain = () => editor.chain().focus();

  return (
    <EditorContext.Provider value={context}>
      <div
        role="toolbar"
        aria-label="Formatting"
        // Clicking a button must not pull the focus (and typing) out of the text.
        onMouseDown={(e) => {
          if ((e.target as Element).closest("button")) e.preventDefault();
        }}
        // One scrollable row on phones, wrapping rows on wider screens.
        className="flex items-center gap-0.5 overflow-x-auto rounded-3xl bg-[#edf2fa] px-3 py-1 md:flex-wrap [&_button]:shrink-0"
      >
        {/* A view setting, so it stays usable for viewers. */}
        <Select
          ariaLabel="Zoom"
          title="Zoom"
          variant="toolbar"
          restoreFocusOnSelect={false}
          value={String(zoom)}
          options={ZOOM_LEVELS.map((level) => ({ value: String(level), label: `${level}%` }))}
          onValueChange={(val) => onZoomChange(Number(val))}
          className="w-[4.75rem]"
        />
        <Divider />
        {/* A disabled fieldset switches off every control for viewers. */}
        <fieldset disabled={disabled} className="contents">
          <UndoRedoButton action="undo" />
          <UndoRedoButton action="redo" />
          <Button
            type="button"
            variant="ghost"
            tooltip={painterMarks ? "Cancel paint format (Esc)" : "Paint format"}
            aria-label="Paint format"
            aria-pressed={painterMarks !== null}
            data-active-state={painterMarks !== null ? "on" : "off"}
            disabled={disabled}
            onClick={() =>
              setPainterMarks((cur) => (cur ? null : captureFormatMarks(editor.state)))
            }
          >
            <svg
              aria-hidden="true"
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 3H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Z" />
              <path d="M12 9v4l-2 2v6h4v-6l-2-2" />
            </svg>
          </Button>
          <Divider />
          <Select
            ariaLabel="Text style"
            title="Text style (Ctrl/⌘ + Alt + 0–3)"
            variant="toolbar"
            restoreFocusOnSelect={false}
            disabled={disabled}
            value={String(state.heading)}
            options={[
              { value: "0", label: "Normal text" },
              { value: "1", label: "Heading 1", style: { fontSize: "1.1rem", fontWeight: 700 } },
              { value: "2", label: "Heading 2", style: { fontSize: "1rem", fontWeight: 700 } },
              { value: "3", label: "Heading 3", style: { fontSize: "0.9rem", fontWeight: 600 } },
            ]}
            onValueChange={(val) => {
              const level = Number(val) as 0 | 1 | 2 | 3;
              if (level === 0) chain().setParagraph().run();
              else chain().setHeading({ level }).run();
            }}
            className="w-32"
          />
          <Divider />
          <Select
            ariaLabel="Font"
            title="Font"
            variant="toolbar"
            restoreFocusOnSelect={false}
            disabled={disabled}
            value={state.font}
            options={[
              { value: "", label: "Default font" },
              ...FONTS.map((f) => ({ value: f.value, label: f.label, style: { fontFamily: f.value } })),
              ...(state.font && !FONTS.some((f) => f.value === state.font)
                ? [{ value: state.font, label: state.font.split(",")[0] }]
                : []),
            ]}
            onValueChange={(val) => {
              if (val) chain().setFontFamily(val).run();
              else chain().unsetFontFamily().run();
            }}
            className="w-32"
          />
          <Select
            ariaLabel="Font size"
            title="Font size (pt)"
            variant="toolbar"
            restoreFocusOnSelect={false}
            disabled={disabled}
            value={state.size}
            options={([
              { value: "", label: "Auto" },
              ...SIZES.map((s) => ({ value: `${s}pt`, label: String(s) })),
              ...(state.size && !SIZES.some((s) => `${s}pt` === state.size)
                ? [{ value: state.size, label: state.size }]
                : []),
            ]) satisfies SelectOption[]}
            onValueChange={(val) => {
              if (val) chain().setFontSize(val).run();
              else chain().unsetFontSize().run();
            }}
            className="w-20"
          />
          <Divider />
          <MarkButton type="bold" />
          <MarkButton type="italic" />
          <MarkButton type="underline" />
          <MarkButton type="strike" />
          <MarkButton type="superscript" />
          <MarkButton type="subscript" />
          <TextColor editor={editor} color={state.color} />
          <ColorHighlightPopover useColorValue />
          <LinkPopover ref={linkButton} tooltip="Link" shortcutKeys="mod+k" />
          {/* Tables cannot be nested from here. */}
          <InsertTableButton editor={editor} disabled={disabled || state.inTable} />
          <InsertImageButton editor={editor} />
        </fieldset>
        <Button
          type="button"
          variant="ghost"
          tooltip="Add comment"
          aria-label="Add comment"
          onClick={onComment}
        >
          <span className="tiptap-button-text">💬 Comment</span>
        </Button>
        <fieldset disabled={disabled} className="contents">
          <Divider />
          <TextAlignButton align="left" />
          <TextAlignButton align="center" />
          <TextAlignButton align="right" />
          <TextAlignButton align="justify" />
          <LineHeightButton editor={editor} />
          <Divider />
          <ListButton type="bulletList" />
          <ListButton type="orderedList" />
          <ListButton type="taskList" />
          <TextButton
            label="Decrease indent"
            shortcut="shift+tab"
            disabled={disabled || !state.canOutdent}
            onClick={() => chain().decreaseIndent().run()}
          >
            ⇤
          </TextButton>
          <TextButton
            label="Increase indent"
            shortcut="tab"
            disabled={disabled || !state.canIndent}
            onClick={() => chain().increaseIndent().run()}
          >
            ⇥
          </TextButton>
          <BlockquoteButton />
          <TextButton
            label="Clear formatting"
            shortcut="mod+\"
            disabled={disabled}
            onClick={() => chain().unsetAllMarks().clearNodes().unsetTextAlign().unsetLineHeight().unsetIndent().run()}
          >
            <span className="line-through">Tx</span>
          </TextButton>
        </fieldset>
        {mode && (
          <Select
            ariaLabel="Editing mode"
            title="Editing mode"
            variant="toolbar"
            restoreFocusOnSelect={false}
            value={mode}
            onValueChange={onModeChange}
            options={[
              { value: "editing", label: "Editing" },
              { value: "suggesting", label: "Suggesting" },
              { value: "viewing", label: "Viewing" },
            ]}
            className="ml-auto w-32 font-medium"
          />
        )}
      </div>
      {state.inTable && !disabled && <TableBar editor={editor} />}
    </EditorContext.Provider>
  );
}

const Divider = () => <span aria-hidden className="mx-1 h-5 w-px bg-zinc-300" />;

function TextButton({
  label,
  shortcut,
  disabled,
  onClick,
  children,
}: {
  label: string;
  shortcut?: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      tooltip={label}
      shortcutKeys={shortcut}
      aria-label={label}
      disabled={disabled}
      data-disabled={disabled}
      onClick={onClick}
    >
      <span className="tiptap-button-text">{children}</span>
    </Button>
  );
}

function TextColor({ editor, color }: { editor: Editor; color: string }) {
  const [open, setOpen] = useState(false);
  const apply = (value: string | null) => {
    if (value) editor.chain().focus().setColor(value).run();
    else editor.chain().focus().unsetColor().run();
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" aria-label="Text color" title="Text color">
          <span
            className="tiptap-button-text border-b-4 leading-4 font-bold"
            style={{ borderColor: color || "#000000" }}
          >
            A
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <div className="w-44 rounded-lg border border-zinc-200 bg-white p-2 shadow-lg">
          <div className="grid grid-cols-6 gap-1">
            {COLORS.map(([name, value]) => (
              <button
                key={value}
                type="button"
                aria-label={`${name} text`}
                title={name}
                onClick={() => apply(value)}
                className="h-6 w-6 rounded-full border border-zinc-300 hover:scale-110"
                style={{ background: value }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => apply(null)}
            className="mt-2 w-full rounded px-2 py-1 text-left text-sm hover:bg-zinc-100"
          >
            Default color
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
