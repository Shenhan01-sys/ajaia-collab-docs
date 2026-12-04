import { useState } from "react";

export const ZOOM_LEVELS = [50, 75, 90, 100, 125, 150, 200];
const KEY = "ajaia-zoom";

function stored(): number {
  try {
    const value = Number(window.localStorage.getItem(KEY));
    return ZOOM_LEVELS.includes(value) ? value : 100;
  } catch {
    return 100; // no window, or storage blocked
  }
}

/** Page zoom in percent, remembered per browser. */
export function useZoom() {
  const [zoom, setZoom] = useState(stored);
  const change = (next: number) => {
    setZoom(next);
    try {
      window.localStorage.setItem(KEY, String(next));
    } catch {
      // The choice still applies until the page is closed.
    }
  };
  return [zoom, change] as const;
}
