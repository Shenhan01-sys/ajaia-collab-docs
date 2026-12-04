"use client";

// Accessible menu bar (WAI-ARIA menubar pattern): Left/Right moves between
// menus, Up/Down/Home/End moves inside one, Enter selects, Esc closes.
import { useEffect, useRef, useState } from "react";

export type MenuItem =
  | "separator"
  | {
      label: string;
      shortcut?: string;
      disabled?: boolean;
      onSelect: () => void;
    };

export interface Menu {
  label: string;
  items: MenuItem[];
}

export function MenuBar({ getMenus }: { getMenus: () => Menu[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [current, setCurrent] = useState(0); // roving tab stop
  const root = useRef<HTMLDivElement>(null);
  const tops = useRef<(HTMLButtonElement | null)[]>([]);
  const focusOnOpen = useRef<"first" | "last" | null>(null);
  const openedByHover = useRef(false);
  // Read on every render so disabled states are fresh when a menu opens.
  const menus = getMenus();

  const items = () =>
    Array.from(root.current?.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]') ?? []);

  useEffect(() => {
    if (open === null || !focusOnOpen.current) return;
    const all = items();
    (focusOnOpen.current === "first" ? all[0] : all[all.length - 1])?.focus();
    focusOnOpen.current = null;
  }, [open]);

  useEffect(() => {
    if (open === null) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function moveTop(step: number) {
    const next = (current + step + menus.length) % menus.length;
    setCurrent(next);
    if (open !== null) {
      focusOnOpen.current = "first";
      setOpen(next);
    } else {
      tops.current[next]?.focus();
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const focusItem = (i: number) => all[(i + all.length) % all.length]?.focus();
    const onTop = at === -1;

    if (e.key === "ArrowRight") moveTop(1);
    else if (e.key === "ArrowLeft") moveTop(-1);
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const down = e.key === "ArrowDown";
      if (open === null) {
        focusOnOpen.current = down ? "first" : "last";
        setOpen(current);
      } else if (onTop) focusItem(down ? 0 : -1);
      else focusItem(at + (down ? 1 : -1));
    } else if (e.key === "Home" && open !== null) focusItem(0);
    else if (e.key === "End" && open !== null) focusItem(-1);
    else if ((e.key === "Enter" || e.key === " ") && onTop && open === null) {
      focusOnOpen.current = "first";
      setOpen(current);
    } else if (e.key === "Escape" && open !== null) {
      setOpen(null);
      tops.current[current]?.focus();
    } else {
      if (e.key === "Tab") setOpen(null);
      return;
    }
    e.preventDefault();
  }

  return (
    <div ref={root} role="menubar" aria-label="Document menu" className="relative flex" onKeyDown={onKeyDown}>
      {menus.map((menu, i) => (
        // On phones every menu opens at the bar's left edge so none leaves the screen.
        <div key={menu.label} className="sm:relative">
          <button
            ref={(el) => {
              tops.current[i] = el;
            }}
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={open === i}
            tabIndex={current === i ? 0 : -1}
            onFocus={() => setCurrent(i)}
            onClick={(e) => {
              e.currentTarget.focus();
              setCurrent(i);
              // The click that follows a hover switch must not close the menu again.
              setOpen(open === i && !openedByHover.current ? null : i);
              openedByHover.current = false;
            }}
            onMouseEnter={() => {
              if (open !== null && open !== i) {
                openedByHover.current = true;
                setCurrent(i);
                setOpen(i);
              }
            }}
            className={`rounded px-2 py-0.5 text-sm ${open === i ? "bg-zinc-200" : "hover:bg-zinc-100"}`}
          >
            {menu.label}
          </button>
          {open === i && (
            <div
              role="menu"
              aria-label={menu.label}
              className="absolute top-full left-0 z-50 mt-1 max-h-[70vh] w-64 overflow-auto rounded-md border border-zinc-200 bg-white py-1 shadow-lg"
            >
              {menu.items.map((item, j) =>
                item === "separator" ? (
                  <div key={j} role="separator" className="my-1 border-t border-zinc-200" />
                ) : (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    aria-disabled={item.disabled || undefined}
                    onClick={() => {
                      if (item.disabled) return;
                      setOpen(null);
                      tops.current[i]?.focus();
                      item.onSelect();
                    }}
                    className="flex w-full items-center justify-between gap-4 px-3 py-1.5 text-left text-sm hover:bg-zinc-100 focus:bg-blue-50 focus:outline-none aria-disabled:cursor-default aria-disabled:text-zinc-400 aria-disabled:hover:bg-transparent"
                  >
                    <span>{item.label}</span>
                    {item.shortcut && (
                      <span className="text-xs text-zinc-400">{item.shortcut}</span>
                    )}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
