# Ajaia Collaborative Docs

A lightweight collaborative document editor inspired by Google Docs, built with Next.js App Router, TypeScript, Tailwind CSS, TipTap, SQLite (local), and Neon Postgres (production).

Live URL: https://ajaia-collab-docs-six.vercel.app (latest live deployment `81a789b` with `68/68` API smoke checks, `39/39` collaboration smoke checks, `172/172` Vitest tests across 24 files, and live E2E verification; latest `main` commit `093f78f` passes `172/172` Vitest tests locally)

## Features

- **Document management and rich text editing:** Create, rename, star, make an owned copy (`File -> Make a copy`), soft-delete to Trash (restore or delete forever), and edit documents. TipTap v3 editor (controls adapted from Tiptap Simple Editor and UI Components, MIT) with Bold, Italic, Underline, Strikethrough, Superscript, Subscript, Highlight/Color, Font family/size, Headings (H1 to H3), bullet/ordered/task lists (`Tab` nested indent), paragraph indentation (`Tab`/`Shift+Tab` and toolbar controls), alignment, line height, tables (`@tiptap/extension-table`, MIT), image insertion (HTTPS URLs and `<= 1 MB` raster uploads), blockquote, page break, in-document table of contents (`Update` button, focus-only outline), zoom (`75%` to `125%`), `Format -> Capitalization`, `Format -> Clear formatting` (`Ctrl/Cmd+\`), `Paint format`, `Insert -> Special characters`, `Insert -> Date`, sequential `Insert -> Footnote`, undo/redo, link popover, persisted per-document ruler margins, `File -> Page setup`, browser spellcheck, and `Tools -> Word count` (`Ctrl/Cmd+Shift+C` with selection vs. document counts). Debounced autosave (~800 ms) with Saving / Saved / Error status indicator and "Last edit by" indicator (opens Version history for editors/owners). Verified live on `81a789b`.
- **Home workspace:** Document dashboard separates "Owned by me" and "Shared with me" (including documents accessed via General access link) plus `Starred` and `Trash` views, with owner names, counts, role badges, full-text content search (permission-scoped server extraction with highlighted snippets, excluding Trash), title search, owner filter, A-to-Z / updated sort, and 5 starter templates. Verified live on `40f506f`.
- **Conflict-safe saving:** Optimistic concurrency via `baseUpdatedAt` returns `409` on stale writes, names the last editor in the conflict banner, prompts the user to "Reload latest" or "Keep my version" (restoring both body and title), and warns before leaving unsaved conflict/error states via navigation links or browser Back. Verified live on `1893332`.
- **Find and replace:** ProseMirror decoration-based search and replace (`Ctrl/Cmd+F` to find, `Ctrl/Cmd+H` to replace, `n/N` navigation, optional case sensitivity; viewer role gets Find-only). Verified live.
- **Document outline:** Sidebar Outline panel listing H1 to H3 headings with click-to-scroll and live updates on remote collaborator edits. Verified live.
- **File import:** Upload `.txt`, `.md`, or `.docx` files (max 2 MB) to create a new editable document titled from the filename. File type and size limits are enforced on the server and shown in the upload UI. Verified live across all three formats.
- **Document sharing and General access:** Share owned documents by email with `editor` or `viewer` access, copy document link, or set General access ("Anyone in Ajaia with the link" as `viewer` or `editor`, controlled only by the owner). Viewers see a read-only view and cannot edit; only owners can manage shares or delete documents. Verified live.
- **Collaboration features:**
  - **Comments and replies:** Inline text-quote comments with threaded replies, resolve toggle, 10 s polling, and anchored highlights that scroll/focus between editor text and comment cards (viewers can read, comment, reply, and delete their own replies; owners can delete any reply). Verified live on `40f506f`.
  - **Version history:** Automatic coalesced snapshots (max 50 versions per document) with read-only TipTap preview (XSS-sanitized on write and read) and non-destructive restore. Verified live (including live XSS E2E check).
  - **Presence and live updates:** Heartbeat collaborator avatars (5 s interval) and automatic document refresh on remote edits. Verified live.
- **Persistence:** Documents, shares, link visits, stars, trash, comments, versions, and presence are stored in SQLite (`file:local.db` locally via `@libsql/client`, zero setup) and Neon Postgres (`pg`) in production. Verified live.
- **Document exports (Markdown, Word `.docx`, and print PDF):** Download any readable document as `.md` (`GET /api/documents/:id/export`) preserving task list checkboxes (`[x]` / `[ ]`), `<mark>` highlights, `~~strikethrough~~`, `<sup>`/`<sub>`, footnotes, links, images, blockquotes, and GFM tables, or as `.docx` (`File -> Download as Word (.docx)` / `?format=docx`) preserving headings, inline styles, paragraph indent, footnotes, sub/superscript, lists, tables, and embedded data-URI images without server-side URL fetching, or print to PDF (`File -> Download as PDF (print)` with `@media print` `@page` size and margin rules). Verified live on `81a789b`.
- **Menu bar and shortcuts:** Docs-style top menu bar (File, Edit, Insert, Format, Tools, Help), keyboard shortcuts dialog (`Cmd+/`), and custom app icon/favicon (`icon.svg`). Verified live on `2183536`.
- **Page setup, per-document margin persistence, and raster image upload:** `File -> Page setup` supports Letter, A4, and Legal paper sizes, Portrait and Landscape orientation, and validated margins persisted per document (`page_settings` JSON column with `@media print` CSS synced across ruler and editors), alongside `Insert -> Image: Upload from computer` (`.png`, `.jpg`, `.gif`, `.webp` up to 1 MB with client and server SVG rejection). Verified live on `81a789b`.
- **Custom styled controls (`[TBD: pending redeploy and live verification]`):** Application-styled confirmation modals (`ConfirmDialog` replacing native `window.confirm`), styled checkboxes/radios/number inputs, and custom Popover `Select` controls replacing native `<select>` elements are committed on `main` (`093f78f`, `172/172` Vitest passing locally).
- **Flagged experimental modes (currently OFF in production):** A Yjs CRDT co-editing mode over HTTP polling with live carets (`NEXT_PUBLIC_REALTIME`, including a version-restore re-seed fix in `0fad292` that passed local `168/168` Vitest and a Vercel preview E2E check against production Postgres) and a text-only Suggesting mode with Accept/Reject (`NEXT_PUBLIC_SUGGESTING`) are present in the codebase behind feature flags that remain disabled in production pending final verification.

## Demo Accounts (Simulated Auth)

This app uses simulated sign-in by design so reviewers can test sharing across two browser windows without password setup. Selecting a user sets an HMAC-signed `ajaia_session` cookie.

| Name | Email | User ID |
|---|---|---|
| Alice Chen | `alice@ajaia.test` | `u_alice` |
| Bob Rivera | `bob@ajaia.test` | `u_bob` |
| Carol Okafor | `carol@ajaia.test` | `u_carol` |

To test sharing: sign in as Alice in one window, share a document with `bob@ajaia.test`, then sign in as Bob in a private window or another browser.

## Local Setup

No external database setup is required for local development. The database schema and the three seed users are created automatically on first request in `local.db`.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Scripts

- `npm run dev`: Start the Next.js development server.
- `npm run build`: Build for production.
- `npm run typecheck`: Run TypeScript type checking (`next typegen && tsc --noEmit`).
- `npm run lint`: Run ESLint.
- `npm test`: Run automated tests with Vitest (172/172 tests passing across 24 files on live `81a789b` and latest `main` `093f78f`, covering permissions, document access, file import, Markdown and DOCX export, version history, comments and replies, full-text search, document copy and word count, presence, HTML sanitization, find/replace, editor formatting tools, line-height/image validation, page settings, page setup, general access, trash, stars, blocks, co-editing, and suggesting).

## Production Environment Variables

For production deployment (Vercel + Neon Postgres):

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes (prod) | Postgres connection string (or `POSTGRES_URL`). When omitted locally, the app defaults to SQLite (`file:local.db`). |
| `SESSION_SECRET` | Yes (prod) | Secret key for signing `ajaia_session` cookies. |
| `NEXT_DIST_DIR` | No | Custom Next.js build directory (defaults to `.next`). Useful for running parallel local dev servers. |
| `NEXT_PUBLIC_REALTIME` | No | Experimental flag (`1` to enable) for Yjs HTTP-polling co-editing. Off by default. |
| `NEXT_PUBLIC_SUGGESTING` | No | Experimental flag (`1` to enable) for Suggesting mode. Off by default. |

## Supported File Uploads

- **Allowed extensions:** `.txt`, `.md`, `.docx`
- **Maximum size:** 2 MB (`2 * 1024 * 1024` bytes)
- **Behavior:** Imported files are converted to TipTap-compatible HTML (`marked` for Markdown with raw HTML escaped, `mammoth` with `styleMap: ["u => u"]` for DOCX so headings, lists, bold, italic, and underline are preserved, and paragraph splitting for plain text) and saved as a new document owned by the uploader. Empty files return `400`, oversized files return `413`, and unsupported extensions return `415`.
- **Sample files for testing:** Ready-to-upload samples are included in `samples/`:
  - `samples/project-brief.docx` (real Word Heading styles, ordered/bullet lists, bold, italic, underline)
  - `samples/meeting-notes.md`
  - `samples/plain-note.txt`

## Folder Structure

```text
THIRD_PARTY_NOTICES.md    # MIT notices for adapted TipTap UI and ruler/line-height code
samples/                  # Ready-to-upload sample files (.docx, .md, .txt)
src/
  app/
    api/
      documents/          # List, create, read, update, soft-delete documents
        [id]/
          access/         # Set General access (restricted / viewer / editor)
          collab/         # Yjs HTTP-polling sync and awareness (flagged OFF by default)
          comments/       # List, create, resolve comments, and manage threaded replies
          copy/           # Make an owned copy of a readable document
          export/         # Download document as Markdown (.md) or Word (.docx)
          presence/       # Heartbeat collaborator presence
          restore-from-trash/ # Restore a soft-deleted document from Trash
          shares/         # Upsert and revoke document shares
          star/           # Toggle per-user star status
          versions/       # List, inspect, and restore document snapshots
      import/             # Multipart file upload (.txt, .md, .docx)
      me/                 # Current signed-in user
      session/            # Sign in / sign out cookie handlers
      stars/              # List starred document IDs for current user
      trash/              # List soft-deleted documents in Trash
      users/              # List seed users
    documents/            # Document list (Owned/Shared/Starred/Trash) and editor routes
    icon.svg              # Custom app icon and favicon
    not-found.tsx         # Custom 404 page
    page.tsx              # Sign-in / redirect entry
  components/             # Editor, menu bar, Page setup, ConfirmDialog, find/replace, outline, comments, history, presence, ruler, trash, suggestions, UI primitives
  lib/
    collab.ts             # Yjs update/awareness persistence and reset markers (flagged)
    collab/               # HTTP polling provider and useCollab hook
    comments.ts           # Comment data access and permission rules
    db.ts                 # Dual SQLite/Postgres DB adapter, schema init, seed users
    documents.ts          # Document, share, trash, and star queries with optimistic concurrency + Zod
    export.ts             # HTML to Markdown converter for export
    export-docx.ts        # HTML to Word (.docx) converter for export
    http.ts               # Error classes and route handler wrapper
    import.ts             # txt/md/docx conversion and validation
    permissions.ts        # Pure role and access checks
    presence.ts           # Heartbeat presence tracking and cleanup
    sanitize.ts           # Defence-in-depth HTML sanitization on write
    session.ts            # HMAC cookie signing and verification
    types.ts              # Shared TypeScript contracts and constants
    versions.ts           # Coalesced version history snapshots and restore
tests/
  blocks-html.test.ts     # Page break, TOC, and block HTML tests
  collab.test.ts          # Yjs HTTP-polling collab and reset marker tests
  comments.test.ts        # Document comment permissions and resolution tests
  copy.test.ts            # Make a copy and word count tests
  documents.test.ts       # Document access, optimistic concurrency, and sharing tests
  editor-tools.test.ts    # Clear formatting, paint format, case transform, indent, footnote tests
  export.test.ts          # HTML to Markdown export tests
  export-docx.test.ts     # DOCX export and mammoth round-trip tests
  find-replace.test.ts    # Find-and-replace extension tests
  general-access.test.ts  # Link-based General access and permission tests
  import.test.ts          # File import (.txt, .md, .docx) validation/conversion tests
  line-height-image.test.ts # Line-height and raster image upload/sanitization tests
  page-settings.test.ts   # Per-document margin persistence and validation tests
  page-setup.test.ts      # Page setup paper size, orientation, and margin validation tests
  permissions.test.ts     # Pure permission helper tests
  presence.test.ts        # Heartbeat presence and access-filter tests
  sanitize.test.ts        # HTML sanitization regression tests
  search.test.ts          # Permission-scoped document content search tests
  stars.test.ts           # Per-user starred documents tests
  suggestions.test.ts     # Suggesting mode mark tests
  trash.test.ts           # Soft-delete, restore, and permanent delete tests
  versions.test.ts        # Version history coalescing and restore tests
  fixtures/               # Sample test fixtures
```
