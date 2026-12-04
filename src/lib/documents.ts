// Data access for documents and shares. Every function takes the acting user
// and enforces the access rules from permissions.ts, so routes stay thin.
import { z } from "zod";
import { getDb, newId, nowIso } from "./db";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  HttpError,
  NotFoundError,
} from "./http";
import { canEdit, canManage, canRead, resolveRole } from "./permissions";
import { findInvalidInlineImageError, stripDangerousHtml } from "./sanitize";
import {
  DEFAULT_PAGE_SETTINGS,
  MAX_CONTENT_BYTES,
  MAX_TITLE_LENGTH,
  type DocumentDetail,
  type DocumentListResponse,
  type DocumentSummary,
  type GeneralAccess,
  type PageSettings,
  type Role,
  type ShareEntry,
  type ShareRole,
  type User,
} from "./types";

export const DEFAULT_TITLE = "Untitled document";

// ---------- validation ----------

export const titleSchema = z
  .string()
  .trim()
  .min(1, "Title cannot be empty")
  .max(MAX_TITLE_LENGTH, `Title must be at most ${MAX_TITLE_LENGTH} characters`);

export { stripDangerousHtml };

// Every write path (create, update, import, restore) goes through this schema,
// so stored content and the versions recorded from it are always stripped.
export const contentSchema = z
  .string()
  .refine(
    (s) => Buffer.byteLength(s, "utf8") <= MAX_CONTENT_BYTES,
    `Content is too large (max ${MAX_CONTENT_BYTES / 1000} KB)`,
  )
  .superRefine((s, ctx) => {
    const err = findInvalidInlineImageError(s);
    if (err) ctx.addIssue({ code: "custom", message: err });
  })
  .transform(stripDangerousHtml);

export const pageSettingsPatchSchema = z
  .object({
    marginLeft: z.number().int().min(0).max(624).optional(),
    marginRight: z.number().int().min(0).max(624).optional(),
    marginTop: z.number().int().min(0).max(288).optional(),
    marginBottom: z.number().int().min(0).max(288).optional(),
    paperSize: z.enum(["letter", "a4", "legal"]).optional(),
    orientation: z.enum(["portrait", "landscape"]).optional(),
  })
  .refine(
    (v) =>
      v.marginLeft === undefined ||
      v.marginRight === undefined ||
      v.marginLeft + v.marginRight <= 624,
    { message: "Margins leave too little room for text" },
  );

export const shareRoleSchema = z.enum(["editor", "viewer"], {
  error: 'Role must be "editor" or "viewer"',
});

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address"));

export const createDocumentSchema = z.object({
  title: titleSchema.optional(),
  content: contentSchema.optional(),
  pageSettings: pageSettingsPatchSchema.optional(),
});

export const updateDocumentSchema = z
  .object({
    title: titleSchema.optional(),
    content: contentSchema.optional(),
    pageSettings: pageSettingsPatchSchema.optional(),
    // Optimistic concurrency: the updatedAt the client last saw. When it no
    // longer matches, the save is refused with 409 instead of silently
    // overwriting someone else's edit.
    baseUpdatedAt: z.string().max(40).optional(),
  })
  .refine((v) => v.title !== undefined || v.content !== undefined || v.pageSettings !== undefined, {
    message: "Provide a title, content, or page settings to update",
  });

export const generalAccessSchema = z.object({
  access: z.enum(["restricted", "viewer", "editor"], {
    error: 'Access must be "restricted", "viewer" or "editor"',
  }),
});

export const shareBodySchema = z.object({
  email: emailSchema,
  role: shareRoleSchema,
});

// ---------- row mapping ----------

type Row = Record<string, unknown>;

const str = (v: unknown): string => String(v ?? "");

const userFrom = (r: Row, prefix: string): User => ({
  id: str(r[`${prefix}_id`]),
  email: str(r[`${prefix}_email`]),
  name: str(r[`${prefix}_name`]),
});

const OWNER_COLS = `o.id AS owner_id, o.email AS owner_email, o.name AS owner_name`;

function summaryFrom(r: Row, role: Role, via?: "link", snippet?: string): DocumentSummary {
  return {
    id: str(r.id),
    title: str(r.title),
    updatedAt: str(r.updated_at),
    owner: userFrom(r, "owner"),
    role,
    ...(via ? { via } : {}),
    ...(snippet ? { snippet } : {}),
  };
}

