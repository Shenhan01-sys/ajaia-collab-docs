"use client";
// STUB (owner: comments worker). Props are the contract; keep them stable.
import type { Role, User } from "@/lib/types";

export interface CommentsPanelProps {
  documentId: string;
  currentUser: User;
  role: Role;
  /** Text currently selected in the editor ("" when nothing is selected). */
  getSelectedText: () => string;
}

export default function CommentsPanel(_props: CommentsPanelProps) {
  return <p className="p-4 text-sm text-gray-500">Comments coming soon.</p>;
}
