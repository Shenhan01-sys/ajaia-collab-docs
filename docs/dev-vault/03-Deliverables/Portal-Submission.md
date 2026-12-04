# Ajaia AI-Native Full Stack Assignment Submission

- **Google Drive Deliverables Folder:** [TBD]
- **Live Product URL:** https://ajaia-collab-docs-six.vercel.app (`81a789b` live with `68/68` API smoke checks, `39/39` collaboration smoke checks, `172/172` Vitest tests across 24 files, and live E2E verification; `main` HEAD `093f78f` passes `172/172` Vitest locally)
- **Video Walkthrough URL:** [TBD]
- **Source Code Repository:** `https://github.com/Shenhan01-sys/ajaia-collab-docs` [TBD: confirm reviewer access]

## Demo Accounts (Simulated Sign-In)

Select any user on the landing page (no password required; sets an HMAC-signed `ajaia_session` cookie):

- `alice@ajaia.test` (Alice Chen)
- `bob@ajaia.test` (Bob Rivera)
- `carol@ajaia.test` (Carol Okafor)

To test sharing: sign in as Alice in one window, share a document with `bob@ajaia.test`, and sign in as Bob in a second private window.

## Local Setup

```bash
npm install
npm run dev
```

No database setup is needed locally. The app creates `local.db`, tables, and seed users automatically on first use.

Run tests:

```bash
npm test
```

## Summary of What Was Built

- **Core Document Editor:** Next.js 16 App Router, TypeScript, Tailwind CSS, and TipTap v3 rich-text editor (toolbar controls selectively adapted from Tiptap Simple Editor / UI Components MIT) with 5 home templates, Starred and Trash views, search/filter/sort, rename, tables, find-and-replace, outline, persisted per-document ruler margins, `File -> Page setup` (`Letter`/`A4`/`Legal`, orientation, `@page` print CSS), line height, HTTPS and `<= 1 MB` raster images, superscript/subscript, page break, TOC, zoom, spellcheck, word count, "Last edit by", debounced autosave, `409` conflict detection with named editor and unsaved-exit guards. Verified live on `81a789b` / `1893332` / `c60a5ee`.
- **File Upload & Export:** Server-validated import of `.txt`, `.md`, and `.docx` (max 2 MB) converted into editable documents, plus Markdown (`.md`) and Word (`.docx`) downloads. Supported formats and limits are displayed in the UI and README. Verified live across all three formats.
- **Sharing & Permissions:** Role-based sharing (`owner`, `editor`, `viewer`), Copy link, and General access ("Anyone in Ajaia with the link" as viewer or editor, appearing in "Shared with me" via `link_visits`), enforced on the server (`404` hidden, `403` viewer write block). Direct sharing and General access API + UI verified live on `c60a5ee`.
- **Collaboration Features:** Anchored inline comments with resolve toggle, coalesced version history (max 50, XSS-hardened read-only preview, non-destructive restore), 5 s heartbeat presence avatars with live updates, and Markdown export (`GET /api/documents/:id/export` with `- [x]`/`- [ ]`, `<mark>`, and GFM tables). Core collaboration, live XSS preview, and checklist export verified live.
- **Persistence:** Dual SQLite/Postgres adapter (`src/lib/db.ts`) using zero-setup `file:local.db` locally (`@libsql/client`) and Neon Postgres (`pg`) in production. Verified live.

## What Works vs. What Is Partial

- **Works (verified):**
  - Core editing, 5 templates, Starred and Trash (soft delete, restore, permanent delete), title and permission-scoped full-text content search, filter/sort, `.txt`/`.md`/`.docx` upload, `<= 1 MB` raster image upload (`png`/`jpg`/`gif`/`webp`, SVG rejected client and server), `.md` and `.docx` download, `Make a copy`, PDF print (`@media print`), role-based sharing, named-editor `409` conflict banner + "Keep my version" title restore + unsaved-exit guards, quote comments + threaded replies + anchored highlights + resolve, multi-author version history + restore, History XSS protection, presence avatars (`<= 1.3 s`), live updates (`2.0 s`), General access API + UI, Docs-style menu bar, keyboard shortcuts dialog, tables, find-and-replace, remote-updating outline, superscript/subscript, page break, focus-only TOC + `Update`, zoom, "Last edit by", `Clear formatting`, `Paint format`, `Special characters`, `Capitalization`, `Insert -> Date`, paragraph indent, sequential `Insert -> Footnote`, persisted per-document `page_settings` margins, `File -> Page setup` (`Letter`/`A4`/`Legal`, Portrait/Landscape, margin validation, `@page` print CSS), MIT ruler/line-height/image tools, custom logo/favicon (`icon.svg`), `68/68` API smoke checks, and `39/39` collaboration smoke checks verified end-to-end on the live URL (`81a789b` / `2183536` / `40f506f` / `1893332`).
  - `npm test`: `172/172` Vitest tests passing across 24 files on live `81a789b` and `093f78f`, plus clean-archive `next typegen && tsc --noEmit` and production build.
- **Partial / Intentional Scope Cuts:**
  - **Flagged experimental features (OFF in production):** Yjs co-editing over HTTP polling with live carets (`NEXT_PUBLIC_REALTIME`, with a version-restore re-seed fix in `0fad292` + `7d4d60b` that passed local tests and a Vercel preview E2E check against production Postgres with `0` server errors) and text-only Suggesting mode (`NEXT_PUBLIC_SUGGESTING`) are implemented and unit-tested, while remaining disabled in production pending final verification (Suggesting mode still lacks formatting suggestions, cross-paragraph deletes, and export filtering).
  - **Page setup scope cut and pending UI polish (`[TBD]`):** Text headers/footers and print page numbering were intentionally omitted before feature freeze. Application-styled confirmation modals (`ConfirmDialog`) and custom Popover `Select` controls (`3ec4355`, `0751966`, `093f78f`, `172/172` Vitest locally) are committed on `main` and awaiting redeploy and live verification. Native print dialog and Safari/Firefox were not tested.
  - **Authentication & external services:** Simulated user picker instead of real OAuth/password auth for frictionless reviewer testing; email notifications and nested folders remain out of scope.
- **Next 2 to 4 Hours:** Production OAuth or magic-link authentication, transactional email notifications for shares and comment mentions, hierarchical document folders, plus upgrading Yjs HTTP polling to persistent WebSocket sync rooms (Durable Objects / `workerd` via `workerd.dev`) and automated Playwright E2E coverage.

## Key Engineering & AI Workflow Highlights

- Pivoted production DB from Turso to Neon Postgres via a small dual-dialect SQLite/Postgres adapter (`src/lib/db.ts`) when Turso required browser terms approval, keeping local reviewer setup to two commands and verifying all 38 API smoke checks on Postgres 16 before deploying.
- Locked shared API/DB/permission contracts in code before running parallel implementation tasks.
- Selectively adapted Tiptap Simple Editor / UI Components (MIT, 84 needed files) and `sanidhyy/google-docs-clone` ruler/line-height (MIT, documented in `THIRD_PARTY_NOTICES.md`) instead of opaque full-app clones or paid third-party sync backends, and verified 172 Vitest tests on live `81a789b` (and `093f78f`) plus 107 HTTP smoke checks (`68` API + `39` collaboration) on live Vercel + Neon Postgres.