const ENTITY_MAP: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

/** Converts stored TipTap HTML into searchable plain text without leaking markup or attributes. */
export function extractPlainText(html: string): string {
  if (!html) return "";
  const spaced = html
    .replace(/<\/(?:p|div|h[1-6]|li|tr|blockquote|pre|section|article)\b[^>]*>/gi, " ")
    .replace(/<(?:br|hr)\b[^>]*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "");
  const decoded = spaced.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      try {
        return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
      } catch {
        return whole;
      }
    }
    return ENTITY_MAP[body.toLowerCase()] ?? whole;
  });
  return decoded.replace(/\s+/g, " ").trim();
}

/** Builds a short plain-text excerpt around the first case-insensitive match of query. */
export function buildSnippet(plainText: string, query: string, maxLength = 140): string | undefined {
  const q = query.trim();
  if (!q || !plainText) return undefined;
  const idx = plainText.toLocaleLowerCase().indexOf(q.toLocaleLowerCase());
  if (idx === -1) return undefined;
  const half = Math.max(20, Math.floor((maxLength - q.length) / 2));
  const start = Math.max(0, idx - half);
  const end = Math.min(plainText.length, idx + q.length + half);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < plainText.length ? "…" : "";
  return `${prefix}${plainText.slice(start, end).trim()}${suffix}`;
}

async function loadShares(documentId: string): Promise<ShareEntry[]> {
  const db = await getDb();
  const res = await db.execute({
    sql: `SELECT u.id AS user_id, u.email AS user_email, u.name AS user_name, s.role
          FROM shares s JOIN users u ON u.id = s.user_id
          WHERE s.document_id = ? ORDER BY u.name`,
    args: [documentId],
  });
  return res.rows.map((r) => ({
    user: userFrom(r, "user"),
    role: str(r.role) as ShareRole,
  }));
}

export interface TrashedDocument {
  id: string;
  title: string;
  updatedAt: string;
  deletedAt: string;
  owner: User;
  role: "owner";
}

interface Loaded {
  row: Row;
  role: Role | null;
  trashedAt: string | null;
}

/** Loads a document and the caller's effective role on it. null = no such document (or trashed). */
async function load(user: User, id: string, includeTrashed = false): Promise<Loaded | null> {
  const db = await getDb();
  const res = await db.execute({
    sql: `SELECT d.*, ${OWNER_COLS},
                 (SELECT role FROM shares WHERE document_id = d.id AND user_id = ?) AS share_role,
                 (SELECT role FROM link_access WHERE document_id = d.id) AS link_role,
                 (SELECT deleted_at FROM trash WHERE document_id = d.id) AS trashed_at
          FROM documents d JOIN users o ON o.id = d.owner_id
          WHERE d.id = ?`,
    args: [user.id, id],
  });
  const row = res.rows[0] as Row | undefined;
  if (!row) return null;
  const trashedAt = row.trashed_at == null ? null : str(row.trashed_at);
  if (trashedAt != null && !includeTrashed) return null;
  const shareRole = row.share_role == null ? null : (str(row.share_role) as ShareRole);
  const linkRole = row.link_role == null ? null : (str(row.link_role) as ShareRole);
  const role = resolveRole(user.id, { ownerId: str(row.owner_id) }, shareRole, linkRole);
  return { row, role, trashedAt };
}

/** Like load, but hides documents the user cannot read behind a 404. */
async function loadReadable(user: User, id: string): Promise<{ row: Row; role: Role }> {
  const loaded = await load(user, id);
  if (!loaded || !canRead(loaded.role)) throw new NotFoundError();
  return { row: loaded.row, role: loaded.role as Role };
}

/** The link is why this caller has the role they have: no explicit share, or the link role is higher. */
function viaLink(row: Row, role: Role): boolean {
  if (role === "owner" || row.link_role == null) return false;
  return row.share_role == null || (str(row.link_role) === "editor" && str(row.share_role) !== "editor");
}

