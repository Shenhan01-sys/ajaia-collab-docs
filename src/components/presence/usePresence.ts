"use client";
// Presence by heartbeat (no WebSocket): POST every 5 s while the tab is visible,
// beat right away when it becomes visible again, DELETE when the page goes away.
// Errors are ignored; the next beat simply tries again.
import { useEffect, useState } from "react";
import type { PresenceResponse, User } from "@/lib/types";

export interface PresenceState {
  /** Users with the document open in the last ~20 s, caller included. */
  active: User[];
  /** Latest server updatedAt seen by the heartbeat; null until the first beat. */
  remoteUpdatedAt: string | null;
}

const BEAT_INTERVAL_MS = 5000;
const EMPTY: PresenceState = { active: [], remoteUpdatedAt: null };

const sameUsers = (a: User[], b: User[]): boolean =>
  a.length === b.length && a.every((u, i) => u.id === b[i].id);

export function usePresence(documentId: string): PresenceState {
  const [state, setState] = useState<PresenceState>(EMPTY);

  useEffect(() => {
    let stopped = false;
    let inFlight = false;
    const url = `/api/documents/${encodeURIComponent(documentId)}/presence`;

    async function beat() {
      if (stopped || inFlight || document.hidden) return;
      inFlight = true;
      try {
        const res = await fetch(url, { method: "POST", cache: "no-store" });
        if (!res.ok || stopped) return;
        const body = (await res.json()) as PresenceResponse;
        setState((prev) =>
          sameUsers(prev.active, body.active) && prev.remoteUpdatedAt === body.updatedAt
            ? prev
            : { active: body.active, remoteUpdatedAt: body.updatedAt },
        );
      } catch {
        // offline or server hiccup: try again on the next tick
      } finally {
        inFlight = false;
      }
    }

    function leave() {
      // keepalive lets the request finish while the page unloads
      void fetch(url, { method: "DELETE", keepalive: true }).catch(() => {});
    }

    const onVisibility = () => {
      if (!document.hidden) void beat();
    };

    void beat();
    const timer = window.setInterval(() => void beat(), BEAT_INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", leave);

    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", leave);
      leave(); // navigating to another document or back to the list
    };
  }, [documentId]);

  return state;
}
