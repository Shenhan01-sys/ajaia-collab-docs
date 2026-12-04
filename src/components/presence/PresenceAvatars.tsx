"use client";
// Row of initials circles for the people who have the document open.
// Colour is derived from the user id, so a person keeps the same colour everywhere.
import type { User } from "@/lib/types";

export interface PresenceAvatarsProps {
  users: User[];
  currentUserId: string;
}

const MAX_VISIBLE = 4;

function hueFor(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 360;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

export default function PresenceAvatars({ users, currentUserId }: PresenceAvatarsProps) {
  if (users.length === 0) return null;

  // The caller first, then everyone else in the server's (name) order.
  const ordered = [...users].sort(
    (a, b) => Number(b.id === currentUserId) - Number(a.id === currentUserId),
  );
  const visible = ordered.slice(0, MAX_VISIBLE);
  const hidden = ordered.slice(MAX_VISIBLE);
  const label = (u: User) => (u.id === currentUserId ? `${u.name} (you)` : u.name);

  return (
    <div
      role="group"
      aria-label={`People viewing this document: ${ordered.map(label).join(", ")}`}
      className="flex items-center -space-x-2"
    >
      {visible.map((u) => (
        <span
          key={u.id}
          role="img"
          aria-label={label(u)}
          title={label(u)}
          style={{ backgroundColor: `hsl(${hueFor(u.id)} 55% 40%)` }}
          className="inline-flex h-8 w-8 select-none items-center justify-center rounded-full text-xs font-semibold text-white ring-2 ring-white"
        >
          {initials(u.name)}
        </span>
      ))}
      {hidden.length > 0 && (
        <span
          role="img"
          aria-label={`${hidden.length} more: ${hidden.map(label).join(", ")}`}
          title={hidden.map(label).join(", ")}
          className="inline-flex h-8 w-8 select-none items-center justify-center rounded-full bg-zinc-200 text-xs font-semibold text-zinc-700 ring-2 ring-white"
        >
          +{hidden.length}
        </span>
      )}
    </div>
  );
}
