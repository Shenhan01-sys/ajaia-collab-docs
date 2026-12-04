"use client";
// STUB (owner: presence worker). Signature is the contract; keep it stable.
import type { User } from "@/lib/types";

export interface PresenceState {
  /** Users with the document open in the last ~20 s, caller included. */
  active: User[];
  /** Latest server updatedAt seen by the heartbeat; null until the first beat. */
  remoteUpdatedAt: string | null;
}

export function usePresence(_documentId: string): PresenceState {
  return { active: [], remoteUpdatedAt: null };
}
