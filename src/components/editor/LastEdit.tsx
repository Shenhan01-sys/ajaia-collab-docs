// "Last edit was 3 minutes ago by Alice" in the header, as in Google Docs.
import { useEffect, useState } from "react";
import type { User, VersionSummary } from "@/lib/types";
import { api } from "../api";

const UNITS = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
] as const;

export function relativeTime(iso: string, now: number): string {
  const age = now - new Date(iso).getTime();
  const unit = UNITS.find(([, ms]) => age >= ms);
  if (!unit) return "just now";
  return new Intl.RelativeTimeFormat("en", { numeric: "always" }).format(
    -Math.floor(age / unit[1]),
    unit[0],
  );
}

export function LastEdit({
  documentId,
  canViewHistory,
  currentUserId,
  updatedAt,
  onOpen,
}: {
  documentId: string;
  /** Viewers may not read versions, so they only see the time. */
  canViewHistory: boolean;
  currentUserId: string;
  updatedAt: string;
  onOpen: () => void;
}) {
  const [author, setAuthor] = useState<User | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!canViewHistory) return;
    let cancelled = false;
    api<VersionSummary[]>(`/api/documents/${documentId}/versions`)
      .then((versions) => !cancelled && setAuthor(versions[0]?.author ?? null))
      .catch(() => {}); // the time alone is still correct
    return () => {
      cancelled = true;
    };
  }, [documentId, canViewHistory, updatedAt]);

  const who = author && (author.id === currentUserId ? "you" : author.name);
  const text = `Last edit was ${relativeTime(updatedAt, now)}${who ? ` by ${who}` : ""}`;
  const exact = new Date(updatedAt).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const className = "text-xs text-zinc-500 max-md:hidden";

  return canViewHistory ? (
    <button
      type="button"
      title={`${exact} · Open version history`}
      className={`${className} underline-offset-2 hover:underline`}
      onClick={onOpen}
    >
      {text}
    </button>
  ) : (
    <span title={exact} className={className}>
      {text}
    </span>
  );
}
