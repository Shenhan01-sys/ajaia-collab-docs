// Pure access rules. No I/O here so they are easy to unit test.
import type { Role } from "./types";

/**
 * Effective role of a user on a document, or null when they have no access.
 * Order: owner, then the higher of the explicit share and the general-access
 * (link) role. So a link set to "editor" lifts an explicit viewer to editor,
 * and a link set to "viewer" never lowers an explicit editor.
 */
export function resolveRole(
  userId: string,
  doc: { ownerId: string },
  shareRole: "editor" | "viewer" | null,
  linkRole: "editor" | "viewer" | null = null,
): Role | null {
  if (doc.ownerId === userId) return "owner";
  if (shareRole === "editor" || linkRole === "editor") return "editor";
  return shareRole ?? linkRole;
}

export const canRead = (role: Role | null): boolean => role !== null;
export const canEdit = (role: Role | null): boolean =>
  role === "owner" || role === "editor";
export const canManage = (role: Role | null): boolean => role === "owner";
