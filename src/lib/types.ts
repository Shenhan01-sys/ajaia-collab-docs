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
  /** Set for a document that is in the list only because the caller opened its link. */
  via?: "link";
  /** Plain-text excerpt around a content match when searching with ?q=... */
  snippet?: string;
}

/**
 * General access: "restricted" = only the owner and explicitly shared people;
 * "viewer" / "editor" = every signed-in user who has the link gets that role.
 */
export type GeneralAccess = "restricted" | "viewer" | "editor";

/** Full document (GET /api/documents/:id). content is TipTap HTML. */
export interface DocumentDetail extends DocumentSummary {
  content: string;
  createdAt: string;
  shares: ShareEntry[]; // only filled for the owner; [] for others
  generalAccess: GeneralAccess; // always filled; only the owner can change it
  /** True when the caller's role comes from (or was raised by) the link, not from an explicit share. */
  viaLink: boolean;
  pageSettings: PageSettings;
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

/** Threaded reply on a document comment. */
export interface CommentReply {
  id: string;
  commentId: string;
  author: User;
  body: string;
  createdAt: string;
}

/** GET/POST /api/documents/:id/comments. Anyone who can read may comment. */
export interface CommentEntry {
  id: string;
  author: User;
  quote: string; // selected text the comment refers to ("" = whole document)
  body: string;
  resolved: boolean;
  createdAt: string;
  replies: CommentReply[];
}

/** GET /api/documents/:id/versions (newest first). */
export interface VersionSummary {
  id: string;
  author: User; // who saved this state
  title: string;
  createdAt: string;
}

export interface VersionDetail extends VersionSummary {
  content: string;
}

/** POST /api/documents/:id/presence (heartbeat). */
export interface PresenceResponse {
  active: User[]; // users seen on this document in the last 20 s, caller included
  updatedAt: string; // current document updatedAt, to detect remote edits
}

export const MAX_COMMENT_LENGTH = 2000;
export const MAX_TITLE_LENGTH = 200;
// 4 MB of HTML: room for a few inline images while staying under the
// 4.5 MB request body limit of Vercel functions.
export const MAX_CONTENT_BYTES = 4_000_000;
/** Inline images (data:image/png|jpeg|gif|webp) are capped per image. */
export const MAX_IMAGE_BYTES = 1024 * 1024;

export type PaperSize = "letter" | "a4" | "legal";
export type PageOrientation = "portrait" | "landscape";

/** Page layout settings saved as JSON on each document (ruler + page setup). */
export interface PageSettings {
  marginLeft: number;
  marginRight: number;
  marginTop?: number;
  marginBottom?: number;
  paperSize?: PaperSize;
  orientation?: PageOrientation;
}
export const DEFAULT_PAGE_SETTINGS: PageSettings = { marginLeft: 96, marginRight: 96 };
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_UPLOAD_EXTENSIONS = [".txt", ".md", ".docx"] as const;
