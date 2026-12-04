# Submission Summary

- **Live Product URL:** https://ajaia-collab-docs-six.vercel.app (`81a789b` live with `68/68` API smoke checks, `39/39` collaboration smoke checks, `172/172` Vitest tests across 24 files, and live E2E verification; latest `main` commit `093f78f` passes `172/172` Vitest tests locally)
- **GitHub Repository:** `https://github.com/Shenhan01-sys/ajaia-collab-docs` [TBD: confirm public visibility or reviewer access]
- **Video Walkthrough URL:** [TBD] (also listed in `VIDEO_URL.txt`)

## Folder Contents

Exact contents of this submission folder:

- `app/` (or `source-code.zip`): Full Next.js source code (excluding `node_modules` and `.env`) [TBD: confirm final package format]
- `THIRD_PARTY_NOTICES.md`: MIT license attributions for adapted TipTap UI and ruler/line-height components
- `ARCHITECTURE.md`: System architecture, Mermaid diagrams, data model, API contract, permission model, and scope cuts
- `AI_WORKFLOW.md`: AI tools used, acceleration areas, rejected/modified outputs, and verification steps
- `SUBMISSION.md`: This inventory and status summary
- `VIDEO_URL.txt`: Plain-text file containing the walkthrough video URL
- `screenshots/`: Live captures (`live-signin.png`, `live-documents.png`, `live-editor.png`, `live-viewer.png`) and local verification screenshots in `screens/`.

## Demo Accounts (Simulated Sign-In)

No passwords are required. Select an account on the home page:

- `alice@ajaia.test` (Alice Chen)
- `bob@ajaia.test` (Bob Rivera)
- `carol@ajaia.test` (Carol Okafor)

## Local Run Instructions

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. No database setup is needed locally; SQLite (`local.db`) initializes automatically on first use.

To run automated tests:

```bash
npm test
```

172/172 Vitest tests passing across 24 files on live `81a789b` and `093f78f`, plus 68/68 API smoke checks and 39/39 collaboration smoke checks passing on live `81a789b`, local Postgres 16 (Docker), and SQLite.

## What Works