function parsePageSettings(raw: unknown): PageSettings {
  if (typeof raw !== "string" || !raw.trim()) return { ...DEFAULT_PAGE_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<PageSettings>;
    const marginLeft =
      typeof parsed.marginLeft === "number" && Number.isFinite(parsed.marginLeft) && parsed.marginLeft >= 0
        ? Math.round(parsed.marginLeft)
        : DEFAULT_PAGE_SETTINGS.marginLeft;
    const marginRight =
      typeof parsed.marginRight === "number" && Number.isFinite(parsed.marginRight) && parsed.marginRight >= 0
        ? Math.round(parsed.marginRight)
        : DEFAULT_PAGE_SETTINGS.marginRight;
    if (marginLeft + marginRight > 624) return { ...DEFAULT_PAGE_SETTINGS };
    return {
      ...parsed,
      marginLeft,
      marginRight,
    };
  } catch {
    return { ...DEFAULT_PAGE_SETTINGS };
  }
}

async function detail(row: Row, role: Role): Promise<DocumentDetail> {
  return {
    ...summaryFrom(row, role),
    content: str(row.content),
    createdAt: str(row.created_at),
    shares: canManage(role) ? await loadShares(str(row.id)) : [],
    generalAccess: row.link_role == null ? "restricted" : (str(row.link_role) as GeneralAccess),
    viaLink: viaLink(row, role),
    pageSettings: parsePageSettings(row.page_settings),
  };
}

// ---------- documents ----------

export async function listDocuments(user: User, query?: string): Promise<DocumentListResponse> {
  const db = await getDb();
  const q = query?.trim() ?? "";
  const contentCol = q ? ", d.content" : "";
  const owned = await db.execute({
    sql: `SELECT d.id, d.title, d.updated_at${contentCol}, ${OWNER_COLS}
          FROM documents d JOIN users o ON o.id = d.owner_id
          WHERE d.owner_id = ?
            AND NOT EXISTS (SELECT 1 FROM trash t WHERE t.document_id = d.id)
          ORDER BY d.updated_at DESC`,
    args: [user.id],
  });
  // Explicit shares, with the role raised when the link gives more than the share.
  const shared = await db.execute({
    sql: `SELECT d.id, d.title, d.updated_at${contentCol}, ${OWNER_COLS},
                 CASE WHEN s.role = 'editor' OR l.role = 'editor' THEN 'editor' ELSE 'viewer' END AS eff_role
          FROM shares s
          JOIN documents d ON d.id = s.document_id
          JOIN users o ON o.id = d.owner_id
          LEFT JOIN link_access l ON l.document_id = d.id
          WHERE s.user_id = ?
            AND NOT EXISTS (SELECT 1 FROM trash t WHERE t.document_id = d.id)`,
    args: [user.id],
  });
  // Documents opened through a link that is still on, without an explicit share.
  const viaLink = await db.execute({
    sql: `SELECT d.id, d.title, d.updated_at${contentCol}, ${OWNER_COLS}, l.role AS eff_role
          FROM link_visits v
          JOIN link_access l ON l.document_id = v.document_id
          JOIN documents d ON d.id = v.document_id
          JOIN users o ON o.id = d.owner_id
          WHERE v.user_id = ? AND d.owner_id <> ?
            AND NOT EXISTS (SELECT 1 FROM shares s WHERE s.document_id = d.id AND s.user_id = v.user_id)
            AND NOT EXISTS (SELECT 1 FROM trash t WHERE t.document_id = d.id)`,
    args: [user.id, user.id],
  });

  const filterMatch = (r: Row, role: Role, via?: "link"): DocumentSummary | null => {
    if (!q) return summaryFrom(r, role, via);
    const titleMatches = str(r.title).toLocaleLowerCase().includes(q.toLocaleLowerCase());
    const snippet = buildSnippet(extractPlainText(str(r.content)), q);
    if (!titleMatches && !snippet) return null;
    return summaryFrom(r, role, via, snippet);
  };

  const ownedRows = owned.rows
    .map((r) => filterMatch(r, "owner"))
    .filter((d): d is DocumentSummary => d !== null);
  const sharedRows = [
    ...shared.rows.map((r) => filterMatch(r, str(r.eff_role) as ShareRole)),
    ...viaLink.rows.map((r) => filterMatch(r, str(r.eff_role) as ShareRole, "link")),
  ]
    .filter((d): d is DocumentSummary => d !== null)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
  return {
    owned: ownedRows,
    shared: sharedRows,
  };
}

/** null = the document does not exist OR the user has no access (never leak which). */
export async function getDocument(user: User, id: string): Promise<DocumentDetail | null> {
  const loaded = await load(user, id);
  if (!loaded || !canRead(loaded.role)) return null;
  const role = loaded.role as Role;
  if (viaLink(loaded.row, role)) await rememberLinkVisit(user, id);
  return detail(loaded.row, role);
}

