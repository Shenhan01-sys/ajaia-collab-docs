// Shared contract between API routes and UI. Change only via the Orchestrator.

export type Role = "owner" | "editor" | "viewer";
export type ShareRole = Exclude<Role, "owner">;

export interface User {
  id: string;
  email: string;
  name: string;
}

/** Row in the document list (GET /api/documents). */
export interface DocumentSummary {
  id: string;
  title: string;
  updatedAt: string; // ISO 8601
  owner: User;
  role: Role; // caller's role on this document
}

/** Full document (GET /api/documents/:id). content is TipTap HTML. */
export interface DocumentDetail extends DocumentSummary {
  content: string;
  createdAt: string;
  shares: ShareEntry[]; // only filled for the owner; [] for others
}

export interface ShareEntry {
  user: User;
  role: ShareRole;
}

export interface DocumentListResponse {
  owned: DocumentSummary[];
  shared: DocumentSummary[];
}

/** Every non-2xx API response has this body. */
export interface ApiError {
  error: string; // human-readable, safe to show in the UI
}

export const MAX_TITLE_LENGTH = 200;
export const MAX_CONTENT_BYTES = 1_000_000; // 1 MB of HTML
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_UPLOAD_EXTENSIONS = [".txt", ".md", ".docx"] as const;
