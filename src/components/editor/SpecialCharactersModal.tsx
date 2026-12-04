"use client";

import { useMemo, useState } from "react";
import { Modal } from "../ui";

export interface SpecialCharItem {
  char: string;
  label: string;
  category: "Symbols" | "Arrows & Math" | "Emoji";
}

export const SPECIAL_CHARACTERS: SpecialCharItem[] = [
  { char: "—", label: "Em dash", category: "Symbols" },
  { char: "–", label: "En dash", category: "Symbols" },
  { char: "•", label: "Bullet", category: "Symbols" },
  { char: "…", label: "Ellipsis", category: "Symbols" },
  { char: "©", label: "Copyright", category: "Symbols" },
  { char: "®", label: "Registered", category: "Symbols" },
  { char: "™", label: "Trademark", category: "Symbols" },
  { char: "°", label: "Degree", category: "Symbols" },
  { char: "§", label: "Section", category: "Symbols" },
  { char: "¶", label: "Paragraph", category: "Symbols" },
  { char: "†", label: "Dagger", category: "Symbols" },
  { char: "€", label: "Euro", category: "Symbols" },
  { char: "£", label: "Pound", category: "Symbols" },
  { char: "¥", label: "Yen", category: "Symbols" },
  { char: "→", label: "Right arrow", category: "Arrows & Math" },
  { char: "←", label: "Left arrow", category: "Arrows & Math" },
  { char: "↑", label: "Up arrow", category: "Arrows & Math" },
  { char: "↓", label: "Down arrow", category: "Arrows & Math" },
  { char: "↔", label: "Left right arrow", category: "Arrows & Math" },
  { char: "⇒", label: "Double right arrow", category: "Arrows & Math" },
  { char: "±", label: "Plus minus", category: "Arrows & Math" },
  { char: "×", label: "Multiply", category: "Arrows & Math" },
  { char: "÷", label: "Divide", category: "Arrows & Math" },
  { char: "≠", label: "Not equal", category: "Arrows & Math" },
  { char: "≤", label: "Less or equal", category: "Arrows & Math" },
  { char: "≥", label: "Greater or equal", category: "Arrows & Math" },
  { char: "≈", label: "Approximately", category: "Arrows & Math" },
  { char: "∞", label: "Infinity", category: "Arrows & Math" },
  { char: "✓", label: "Check mark", category: "Emoji" },
  { char: "✕", label: "Cross mark", category: "Emoji" },
  { char: "★", label: "Filled star", category: "Emoji" },
  { char: "☆", label: "Empty star", category: "Emoji" },
  { char: "👍", label: "Thumbs up", category: "Emoji" },
  { char: "🎉", label: "Party popper", category: "Emoji" },
  { char: "💡", label: "Light bulb", category: "Emoji" },
  { char: "📌", label: "Pushpin", category: "Emoji" },
  { char: "🔥", label: "Fire", category: "Emoji" },
  { char: "✅", label: "Green check", category: "Emoji" },
  { char: "⚠️", label: "Warning", category: "Emoji" },
  { char: "📝", label: "Memo", category: "Emoji" },
  { char: "💬", label: "Speech balloon", category: "Emoji" },
  { char: "📅", label: "Calendar", category: "Emoji" },
];

export function SpecialCharactersModal({
  onInsert,
  onClose,
}: {
  onInsert: (char: string) => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState("");
  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return SPECIAL_CHARACTERS;
    return SPECIAL_CHARACTERS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.char === q,
    );
  }, [filter]);

  const categories = ["Symbols", "Arrows & Math", "Emoji"] as const;

  return (
    <Modal title="Special characters" onClose={onClose}>
      <input
        type="search"
        aria-label="Filter characters"
        placeholder="Filter characters (e.g. arrow, check, degree)"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        autoFocus
        className="w-full rounded-md border border-zinc-300 px-3 py-1.5 text-sm"
      />
      <div className="mt-3 max-h-72 space-y-3 overflow-auto">
        {visible.length === 0 ? (
          <p className="py-4 text-center text-sm text-zinc-500">No matching characters.</p>
        ) : (
          categories.map((cat) => {
            const items = visible.filter((item) => item.category === cat);
            if (items.length === 0) return null;
            return (
              <section key={cat}>
                <h3 className="mb-1 text-xs font-medium text-zinc-500">{cat}</h3>
                <div className="grid grid-cols-7 gap-1">
                  {items.map((item) => (
                    <button
                      key={`${item.category}-${item.char}-${item.label}`}
                      type="button"
                      title={item.label}
                      aria-label={`Insert ${item.label} (${item.char})`}
                      onClick={() => onInsert(item.char)}
                      className="flex h-9 items-center justify-center rounded border border-zinc-200 text-base hover:border-blue-400 hover:bg-blue-50"
                    >
                      {item.char}
                    </button>
                  ))}
                </div>
              </section>
            );
          })
        )}
      </div>
    </Modal>
  );
}
