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

Core tables (`users`, `documents`, `shares`, `comments`, `comment_replies`, `versions`, `presence`) plus `link_access`, `link_visits`, `trash`, `stars`, and flagged `yjs_updates`/`awareness` store application state, sharing roles, collaboration, and document lifecycle.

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

Core CRUD, sharing, import, Markdown (with `<sup>`/`<sub>`, footnotes, and GFM tables) and `.docx` export, Trash, Starred, `Make a copy`, `Word count`, `Clear formatting`, `Paint format`, `Special characters`, `Capitalization`, `Insert -> Date`, paragraph indent, `Insert -> Footnote`, version history, comments and threaded replies, permission-scoped full-text search, presence, conflict detection (with named editor and unsaved-exit confirmation), History XSS sanitization, General access, per-document `page_settings` margins, `<= 1 MB` raster image upload (SVG rejected), `File -> Page setup` (`Letter`/`A4`/`Legal`, orientation, `@page` print CSS), rich-editor UI additions, and all 68 API smoke checks + 39 collaboration smoke checks verified on the live URL (`81a789b` / `2183536` / `40f506f`).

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

1. **Local SQLite vs. Production Postgres tradeoff:** `src/lib/db.ts` exposes a minimal `Db` interface (`execute` and `batch`). When `DATABASE_URL` or `POSTGRES_URL` is absent, it runs against `file:local.db` via `@libsql/client`, so reviewers run `npm install && npm run dev` with zero setup. When `DATABASE_URL` is present in production on Vercel, it uses Neon Postgres via `pg`, rewriting `?` placeholders to `$1, $2, ...` and wrapping `batch()` calls in `BEGIN`/`COMMIT`/`ROLLBACK`. Using two SQL engines introduces a risk of dialect drift, which is mitigated by keeping queries portable standard SQL and running the full 38-check API smoke suite and 39-check collaboration smoke suite against both SQLite and a real Postgres 16 Docker container before deploying.
2. **Direct SQL over an ORM:** Raw parameterized SQL and `CREATE TABLE IF NOT EXISTS` on first access eliminate ORM configuration and migration steps inside a tight timebox.
3. **Adopting open-source editor primitives over building from scratch:** Toolbar controls and UI primitives were selectively adopted from Tiptap Simple Editor and Tiptap UI Components (MIT, 84 needed files) and `sanidhyy/google-docs-clone` (MIT, `Ruler` and `line-height` only, documented in `THIRD_PARTY_NOTICES.md`), avoiding third-party paid sync services (such as Liveblocks, Convex, or Clerk) and unlicensed clones.
4. **Honest sharing and validation:** Server-side role checks, clear HTTP error codes (`400`, `401`, `403`, `404`, `409`, `413`, `415`), write-time HTML sanitization (`src/lib/sanitize.ts`), and explicit file type limits were prioritized from the start.

## Known Limitations and Intentional Scope Cuts

- **Real-time collaborative sync (flagged OFF in production):** Live production uses optimistic concurrency (`409` conflict banner naming the last editor, "Reload latest" / "Keep my version" with title restore, and unsaved navigation guards via the browser Navigation API + `beforeunload`) plus 5 s heartbeat presence and polling. A Yjs (CRDT) co-editing mode over HTTP polling with live carets (`NEXT_PUBLIC_REALTIME`) is implemented and verified locally (`172/172` Vitest, including a fix in `0fad292` + `7d4d60b` that re-seeds active editors after a Version history restore) and on a Vercel preview deployment against production Postgres (`0` server errors across 100 logged events), while the production flag remains OFF pending final multi-window verification.
- **Suggesting mode (flagged OFF in production):** Text insert/delete suggestion marks with Accept/Reject and Viewing mode (`NEXT_PUBLIC_SUGGESTING`) are implemented and unit-tested (`172/172` Vitest on `81a789b` and `093f78f`), but remain disabled in production because formatting suggestions, cross-paragraph deletes, export exclusion of rejected/deleted marks, and co-editing interaction are not yet complete.
- **Page setup scope cut and pending UI polish (`[TBD]`):** `File -> Page setup` (`Letter`/`A4`/`Legal`, Portrait/Landscape, per-document `page_settings` margins, and `@page` print CSS) and `<= 1 MB` raster image upload (`png`/`jpg`/`gif`/`webp`, SVG rejected client and server) are verified live on `81a789b`. Text headers/footers and print page numbering were intentionally cut before freeze. Application-styled `ConfirmDialog` modals and custom Popover `Select` controls (`3ec4355`, `0751966`, `093f78f`, `172/172` Vitest locally) are committed on `main` and awaiting redeploy and live verification (`[TBD]`).
- **No Playwright E2E suite:** Automated tests focus on Vitest unit/integration tests (`172/172` passing across 24 files on live `81a789b` and `093f78f`) and HTTP smoke checks (`68/68` API and `39/39` collaboration on live `81a789b` and Postgres 16). Native print dialog and Safari/Firefox were not tested.

## Next 2 to 4 Hours

With 2 to 4 additional hours, the remaining intentionally excluded capabilities would be:

1. **Production authentication:** Replace the simulated demo user picker with OAuth or passwordless magic-link sign-in (deferred because real identity providers require owner credentials and slow down zero-setup reviewer testing).
2. **Email notifications:** Send transactional email alerts for document shares, access changes, and comment mentions (deferred because email delivery requires external provider credentials and sender verification).
3. **Hierarchical folders:** Add nested folder organization alongside the existing search, owner filter, sort, Starred, and Trash views.
4. **WebSocket transport upgrade and Playwright E2E:** Upgrade Yjs HTTP polling to persistent WebSocket sync rooms (one Durable Object per document on Cloudflare free tier or self-hosted `workerd`, which added experimental Durable Object clustering and an official Docker image on Dec 4, 2026 via `workerd.dev`) and add automated multi-browser Playwright E2E tests.
