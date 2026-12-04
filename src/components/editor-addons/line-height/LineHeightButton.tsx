"use client";
import { useEditorState, type Editor } from "@tiptap/react";
import { Select } from "@/components/tiptap-ui-primitive/select";
import { LINE_HEIGHTS } from "../line-height";

const OPTIONS = [
  { value: "", label: "Default" },
  ...LINE_HEIGHTS.map((item) => ({ value: item, label: item })),
] as const;

export function LineHeightButton({ editor }: { editor: Editor | null }) {
  const value = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e?.getAttributes("heading").lineHeight ?? e?.getAttributes("paragraph").lineHeight ?? "",
  });
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-zinc-600">
      <span className="hidden sm:inline">Line spacing</span>
      <Select
        ariaLabel="Line spacing"
        title="Line spacing"
        variant="toolbar"
        restoreFocusOnSelect={false}
        value={value || ""}
        disabled={!editor?.isEditable}
        options={OPTIONS}
        onValueChange={(next) => {
          if (!editor) return;
          if (next) editor.chain().focus().setLineHeight(next).run();
          else editor.chain().focus().unsetLineHeight().run();
        }}
        className="w-20"
      />
    </span>
  );
}
