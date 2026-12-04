# Architecture Notes

## System Overview

The application is a single Next.js 16 App Router codebase deployed on Vercel, backed by a dual database adapter in `src/lib/db.ts` (local SQLite file in development and tests, Neon Postgres in production).

```mermaid
flowchart LR
  U["Browser: Next.js UI + TipTap"] -->|"fetch /api/*"| A["Next.js Route Handlers"]
  A --> P["Permissions: resolveRole / canRead / canEdit / canManage"]
  A --> DB["DB Adapter (src/lib/db.ts)"]
  DB -->|"local / tests"| S[("SQLite: local.db (@libsql/client)")]
  DB -->|"DATABASE_URL in prod"| PG[("Neon Postgres (pg)")]
  A --> I["Importer: .txt / .md / .docx to HTML"]
  A --> E["Exporter: HTML to .md and .docx"]
  U -->|"ajaia_session cookie (HMAC)"| A
```

## Data Model

Core tables (`users`, `documents`, `shares`, `comments`, `comment_replies`, `versions`, `presence`) plus `link_access`, `link_visits`, `trash`, `stars`, and the Yjs `yjs_updates`/`awareness` tables store application state, sharing roles, collaboration, and document lifecycle. `documents.page_settings` is a JSON column (paper size, orientation, margins) added with an idempotent `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, so existing production data needed no migration step.

```mermaid
erDiagram
  USER ||--o{ DOCUMENT : owns
  DOCUMENT ||--o{ SHARE : "shared via"
  USER ||--o{ SHARE : receives
  DOCUMENT ||--o{ COMMENT : has
  USER ||--o{ COMMENT : writes
  DOCUMENT ||--o{ VERSION : snapshots
  DOCUMENT ||--o{ PRESENCE : tracks
  USER {
    string id PK
    string email UK
    string name
  }
  DOCUMENT {
    string id PK
    string owner_id FK
    string title
    text content
    string created_at
    string updated_at
  }
  SHARE {
    string document_id FK
    string user_id FK
    string role "editor or viewer"
    string created_at
  }
```

- `users`: Pre-seeded with three demo accounts (`alice@ajaia.test`, `bob@ajaia.test`, `carol@ajaia.test`) using `INSERT ... ON CONFLICT (id) DO NOTHING` on startup (works identically on SQLite and Postgres).
- `documents`: Stores `title` (max 200 chars) and `content` as TipTap HTML (max 1 MB).
- `shares`: Composite primary key `(document_id, user_id)` with `role` constrained to `'editor'` or `'viewer'`.

## User and Sharing Flow

```mermaid
sequenceDiagram
  participant A as Alice
  participant App as Next.js App
  participant B as Bob
  A->>App: Select Alice (POST /api/session)
  A->>App: Create document, rename, edit, format
  App-->>A: Autosave PATCH /api/documents/:id -> Saved
  A->>App: Upload .docx (POST /api/import)
  A->>App: Share with Bob as viewer
  B->>App: Select Bob in second window
  App-->>B: "Shared with me" list shows Viewer badge + Owner Alice
  B->>App: Open document (read-only banner; edits blocked with 403)
  A->>App: Update Bob role to editor
  B->>App: Refresh, edit, reload (changes persist)
```

## API Contract

All errors use `{ error: string }`. All routes except `/api/users` and `/api/session` require a valid `ajaia_session` cookie (`401` otherwise).

| Method & Path | Body | Success | Permissions & Rules |
|---|---|---|---|
| `GET /api/users` | | `200 User[]` | Public (3 seed users) |
| `POST /api/session` | `{ userId }` | `200 User` + cookie | Public; `400` if unknown `userId` |
| `DELETE /api/session` | | `204` (clears cookie) | Public |
| `GET /api/me` | | `200 User` | Signed-in user |
| `GET /api/documents` | `?q=` (opt.) | `200 DocumentListResponse` | Signed-in user; active `{ owned, shared }` excluding Trash, sorted by `updatedAt` desc; optional `?q=` runs permission-scoped plain-text search with highlighted snippets |
| `POST /api/documents` | `{ title? }` | `201 DocumentDetail` | Signed-in user; defaults title to `"Untitled document"` |
| `GET /api/documents/:id` | | `200 DocumentDetail` | `canRead`; returns `404` when missing, trashed, or unauthorized (never leaks existence) |
| `PATCH /api/documents/:id` | `{ title?, content?, baseUpdatedAt? }` | `200 DocumentDetail` | `canEdit`; `403` for `viewer`, `409` on stale `baseUpdatedAt` conflict, `400` if empty |
| `DELETE /api/documents/:id` | `?permanent=1` (opt.) | `204` | `canManage` (`owner` only); soft-deletes to Trash by default (clears ephemeral presence/collab state), or permanently deletes with `?permanent=1` |
| `GET /api/trash` | | `200 TrashEntry[]` | Signed-in user; lists owner's trashed documents |
| `POST /api/documents/:id/restore-from-trash` | | `200 DocumentDetail` | `owner` only; restores from Trash keeping shares, stars, comments, and versions |
| `GET /api/stars` | | `200 string[]` | Signed-in user; lists starred document IDs |
| `GET/PUT/POST/DELETE /api/documents/:id/star` | | `200 { starred }` | `canRead`; toggles per-user star state |
| `POST /api/documents/:id/shares` | `{ email, role }` | `200 ShareEntry[]` | `canManage` (`owner` only); `404` unknown email, `400` self-share |
| `DELETE /api/documents/:id/shares/:userId` | | `200 ShareEntry[]` | `canManage` (`owner` only) |
| `PUT /api/documents/:id/access` | `{ generalAccess }` | `200 { generalAccess }` | `canManage` (`owner` only); `"restricted" \| "viewer" \| "editor"` |
| `POST /api/import` | multipart `file` | `201 DocumentDetail` | Signed-in user; `400` empty/corrupt, `413` >2 MB, `415` other type |
| `GET /api/documents/:id/export` | `?format=md\|docx` | `200 .md or .docx` | `canRead`; returns `404` when missing or unauthorized |
| `GET /api/documents/:id/comments` | | `200 CommentEntry[]` | `canRead`; returns `404` otherwise |
| `POST /api/documents/:id/comments` | `{ quote?, body }` | `201 CommentEntry` | `canRead` (viewers and editors may comment) |
| `PATCH /api/documents/:id/comments/:commentId` | `{ resolved }` | `200 CommentEntry` | `canEdit` or comment author |
| `POST /api/documents/:id/comments/:commentId/replies` | `{ body }` | `201 CommentReply` | `canRead` (viewers, editors, and owners may reply) |
| `DELETE /api/documents/:id/comments/:commentId/replies/:replyId` | | `204` | `canManage` (`owner`) or reply author |
| `POST /api/documents/:id/copy` | | `201 DocumentDetail` | `canRead`; creates `"Copy of ..."` owned by caller without shares or comments |
| `GET /api/documents/:id/versions` | | `200 VersionSummary[]` | `canRead` (max 50 newest snapshots; hidden in UI for viewers) |
| `GET /api/documents/:id/versions/:versionId` | | `200 VersionDetail` | `canRead` |
| `POST /api/documents/:id/versions/:versionId/restore` | | `200 DocumentDetail` | `canEdit`; snapshots current state first before restoring |
| `POST /api/documents/:id/presence` | | `200 PresenceResponse` | `canRead`; updates 20 s active window + returns `updatedAt` and last editor |
| `DELETE /api/documents/:id/presence` | | `204` | Signed-in user leaving document (`keepalive` on `pagehide`) |
| `GET/POST /api/documents/:id/collab` | Yjs updates / awareness | `200` | `canRead` (GET) / `canEdit` (POST); active only when `NEXT_PUBLIC_REALTIME=1` |

`PATCH /api/documents/:id` also accepts `pageSettings` (paper size, orientation, margins; owner/editor only) and rejects non-raster `data:` images (SVG) in content.

Verification on the live URL (final commit `093f78f`, real-time on): `scripts/smoke-api.sh` 68/68 and `scripts/smoke-collab.sh` 39/39, plus browser end-to-end checks of every feature listed in the README by a QA agent after each production deploy. Real-time co-editing was first enabled on a separate Vercel preview build against the production database and passed two-user editing, version restore, reload, viewer read-only, and image upload with 0 server errors and 0 rate-limit responses over ~5 minutes of polling.

## Server-Side Permission Enforcement

Access checks live in pure functions inside `src/lib/permissions.ts`:

- `resolveRole(userId, doc, shareRole, linkRole)` returns the highest effective role among `"owner"`, explicit `"editor"`/`"viewer"` share, and document `generalAccess` (`"editor"`/`"viewer"`), or `null`.
- `canRead(role)` allows any non-null role.
- `canEdit(role)` allows `"owner"` or `"editor"`.
- `canManage(role)` allows `"owner"` only.

Data access helpers in `src/lib/documents.ts` load the document, explicit share, and link access in a single query (`loadReadable`). Visiting a document through a General access link records a row in `link_visits` so it appears in the visitor's "Shared with me" list (`via: "link"`) and disappears automatically if the owner sets access back to `"restricted"`. If the document does not exist or `canRead` is false, `loadReadable` throws `NotFoundError` (`404`) so unauthorized callers cannot probe document IDs. `PATCH` checks `canEdit` and throws `403` for viewers. `DELETE`, explicit share mutations, and `PUT /api/documents/:id/access` check `canManage` and throw `403` for non-owners. Share lists (`shares`) are only populated in `DocumentDetail` when `canManage(role)` is true.

## Autosave, Optimistic Concurrency, and Collaboration

- **Storage format:** TipTap HTML is stored directly in `documents.content`. This matches the output of the file importers (`mammoth` for `.docx`, `marked` for `.md`, paragraph wrapping for `.txt`). TipTap parses HTML through its configured schema on load, dropping unsupported or unsafe tags such as `<script>`.
- **Optimistic concurrency (`409` conflict detection):** Autosave serializes queued edits and sends `baseUpdatedAt` on `PATCH /api/documents/:id`. The database update matches `WHERE id = ? AND updated_at = ?`. If another collaborator saved first, the server returns `409` and the editor displays a conflict banner letting the user choose **Reload latest** or **Keep my version**.
- **Version history:** Edits automatically create snapshots coalesced within 2 minutes (capped at 50 per document). Restoring an older snapshot records the current state first with `forceNewVersion` so restores are never destructive.
- **Presence and live updates:** An active editor or viewer sends a 5 s heartbeat (`POST /api/documents/:id/presence`), paused in background tabs and cleared on `pagehide` via `fetch(..., { method: "DELETE", keepalive: true })`. Heartbeat queries filter by current document access so revoked users disappear immediately, and changes to `updatedAt` trigger live refreshes for other readers.

## Priorities, Database Tradeoff, and Rationale

1. **Local SQLite vs. Production Postgres tradeoff:** `src/lib/db.ts` exposes a minimal `Db` interface (`execute` and `batch`). When `DATABASE_URL` or `POSTGRES_URL` is absent, it runs against `file:local.db` via `@libsql/client`, so reviewers run `npm install && npm run dev` with zero setup. When `DATABASE_URL` is present in production on Vercel, it uses Neon Postgres via `pg`, rewriting `?` placeholders to `$1, $2, ...` and wrapping `batch()` calls in `BEGIN`/`COMMIT`/`ROLLBACK`. Using two SQL engines introduces a risk of dialect drift, which is mitigated by keeping queries portable standard SQL and running the 68-check API smoke suite and 39-check collaboration smoke suite against both SQLite and a real Postgres 16 Docker container before deploying.
2. **Direct SQL over an ORM:** Raw parameterized SQL and `CREATE TABLE IF NOT EXISTS` on first access eliminate ORM configuration and migration steps inside a tight timebox.
3. **Adopting open-source editor primitives over building from scratch:** Toolbar controls and UI primitives were selectively adopted from Tiptap Simple Editor and Tiptap UI Components (MIT, 84 needed files) and `sanidhyy/google-docs-clone` (MIT, `Ruler` and `line-height` only, documented in `THIRD_PARTY_NOTICES.md`), avoiding third-party paid sync services (such as Liveblocks, Convex, or Clerk) and unlicensed clones.
4. **Honest sharing and validation:** Server-side role checks, clear HTTP error codes (`400`, `401`, `403`, `404`, `409`, `413`, `415`), write-time HTML sanitization (`src/lib/sanitize.ts`), and explicit file type limits were prioritized from the start.
5. **Real-time without paid infrastructure:** Co-editing uses Yjs (CRDT) with updates and awareness exchanged over short HTTP polling and stored in Postgres, instead of a WebSocket server or a hosted sync service. This keeps the whole stack on Vercel and Neon free tiers. The trade-off is higher latency (around a second) and more requests than a socket; the feature sits behind `NEXT_PUBLIC_REALTIME` so it can be switched off without code changes, and the optimistic-concurrency `409` path remains the fallback.
6. **Feature flags over half-finished releases:** Large features (real-time, Suggesting mode) were built behind flags and only enabled in production after live verification; anything not stable at the feature freeze stayed off and is listed below.
7. **No copyleft code:** LibreOffice (GPL-3.0) and ONLYOFFICE (AGPL-3.0) were reviewed for feature ideas only; no code was copied. Only MIT/Apache-compatible packages are used (see `THIRD_PARTY_NOTICES.md`).

## Known Limitations and Intentional Scope Cuts

- **Real-time co-editing over HTTP polling:** on in production, but latency is polling-bound (~0.7 s) and every open editor sends regular requests; a WebSocket transport would scale better. Comments, presence, and the outline refresh on their own intervals rather than through the CRDT.
- **Suggesting mode (off in production):** Text insert/delete suggestions with Accept/Reject are implemented and unit-tested behind `NEXT_PUBLIC_SUGGESTING`, but formatting suggestions, cross-paragraph deletes, export filtering of suggested deletions, and interaction with real-time co-editing are not finished.
- **Page setup:** Paper size, orientation, and margins ship. Headers, footers, and printed page numbers were cut before the freeze; the editor shows one continuous page rather than paginated sheets.
- **Authentication:** Simulated user picker with signed cookies by design, so reviewers can test sharing without accounts. Not production authentication.
- **Named versions:** Version history is automatic; naming a version was skipped because it needed a schema change late in the build.
- **Testing scope:** Vitest unit/integration tests plus HTTP smoke scripts and manual live end-to-end checks; there is no automated Playwright suite. Safari and Firefox were not tested.

## Next Steps (2 to 4 Hours)

1. **Pagination with headers, footers, and page numbers** on top of the existing `page_settings` column.
2. **Production authentication** (OAuth or passwordless magic link) and **email notifications** for shares and comment mentions; both need provider credentials, so they were deferred.
3. **WebSocket transport for Yjs** (for example one Durable Object per document) to cut real-time latency and request volume, plus **Playwright** multi-browser end-to-end tests.
4. **Finish Suggesting mode** (formatting suggestions, cross-paragraph deletes, export filtering).
5. Features seen in LibreOffice, ONLYOFFICE, and WordCraft that would add the most value for little effort: resizable table columns and merged cells, regex find and replace, image resize and text wrap, side-by-side version diff, named styles, and a true PDF export with selectable text.

