"use client";
import { useEditorState, type Editor } from "@tiptap/react";
import { LINE_HEIGHTS } from "../line-height";

export function LineHeightButton({ editor }: { editor: Editor | null }) {
  const value = useEditorState({ editor, selector: ({ editor: e }) => e?.getAttributes("heading").lineHeight ?? e?.getAttributes("paragraph").lineHeight ?? "" });
  return <label className="text-xs text-zinc-600">Line spacing<select aria-label="Line spacing" value={value || ""} disabled={!editor?.isEditable} onChange={event => { if (!editor) return; const next = event.target.value; if (next) editor.chain().focus().setLineHeight(next).run(); else editor.chain().focus().unsetLineHeight().run(); }} className="ml-1 rounded border border-zinc-300 bg-white px-1 py-1 text-sm"><option value="">Default</option>{LINE_HEIGHTS.map(item => <option key={item} value={item}>{item}</option>)}</select></label>;
}
