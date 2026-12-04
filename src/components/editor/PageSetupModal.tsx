"use client";

import { useState } from "react";
import type { PageOrientation, PageSettings, PaperSize } from "@/lib/types";
import { Modal, button } from "../ui";
import {
  MAX_HORIZONTAL_MARGIN_SUM_PX,
  MAX_VERTICAL_MARGIN_PX,
  PAPER_SPECS,
  inchesToPx,
  normalizePageSettings,
  pxToInches,
} from "./pageSetup";

export interface PageSetupModalProps {
  value: PageSettings;
  onApply: (next: PageSettings) => void;
  onClose: () => void;
}

export function PageSetupModal({ value, onApply, onClose }: PageSetupModalProps) {
  const initial = normalizePageSettings(value);
  const [paperSize, setPaperSize] = useState<PaperSize>(initial.paperSize);
  const [orientation, setOrientation] = useState<PageOrientation>(initial.orientation);
  const [top, setTop] = useState(() => pxToInches(initial.marginTop));
  const [bottom, setBottom] = useState(() => pxToInches(initial.marginBottom));
  const [left, setLeft] = useState(() => pxToInches(initial.marginLeft));
  const [right, setRight] = useState(() => pxToInches(initial.marginRight));
  const [error, setError] = useState<string | null>(null);

  function resetDefaults() {
    setPaperSize("letter");
    setOrientation("portrait");
    setTop("1");
    setBottom("1");
    setLeft("1");
    setRight("1");
    setError(null);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const marginTop = inchesToPx(top);
    const marginBottom = inchesToPx(bottom);
    const marginLeft = inchesToPx(left);
    const marginRight = inchesToPx(right);

    if (marginTop === null || marginTop > MAX_VERTICAL_MARGIN_PX) {
      setError("Top margin must be between 0 and 3 inches.");
      return;
    }
    if (marginBottom === null || marginBottom > MAX_VERTICAL_MARGIN_PX) {
      setError("Bottom margin must be between 0 and 3 inches.");
      return;
    }
    if (marginLeft === null || marginRight === null) {
      setError("Left and right margins must be 0 or greater.");
      return;
    }
    if (marginLeft + marginRight > MAX_HORIZONTAL_MARGIN_SUM_PX) {
      setError("Left and right margins together cannot exceed 6.5 inches.");
      return;
    }

    onApply({
      paperSize,
      orientation,
      marginTop,
      marginBottom,
      marginLeft,
      marginRight,
    });
  }

  return (
    <Modal title="Page setup" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-sm">
        <fieldset>
          <legend className="mb-1.5 font-medium text-zinc-700">Orientation</legend>
          <div className="flex gap-4">
            {(["portrait", "landscape"] as const).map((option) => (
              <label key={option} className="flex cursor-pointer items-center gap-2 capitalize">
                <input
                  type="radio"
                  name="orientation"
                  value={option}
                  checked={orientation === option}
                  onChange={() => setOrientation(option)}
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="page-setup-paper" className="mb-1.5 block font-medium text-zinc-700">
            Paper size
          </label>
          <select
            id="page-setup-paper"
            value={paperSize}
            onChange={(e) => setPaperSize(e.target.value as PaperSize)}
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-1.5"
          >
            {(Object.keys(PAPER_SPECS) as PaperSize[]).map((size) => (
              <option key={size} value={size}>
                {PAPER_SPECS[size].label}
              </option>
            ))}
          </select>
        </div>

        <fieldset>
          <legend className="mb-1.5 font-medium text-zinc-700">Margins (inches)</legend>
          <div className="grid grid-cols-2 gap-3">
            <MarginInput id="margin-top" label="Top" value={top} max="3" onChange={setTop} />
            <MarginInput id="margin-bottom" label="Bottom" value={bottom} max="3" onChange={setBottom} />
            <MarginInput id="margin-left" label="Left" value={left} max="6.5" onChange={setLeft} />
            <MarginInput id="margin-right" label="Right" value={right} max="6.5" onChange={setRight} />
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="text-xs font-medium text-red-700">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <button type="button" className={button.secondary} onClick={resetDefaults}>
            Reset to default
          </button>
          <div className="flex gap-2">
            <button type="button" className={button.secondary} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={button.primary}>
              OK
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function MarginInput({
  id,
  label,
  value,
  max,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  max: string;
  onChange: (value: string) => void;
}) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1 block text-xs text-zinc-600">{label}</span>
      <input
        id={id}
        type="number"
        step="any"
        min="0"
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-zinc-300 px-2.5 py-1.5"
      />
    </label>
  );
}