- **Core editing, upload, sharing, collaboration, and persistence (verified live on `https://ajaia-collab-docs-six.vercel.app`, `9c6902f`):**
  - Sign-in picker (`alice`, `bob`, `carol` `@ajaia.test`), home dashboard ("Owned by me" vs "Shared with me", owner names, counts, search, filter, sort, 5 starter templates).
  - TipTap Docs-style editor (Bold, Italic, Underline, Font/Size, Text color, Highlight, Link, Align, H1 to H3, bullet/ordered/task lists with `Tab` nesting, Undo/Redo), rename, autosave `Saving/Saved/Error`, and reload persistence.
  - `.txt`, `.md`, and `.docx` upload converted to editable documents (`samples/*` tested live; 3 MB and `.pdf` rejected with clear messages).
  - Role-based sharing (`owner`, `editor`, `viewer`), viewer read-only banner (`403` on `PATCH`, History hidden, viewer can still comment), and hidden documents for non-shared users (`404`).
  - Collaboration verified live across two separate browser hosts: presence avatars (`<= 1.3 s`), live edit refresh (`2.0 s`), optimistic concurrency `409` conflict banner (`Reload latest` and `Keep my version`), quote comments + resolve (`1.0 s`), and multi-author version history preview + restore.
  - Markdown export (`GET /api/documents/:id/export`) returning `200` with `<mark>` highlights and `- [x]` / `- [ ]` task-list checkboxes.
  - History preview stored-XSS protection (`src/lib/sanitize.ts` + read-only TipTap preview, `d99765c`) and task-list Markdown export (`a7e7a57`) verified end-to-end on the live deployment.
  - General access link sharing (`PUT /api/documents/:id/access` + `link_visits` + Share UI + link banner), Docs-style menu bar + print CSS, tables + GFM table Markdown export, find-and-replace, anchored comments, remote-updating Outline, MIT ruler/line-height/image URL tools, and UI polish (custom `icon.svg`, per-document tab titles, skeletons, 404/no-access cards, responsive mobile header) verified live on `c60a5ee`.
  - Word `.docx` download (`File -> Download as Word (.docx)` / `?format=docx`, OOXML + `mammoth` round-trip verified), Trash (`Move to trash`, `Trash` tab, `Restore`, `Delete forever`), per-user Starred documents, superscript/subscript (plus `<sup>`/`<sub>` Markdown export), page break (with immediate post-menu typing focus), in-document TOC + `Update` (with focus-only outline toggle), zoom (`75%`/`100%`/`125%`), "Last edit by" indicator (with Version history shortcut for editors/owners), threaded comment replies (permission-checked create/delete + polling), permission-scoped full-text document search (plain-text snippet highlights, Trash excluded), named-editor `409` conflict banner, `"Keep my version"` title restore, `"You have unsaved changes. Leave anyway?"` exit guards (`All documents`, logo, `Back`), `File -> Make a copy` (with viewer copy creating an owned copy without shares or comments), `File -> Download as PDF (print)` (`@media print`), `Tools -> Word count` (`Ctrl/Cmd+Shift+C`), `Help -> Keyboard shortcuts` (`Ctrl/Cmd+/`), `Format -> Clear formatting` (`Ctrl/Cmd+\`), `Paint format`, `Insert -> Special characters`, `Format -> Capitalization`, `Insert -> Date`, paragraph indent (`Tab`/`Shift+Tab` + toolbar + `.docx` indent), sequential `Insert -> Footnote` (including `.md` and `.docx` export), persisted per-document ruler margins (`page_settings` JSON column with `@media print` sync), `<= 1 MB` raster image upload (`png`/`jpg`/`gif`/`webp`, SVG rejected client and server), and `File -> Page setup` (`Letter`/`A4`/`Legal`, Portrait/Landscape, margin validation, `@page` print CSS) verified live on `1893332`, `40f506f`, `2183536`, and `81a789b` (`68/68` API smoke checks, `39/39` collaboration smoke checks).
  - `allowedDevOrigins` (`8706bc5`) and clean-clone `npm run typecheck` (`next typegen && tsc --noEmit`, `c60a5ee`) verified.

## What Is Partial

- **Flagged experimental features (OFF in production):** Yjs CRDT co-editing over HTTP polling with live carets (`NEXT_PUBLIC_REALTIME`, including a History restore re-seed fix committed in `0fad292` + `7d4d60b`, `172/172` Vitest locally, and a passing Vercel preview E2E check against production Postgres with `0` server errors) and text-only Suggesting mode (`NEXT_PUBLIC_SUGGESTING`) are built and unit-tested, while remaining disabled in production pending final multi-window verification (Suggesting mode does not yet support formatting suggestions, cross-paragraph deletes, or export filtering).
- **Authentication:** Simulated user picker with HMAC-signed cookies by design so reviewers can test sharing without creating accounts.
- **Page setup scope cut and pending UI polish (`[TBD]`):** Text headers/footers and print page numbering were intentionally omitted before feature freeze. Application-styled confirmation modals (`ConfirmDialog`), styled checkboxes/radios/number inputs, and custom Popover `Select` controls (`3ec4355`, `0751966`, `093f78f`, `172/172` Vitest locally) are committed on `main` and awaiting redeploy and live verification. Native print dialog and Safari/Firefox browsers were not tested.

## Next 2 to 4 Hours

With 2 to 4 additional hours, the remaining out-of-scope additions would be:

1. **Production authentication:** Add OAuth or passwordless magic-link sign-in for deployments beyond the simulated reviewer accounts.
2. **Email notifications:** Add transactional email alerts for document shares, access updates, and comment mentions.
3. **Nested folders:** Add hierarchical folders for workspace organization alongside search, filters, Starred, and Trash.
4. **WebSocket transport upgrade and Playwright E2E:** Upgrade Yjs HTTP polling to persistent WebSocket sync rooms (one Durable Object per document on Cloudflare free tier or self-hosted `workerd` via `workerd.dev`) and add automated multi-browser Playwright coverage.
