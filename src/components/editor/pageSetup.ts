import type { CSSProperties } from "react";
import {
  DEFAULT_PAGE_SETTINGS,
  type PageOrientation,
  type PageSettings,
  type PaperSize,
} from "@/lib/types";

export const DEFAULT_MARGIN_PX = 96; // 1 inch at 96 CSS px/in
export const MAX_VERTICAL_MARGIN_PX = 288; // 3 inches
export const MAX_HORIZONTAL_MARGIN_SUM_PX = 624; // 6.5 inches (matches server schema)

export const PAPER_SPECS: Record<
  PaperSize,
  { label: string; width: number; height: number; cssSize: string }
> = {
  letter: { label: 'Letter (8.5" × 11")', width: 816, height: 1056, cssSize: "letter" },
  a4: { label: "A4 (210 × 297 mm)", width: 794, height: 1123, cssSize: "A4" },
  legal: { label: 'Legal (8.5" × 14")', width: 816, height: 1344, cssSize: "legal" },
};

export interface ResolvedPageLayout {
  paperSize: PaperSize;
  orientation: PageOrientation;
  widthPx: number;
  heightPx: number;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  cssSize: string;
}

export function normalizePageSettings(settings?: Partial<PageSettings> | null): ResolvedPageLayout {
  const paperSize: PaperSize =
    settings?.paperSize && settings.paperSize in PAPER_SPECS ? settings.paperSize : "letter";
  const orientation: PageOrientation =
    settings?.orientation === "landscape" ? "landscape" : "portrait";
  const spec = PAPER_SPECS[paperSize];
  const widthPx = orientation === "landscape" ? spec.height : spec.width;
  const heightPx = orientation === "landscape" ? spec.width : spec.height;
  const marginTop = clampPx(settings?.marginTop, DEFAULT_MARGIN_PX, MAX_VERTICAL_MARGIN_PX);
  const marginBottom = clampPx(settings?.marginBottom, DEFAULT_MARGIN_PX, MAX_VERTICAL_MARGIN_PX);
  const marginLeft = clampPx(
    settings?.marginLeft,
    DEFAULT_PAGE_SETTINGS.marginLeft,
    MAX_HORIZONTAL_MARGIN_SUM_PX,
  );
  const marginRight = clampPx(
    settings?.marginRight,
    DEFAULT_PAGE_SETTINGS.marginRight,
    MAX_HORIZONTAL_MARGIN_SUM_PX - marginLeft,
  );

  return {
    paperSize,
    orientation,
    widthPx,
    heightPx,
    marginTop,
    marginBottom,
    marginLeft,
    marginRight,
    cssSize: spec.cssSize,
  };
}

function clampPx(value: number | undefined, fallback: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return Math.min(fallback, max);
  return Math.max(0, Math.min(max, Math.round(value)));
}

export function pxToInches(px: number): string {
  return (px / DEFAULT_MARGIN_PX).toFixed(2).replace(/\.?0+$/, "");
}

export function inchesToPx(raw: string): number | null {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * DEFAULT_MARGIN_PX);
}

export function pageContainerStyle(settings?: Partial<PageSettings> | null): CSSProperties {
  const layout = normalizePageSettings(settings);
  return {
    "--page-width": `${layout.widthPx}px`,
    "--page-min-height": `${layout.heightPx}px`,
    "--margin-top": `${layout.marginTop}px`,
    "--margin-bottom": `${layout.marginBottom}px`,
    "--margin-left": `${(layout.marginLeft / layout.widthPx) * 100}%`,
    "--margin-right": `${(layout.marginRight / layout.widthPx) * 100}%`,
    "--print-margin-left": `${layout.marginLeft}px`,
    "--print-margin-right": `${layout.marginRight}px`,
  } as CSSProperties;
}

export function buildPrintPageCss(settings?: Partial<PageSettings> | null): string {
  const layout = normalizePageSettings(settings);
  const topIn = (layout.marginTop / DEFAULT_MARGIN_PX).toFixed(4);
  const bottomIn = (layout.marginBottom / DEFAULT_MARGIN_PX).toFixed(4);
  return `@page { size: ${layout.cssSize} ${layout.orientation}; margin: ${topIn}in 0 ${bottomIn}in 0; }`;
}

export function samePageSettings(
  a?: Partial<PageSettings> | null,
  b?: Partial<PageSettings> | null,
): boolean {
  const left = normalizePageSettings(a);
  const right = normalizePageSettings(b);
  return (
    left.paperSize === right.paperSize &&
    left.orientation === right.orientation &&
    left.marginTop === right.marginTop &&
    left.marginBottom === right.marginBottom &&
    left.marginLeft === right.marginLeft &&
    left.marginRight === right.marginRight
  );
}
