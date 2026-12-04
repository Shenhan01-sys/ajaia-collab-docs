// Pure access rules. No I/O here so they are easy to unit test.
import type { Role } from "./types";

/** Effective role of a user on a document, or null when they have no access. */
export function resolveRole(
  userId: string,
  doc: { ownerId: string },
  shareRole: "editor" | "viewer" | null,
): Role | null {
  if (doc.ownerId === userId) return "owner";
  return shareRole;
}

export const canRead = (role: Role | null): boolean => role !== null;
export const canEdit = (role: Role | null): boolean =>
  role === "owner" || role === "editor";
export const canManage = (role: Role | null): boolean => role === "owner";