/**
 * Remembers that the user opened the document through its link, so it is listed
 * under "Shared with me". getDocument also runs on every heartbeat, so the row
 * is only rewritten when it is more than a minute old.
 */
async function rememberLinkVisit(user: User, id: string): Promise<void> {
  const db = await getDb();
  const now = nowIso();
  const stale = new Date(Date.now() - 60_000).toISOString();
  await db.execute({
    sql: `INSERT INTO link_visits (document_id, user_id, last_opened_at) VALUES (?, ?, ?)
          ON CONFLICT(document_id, user_id) DO UPDATE SET last_opened_at = excluded.last_opened_at
          WHERE link_visits.last_opened_at < ?`,
    args: [id, user.id, now, stale],
  });
}

export async function createDocument(
  owner: User,
  input: { title?: string; content?: string; pageSettings?: Partial<PageSettings> },
): Promise<DocumentDetail> {
  const parsed = createDocumentSchema.safeParse(input);
  if (!parsed.success) throw new BadRequestError(parsed.error.issues[0].message);
  const initialSettings: PageSettings = {
    ...DEFAULT_PAGE_SETTINGS,
    ...parsed.data.pageSettings,
  };
  if (initialSettings.marginLeft + initialSettings.marginRight > 624) {
    throw new BadRequestError("Margins leave too little room for text");
  }
  const db = await getDb();
  const id = newId();
  const now = nowIso();
  await db.execute({
    sql: `INSERT INTO documents (id, owner_id, title, content, page_settings, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      owner.id,
      parsed.data.title ?? DEFAULT_TITLE,
      parsed.data.content ?? "",
      JSON.stringify(initialSettings),
      now,
      now,
    ],
  });
  const created = await getDocument(owner, id);
  if (!created) throw new HttpError(500, "Could not create the document");
  const { recordVersion } = await import("./versions");
  await recordVersion(owner, id, created.title, created.content);
  return created;
}

/**
 * Creates a fresh copy owned by the caller with "Copy of <title>" and the
 * source content, without copying shares, link access, comments, or history.
 */
export async function copyDocument(user: User, id: string): Promise<DocumentDetail> {
  const { row } = await loadReadable(user, id);
  const title = `Copy of ${str(row.title)}`.slice(0, MAX_TITLE_LENGTH);
  return createDocument(user, {
    title,
    content: str(row.content),
    pageSettings: parsePageSettings(row.page_settings),
  });
}

export async function updateDocument(
  user: User,
  id: string,
  patch: { title?: string; content?: string; pageSettings?: Partial<PageSettings>; baseUpdatedAt?: string },
  options?: { forceNewVersion?: boolean },
): Promise<DocumentDetail> {
  const parsed = updateDocumentSchema.safeParse(patch);
  if (!parsed.success) throw new BadRequestError(parsed.error.issues[0].message);
  const { row, role } = await loadReadable(user, id);
  if (!canEdit(role)) throw new ForbiddenError("You have view-only access to this document");

  const title = parsed.data.title ?? str(row.title);
  const content = parsed.data.content ?? str(row.content);
  const currentSettings = parsePageSettings(row.page_settings);
  const nextSettings: PageSettings = parsed.data.pageSettings
    ? { ...currentSettings, ...parsed.data.pageSettings }
    : currentSettings;
  if (nextSettings.marginLeft + nextSettings.marginRight > 624) {
    throw new BadRequestError("Margins leave too little room for text");
  }
  const pageSettingsJson = parsed.data.pageSettings
    ? JSON.stringify(nextSettings)
    : typeof row.page_settings === "string"
      ? row.page_settings
      : JSON.stringify(nextSettings);

  const base = parsed.data.baseUpdatedAt;
  const db = await getDb();
  const res = await db.execute(
    base
      ? {
          sql: "UPDATE documents SET title = ?, content = ?, page_settings = ?, updated_at = ? WHERE id = ? AND updated_at = ?",
          args: [title, content, pageSettingsJson, nowIso(), id, base],
        }
      : {
          sql: "UPDATE documents SET title = ?, content = ?, page_settings = ?, updated_at = ? WHERE id = ?",
          args: [title, content, pageSettingsJson, nowIso(), id],
        },
  );
  if (base && res.rowsAffected === 0) {
    throw new ConflictError(
      "This document was changed by someone else. Reload to get the latest version.",
    );
  }
  if (title !== str(row.title) || content !== str(row.content)) {
    const { recordVersion } = await import("./versions");
    await recordVersion(user, id, title, content, options?.forceNewVersion);
  }
  const updated = await getDocument(user, id);
  if (!updated) throw new NotFoundError();
  return updated;
}

export async function deleteDocument(
  user: User,
  id: string,
  options?: { permanent?: boolean },
): Promise<void> {
  const loaded = await load(user, id, true);
  if (!loaded || !canRead(loaded.role)) throw new NotFoundError();
  if (!canManage(loaded.role)) {
    if (loaded.trashedAt != null) throw new NotFoundError();
    throw new ForbiddenError("Only the owner can delete this document");
  }
  const db = await getDb();
  if (!options?.permanent) {
    await db.batch(
      [
        {
          sql: `INSERT INTO trash (document_id, deleted_at, deleted_by) VALUES (?, ?, ?)
                ON CONFLICT(document_id) DO UPDATE SET deleted_at = excluded.deleted_at, deleted_by = excluded.deleted_by`,
          args: [id, nowIso(), user.id],
        },
        { sql: "DELETE FROM yjs_updates WHERE document_id = ?", args: [id] },
        { sql: "DELETE FROM awareness WHERE document_id = ?", args: [id] },
        { sql: "DELETE FROM presence WHERE document_id = ?", args: [id] },
      ],
      "write",
    );
    return;
  }
  // Explicit, not reliant on ON DELETE CASCADE (foreign keys may be off on some clients).
  await db.batch(
    [
      { sql: "DELETE FROM trash WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM stars WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM shares WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM link_access WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM link_visits WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM page_settings WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM comment_replies WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM comments WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM versions WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM yjs_updates WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM awareness WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM presence WHERE document_id = ?", args: [id] },
      { sql: "DELETE FROM documents WHERE id = ?", args: [id] },
    ],
    "write",
  );
}

/** Lists documents in Trash owned by the caller, newest deleted first. */
export async function listTrash(user: User): Promise<TrashedDocument[]> {
  const db = await getDb();
  const res = await db.execute({
    sql: `SELECT d.id, d.title, d.updated_at, t.deleted_at, ${OWNER_COLS}
          FROM trash t
          JOIN documents d ON d.id = t.document_id
          JOIN users o ON o.id = d.owner_id
          WHERE d.owner_id = ?
          ORDER BY t.deleted_at DESC`,
    args: [user.id],
  });
  return res.rows.map((r) => ({
    id: str(r.id),
    title: str(r.title),
    updatedAt: str(r.updated_at),
    deletedAt: str(r.deleted_at),
    owner: userFrom(r, "owner"),
    role: "owner",
  }));
}

/** Restores a trashed document owned by the caller back to active documents. */
export async function restoreFromTrash(user: User, id: string): Promise<DocumentDetail> {
  const loaded = await load(user, id, true);
  if (!loaded || !canManage(loaded.role)) throw new NotFoundError();
  if (loaded.trashedAt != null) {
    const db = await getDb();
    await db.execute({ sql: "DELETE FROM trash WHERE document_id = ?", args: [id] });
  }
  const restored = await getDocument(user, id);
  if (!restored) throw new NotFoundError();
  return restored;
}

// ---------- stars ----------

/** Lists active documents starred by the caller that the caller can still read. */
export async function listStarredDocuments(user: User): Promise<DocumentSummary[]> {
  const db = await getDb();
  const res = await db.execute({
    sql: `SELECT d.id, d.title, d.updated_at, ${OWNER_COLS},
                 CASE
                   WHEN d.owner_id = ? THEN 'owner'
                   WHEN s.role = 'editor' OR l.role = 'editor' THEN 'editor'
                   WHEN s.role = 'viewer' OR l.role = 'viewer' THEN 'viewer'
                   ELSE NULL
                 END AS eff_role,
                 CASE
                   WHEN d.owner_id <> ? AND (s.role IS NULL OR (l.role = 'editor' AND s.role <> 'editor'))
                        AND l.role IS NOT NULL THEN 1
                   ELSE 0
                 END AS is_via_link
          FROM stars st
          JOIN documents d ON d.id = st.document_id
          JOIN users o ON o.id = d.owner_id
          LEFT JOIN shares s ON s.document_id = d.id AND s.user_id = ?
          LEFT JOIN link_access l ON l.document_id = d.id
          WHERE st.user_id = ?
            AND NOT EXISTS (SELECT 1 FROM trash t WHERE t.document_id = d.id)
            AND (d.owner_id = ? OR s.role IS NOT NULL OR l.role IS NOT NULL)
          ORDER BY st.starred_at DESC`,
    args: [user.id, user.id, user.id, user.id, user.id],
  });
  return res.rows.map((r) =>
    summaryFrom(
      r,
      str(r.eff_role) as Role,
      Number(r.is_via_link) === 1 ? "link" : undefined,
    ),
  );
}

/** Checks whether the caller has starred a readable active document (404 if unreadable/trashed). */
export async function isDocumentStarred(user: User, id: string): Promise<boolean> {
  const doc = await getDocument(user, id);
  if (!doc) throw new NotFoundError();
  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT 1 AS hit FROM stars WHERE user_id = ? AND document_id = ?",
    args: [user.id, id],
  });
  return res.rows.length > 0;
}

/** Stars or unstars a readable active document for the caller. */
export async function setDocumentStarred(
  user: User,
  id: string,
  starred: boolean,
): Promise<{ starred: boolean }> {
  const doc = await getDocument(user, id);
  if (!doc) throw new NotFoundError();
  const db = await getDb();
  if (starred) {
    await db.execute({
      sql: `INSERT INTO stars (user_id, document_id, starred_at) VALUES (?, ?, ?)
            ON CONFLICT(user_id, document_id) DO NOTHING`,
      args: [user.id, id, nowIso()],
    });
  } else {
    await db.execute({
      sql: "DELETE FROM stars WHERE user_id = ? AND document_id = ?",
      args: [user.id, id],
    });
  }
  return { starred };
}

// ---------- sharing ----------

export async function upsertShare(
  user: User,
  id: string,
  email: string,
  role: ShareRole,
): Promise<ShareEntry[]> {
  const parsed = shareBodySchema.safeParse({ email, role });
  if (!parsed.success) throw new BadRequestError(parsed.error.issues[0].message);
  const { role: myRole } = await loadReadable(user, id);
  if (!canManage(myRole)) throw new ForbiddenError("Only the owner can share this document");

  const db = await getDb();
  const found = await db.execute({
    sql: "SELECT id FROM users WHERE lower(email) = ?",
    args: [parsed.data.email],
  });
  const target = found.rows[0] as Row | undefined;
  if (!target) throw new NotFoundError("No user with that email address");
  const targetId = str(target.id);
  if (targetId === user.id) throw new BadRequestError("You already own this document");

  await db.execute({
    sql: `INSERT INTO shares (document_id, user_id, role, created_at) VALUES (?, ?, ?, ?)
          ON CONFLICT(document_id, user_id) DO UPDATE SET role = excluded.role`,
    args: [id, targetId, parsed.data.role, nowIso()],
  });
  return loadShares(id);
}

/** Sets who can open the document with the link. Owner only; "restricted" removes the row. */
export async function setGeneralAccess(
  user: User,
  id: string,
  access: GeneralAccess,
): Promise<DocumentDetail> {
  const parsed = generalAccessSchema.safeParse({ access });
  if (!parsed.success) throw new BadRequestError(parsed.error.issues[0].message);
  const { role } = await loadReadable(user, id);
  if (!canManage(role)) throw new ForbiddenError("Only the owner can change general access");
  const db = await getDb();
  if (parsed.data.access === "restricted") {
    await db.execute({ sql: "DELETE FROM link_access WHERE document_id = ?", args: [id] });
  } else {
    await db.execute({
      sql: `INSERT INTO link_access (document_id, role, updated_at) VALUES (?, ?, ?)
            ON CONFLICT(document_id) DO UPDATE SET role = excluded.role, updated_at = excluded.updated_at`,
      args: [id, parsed.data.access, nowIso()],
    });
  }
  const updated = await getDocument(user, id);
  if (!updated) throw new NotFoundError();
  return updated;
}

export async function removeShare(
  user: User,
  id: string,
  targetUserId: string,
): Promise<ShareEntry[]> {
  const { role } = await loadReadable(user, id);
  if (!canManage(role)) throw new ForbiddenError("Only the owner can change sharing");
  const db = await getDb();
  await db.execute({
    sql: "DELETE FROM shares WHERE document_id = ? AND user_id = ?",
    args: [id, targetUserId],
  });
  return loadShares(id);
}
