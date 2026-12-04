"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { useEffect, useId, useRef, useState } from "react";
import { CheckIcon } from "@/components/tiptap-icons/check-icon";
import { cn } from "@/components/tiptap-utils";

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  style?: React.CSSProperties;
}

export interface SelectProps<T extends string = string> {
  id?: string;
  value: T;
  options: readonly SelectOption<T>[];
  onValueChange: (value: T) => void;
  ariaLabel: string;
  title?: string;
  disabled?: boolean;
  variant?: "toolbar" | "field";
  className?: string;
  menuClassName?: string;
  /** Returns focus to trigger on close/select. Set false for editor toolbar controls that focus the document. */
  restoreFocusOnSelect?: boolean;
  placeholder?: string;
}

export function Select<T extends string = string>({
  id,
  value,
  options,
  onValueChange,
  ariaLabel,
  title,
  disabled = false,
  variant = "field",
  className,
  menuClassName,
  restoreFocusOnSelect = true,
  placeholder,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [portalContainer, setPortalContainer] = useState<HTMLElement | undefined>(undefined);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const typeBuffer = useRef("");
  const typeTimer = useRef<number | null>(null);
  const skipTriggerFocus = useRef(false);
  const listboxId = useId();

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  function isTriggerDisabled() {
    return disabled || Boolean(triggerRef.current?.matches(":disabled"));
  }

  function handleOpenChange(next: boolean) {
    if (next && isTriggerDisabled()) return;
    if (next) {
      // Top-layer <dialog> hides portals on document.body, so portal inside the dialog when nested.
      const dialog = triggerRef.current?.closest("dialog");
      setPortalContainer(dialog instanceof HTMLElement ? dialog : undefined);
      setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    }
    setOpen(next);
  }

  function choose(option: SelectOption<T>) {
    skipTriggerFocus.current = !restoreFocusOnSelect;
    setOpen(false);
    if (option.value !== value) {
      onValueChange(option.value);
    }
    if (restoreFocusOnSelect) {
      window.setTimeout(() => triggerRef.current?.focus(), 0);
    }
  }

  useEffect(() => {
    if (!open) return;
    const el = optionRefs.current[activeIndex];
    el?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  useEffect(() => {
    return () => {
      if (typeTimer.current !== null) window.clearTimeout(typeTimer.current);
    };
  }, []);

  function handleListboxKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (options.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + options.length) % options.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const target = options[activeIndex];
      if (target) choose(target);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      skipTriggerFocus.current = false;
      setOpen(false);
      window.setTimeout(() => triggerRef.current?.focus(), 0);
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      const ch = e.key.toLowerCase();
      if (typeTimer.current !== null) window.clearTimeout(typeTimer.current);
      typeBuffer.current += ch;
      typeTimer.current = window.setTimeout(() => {
        typeBuffer.current = "";
      }, 500);
      const query = typeBuffer.current;
      const start = query.length === 1 ? (activeIndex + 1) % options.length : 0;
      const ordered = [...options.slice(start), ...options.slice(0, start)];
      const match = ordered.find((o) => o.label.toLowerCase().startsWith(query));
      if (match) setActiveIndex(options.indexOf(match));
    }
  }

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger asChild>
        <button
          id={id}
          ref={triggerRef}
          type="button"
          role="combobox"
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          title={title}
          disabled={disabled}
          className={cn(
            "inline-flex items-center justify-between gap-1.5 rounded-md text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 disabled:cursor-not-allowed",
            variant === "toolbar"
              ? "h-8 border border-transparent bg-transparent px-2 text-zinc-800 hover:bg-zinc-200/70 data-[state=open]:bg-zinc-200/80 disabled:opacity-40"
              : "min-h-8 border border-zinc-300 bg-white px-3 py-1.5 text-zinc-900 shadow-2xs hover:bg-zinc-50 data-[state=open]:border-blue-500 disabled:opacity-50",
            className,
          )}
        >
          <span className="truncate">{selected?.label ?? placeholder ?? value}</span>
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            className={cn(
              "h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform",
              open && "rotate-180",
            )}
          >
            <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal container={portalContainer}>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={4}
          collisionPadding={8}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            listboxRef.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            if (skipTriggerFocus.current) {
              e.preventDefault();
              skipTriggerFocus.current = false;
            }
          }}
          onEscapeKeyDown={(e) => {
            e.stopPropagation();
            skipTriggerFocus.current = false;
            setOpen(false);
            window.setTimeout(() => triggerRef.current?.focus(), 0);
          }}
          className={cn(
            "z-[70] min-w-[max(8rem,var(--radix-popover-trigger-width))] max-w-[calc(100vw-1rem)] rounded-lg border border-zinc-200 bg-white p-1 text-zinc-900 shadow-lg ring-1 ring-black/5 focus:outline-none",
            menuClassName,
          )}
        >
          <div
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            aria-activedescendant={`${listboxId}-opt-${activeIndex}`}
            tabIndex={-1}
            onKeyDown={handleListboxKeyDown}
            className="max-h-[min(17rem,var(--radix-popover-content-available-height))] overflow-y-auto focus:outline-none"
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              const isActive = index === activeIndex;
              return (
                <button
                  key={`${option.value}-${index}`}
                  ref={(el) => {
                    optionRefs.current[index] = el;
                  }}
                  id={`${listboxId}-opt-${index}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={-1}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(option)}
                  style={option.style}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
                    isActive ? "bg-blue-50 text-blue-950" : "text-zinc-800 hover:bg-zinc-100",
                    isSelected && "font-medium",
                  )}
                >
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center text-blue-600">
                    {isSelected && <CheckIcon className="h-3.5 w-3.5" />}
                  </span>
                  <span className="truncate">{option.label}</span>
                </button>
              );
            })}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
