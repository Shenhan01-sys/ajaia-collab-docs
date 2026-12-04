"use client";
// STUB (owner: version history worker). Props are the contract; keep them stable.
import type { DocumentDetail, Role } from "@/lib/types";

export interface HistoryPanelProps {
  documentId: string;
  role: Role;
  /** Called after a restore with the document as it is now. */
  onRestored: (doc: DocumentDetail) => void;
}

export default function HistoryPanel(_props: HistoryPanelProps) {
  return <p className="p-4 text-sm text-gray-500">Version history coming soon.</p>;
}
