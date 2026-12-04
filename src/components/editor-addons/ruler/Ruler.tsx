// Adapted from sanidhyy/google-docs-clone (MIT). See THIRD_PARTY_NOTICES.md.
"use client";
import { useEffect, useRef, useState } from "react";

export interface Margins { left: number; right: number }
const WIDTH = 816;
const DEFAULT: Margins = { left: 96, right: 96 };
const MIN_CONTENT = 192;

function safeMargins(value: unknown): Margins {
  if (!value || typeof value !== "object") return DEFAULT;
  const { left, right } = value as Margins;
  return Number.isFinite(left) && Number.isFinite(right) && left >= 0 && right >= 0 && left + right <= WIDTH - MIN_CONTENT ? { left, right } : DEFAULT;
}

export function Ruler({ documentId, onChange }: { documentId: string; onChange: (margins: Margins) => void }) {
  const [margins, setMargins] = useState<Margins>(DEFAULT);
  const ruler = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  useEffect(() => {
    let saved = DEFAULT;
    try { const raw = localStorage.getItem(`ajaia:margins:${documentId}`); if (raw) saved = safeMargins(JSON.parse(raw)); } catch { /* Storage may be unavailable. */ }
    const timer = window.setTimeout(() => { setMargins(saved); onChangeRef.current(saved); }, 0);
    return () => window.clearTimeout(timer);
  }, [documentId]);

  function update(side: keyof Margins, amount: number) {
    const next = { ...margins, [side]: Math.max(0, Math.min(WIDTH - MIN_CONTENT - margins[side === "left" ? "right" : "left"], Math.round(amount))) };
    setMargins(next); onChangeRef.current(next);
    try { localStorage.setItem(`ajaia:margins:${documentId}`, JSON.stringify(next)); } catch { /* Keep working without persistence. */ }
  }
  function move(event: React.PointerEvent<HTMLButtonElement>, side: keyof Margins) {
    const rect = ruler.current?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const x = Math.max(0, Math.min(WIDTH, (event.clientX - rect.left) / rect.width * WIDTH));
    update(side, side === "left" ? x : WIDTH - x);
  }
  return <div ref={ruler} aria-label="Document margins" className="relative mx-auto h-8 w-full max-w-[816px] select-none border-b border-zinc-300 bg-zinc-50 text-zinc-500 print:hidden">
    <div className="absolute inset-y-0 bg-zinc-200/60" style={{ left: 0, width: `${margins.left / WIDTH * 100}%` }} />
    <div className="absolute inset-y-0 bg-zinc-200/60" style={{ right: 0, width: `${margins.right / WIDTH * 100}%` }} />
    {Array.from({ length: 9 }, (_, i) => <span key={i} className="absolute bottom-0 border-l border-zinc-400 pl-1 text-[10px] leading-4" style={{ left: `${i * 12.5}%` }}>{i}</span>)}
    {(["left", "right"] as const).map(side => <button key={side} type="button" aria-label={`${side === "left" ? "Left" : "Right"} margin`} aria-valuenow={margins[side]} aria-valuemin={0} aria-valuemax={WIDTH - MIN_CONTENT - margins[side === "left" ? "right" : "left"]} role="slider" className="absolute bottom-0 z-10 h-5 w-4 -translate-x-1/2 cursor-ew-resize touch-none rounded-t bg-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-800" style={{ left: `${(side === "left" ? margins.left : WIDTH - margins.right) / WIDTH * 100}%` }} onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); move(event, side); }} onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event, side); }} onDoubleClick={() => update(side, DEFAULT[side])} onKeyDown={event => { if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); const direction = event.key === "ArrowRight" ? 1 : -1; update(side, margins[side] + direction * (side === "left" ? 1 : -1) * (event.shiftKey ? 10 : 1)); } }} />)}
  </div>;
}
