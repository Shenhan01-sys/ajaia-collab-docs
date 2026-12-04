"use client";
import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";
import type { Transaction } from "@tiptap/pm/state";

type Heading = { pos: number; level: number; text: string };

export default function OutlinePanel({ editor }: { editor: Editor | null }) {
  const [headings, setHeadings] = useState<Heading[]>([]);
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const update = () => {
      const next: Heading[] = [];
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "heading" && node.attrs.level >= 1 && node.attrs.level <= 3) next.push({ pos, level: node.attrs.level, text: node.textContent || "Untitled heading" });
      });
      setHeadings(next);
    };
    update();
    const onTransaction = ({ transaction }: { transaction: Transaction }) => { if (transaction.docChanged) update(); };
    editor.on("transaction", onTransaction);
    return () => { editor.off("transaction", onTransaction); };
  }, [editor]);

  return <section className="p-4" aria-label="Document outline">
    <h2 className="mb-3 font-semibold">Outline</h2>
    {headings.length === 0 ? <p className="text-sm text-zinc-500">Add headings to see your outline.</p> : <nav aria-label="Headings"><ol className="space-y-1">{headings.map(heading => <li key={heading.pos} style={{ paddingLeft: `${(heading.level - 1) * 12}px` }}><button type="button" className="w-full rounded px-2 py-1 text-left text-sm text-zinc-700 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-blue-600" onClick={() => {
      const node = editor?.view.nodeDOM(heading.pos);
      if (node instanceof HTMLElement) node.scrollIntoView({ block: "center", behavior: "auto" });
    }}>{heading.text}</button></li>)}</ol></nav>}
  </section>;
}
