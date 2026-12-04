"use client";

// Table controls: a size grid for inserting a table, and a floating bar for
// editing rows and columns while the cursor is inside one.
import type { Editor } from "@tiptap/react";
import { useState } from "react";
import { Button } from "@/components/tiptap-ui-primitive/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/tiptap-ui-primitive/popover";

const GRID = 6;
const CELLS = Array.from({ length: GRID * GRID }, (_, i) => ({
  rows: Math.floor(i / GRID) + 1,
  cols: (i % GRID) + 1,
}));
const ARROWS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -GRID,
  ArrowDown: GRID,
};

export function InsertTableButton({ editor, disabled }: { editor: Editor; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState({ rows: 1, cols: 1 });

  const insert = (rows: number, cols: number) => {
    setOpen(false);
    editor.chain().insertTable({ rows, cols, withHeaderRow: true }).run();
    // Focus right away; the command form waits a frame and fast typing was lost.
    editor.view.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = ARROWS[e.key];
    if (!step) return;
    e.preventDefault();
    const cells = Array.from(e.currentTarget.querySelectorAll("button"));
    cells[cells.indexOf(document.activeElement as HTMLButtonElement) + step]?.focus();
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setSize({ rows: 1, cols: 1 });
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          aria-label="Insert table"
          title="Insert table"
          disabled={disabled}
          data-disabled={disabled}
        >
          <span className="tiptap-button-text">▦</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        // The cursor goes into the new table, not back to this button.
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <div className="rounded-lg border border-zinc-200 bg-white p-2 shadow-lg">
          <div className="grid grid-cols-6 gap-1" onKeyDown={onKeyDown}>
            {CELLS.map(({ rows, cols }) => (
              <button
                key={`${rows}-${cols}`}
                type="button"
                aria-label={`Insert ${rows} by ${cols} table`}
                onMouseEnter={() => setSize({ rows, cols })}
                onFocus={() => setSize({ rows, cols })}
                onClick={() => insert(rows, cols)}
                className={`h-6 w-6 rounded-sm border ${
                  rows <= size.rows && cols <= size.cols
                    ? "border-blue-600 bg-blue-100"
                    : "border-zinc-300 bg-white"
                }`}
              />
            ))}
          </div>
          <p className="mt-1 text-center text-xs text-zinc-600">
            {size.rows} rows × {size.cols} columns
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function TableBar({ editor }: { editor: Editor }) {
  const chain = () => editor.chain().focus();
  const actions: [string, () => boolean][] = [
    ["Row above", () => chain().addRowBefore().run()],
    ["Row below", () => chain().addRowAfter().run()],
    ["Delete row", () => chain().deleteRow().run()],
    ["Column left", () => chain().addColumnBefore().run()],
    ["Column right", () => chain().addColumnAfter().run()],
    ["Delete column", () => chain().deleteColumn().run()],
    ["Header row", () => chain().toggleHeaderRow().run()],
    ["Delete table", () => chain().deleteTable().run()],
  ];

  return (
    <div
      role="toolbar"
      aria-label="Table"
      // Keep the cursor in the cell while using the bar.
      onMouseDown={(e) => e.preventDefault()}
      // Floats over the canvas so the text does not jump when it appears.
      className="absolute top-full left-1/2 z-30 mt-1 flex w-max max-w-full -translate-x-1/2 gap-0.5 overflow-x-auto rounded-lg border border-zinc-200 bg-white p-1 shadow-md"
    >
      {actions.map(([label, run]) => (
        <button
          key={label}
          type="button"
          onClick={run}
          className="shrink-0 rounded px-2 py-1 text-xs whitespace-nowrap hover:bg-zinc-100"
        >
          {label}
        </button>
      ))}
    </div>
  );
}
