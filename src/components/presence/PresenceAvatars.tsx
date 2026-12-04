"use client";
// STUB (owner: presence worker). Props are the contract; keep them stable.
import type { User } from "@/lib/types";

export interface PresenceAvatarsProps {
  users: User[];
  currentUserId: string;
}

export default function PresenceAvatars(_props: PresenceAvatarsProps) {
  return null;
}
