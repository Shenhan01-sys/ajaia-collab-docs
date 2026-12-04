# Ajaia Collaborative Docs

**Author:** Hans Gunawan

A collaborative document editor modeled on the Google Docs experience: create, format, import, share, comment on, and co-edit rich-text documents.

- **Live demo:** https://ajaia-collab-docs-six.vercel.app
- **Stack:** Next.js 16 (App Router), React, TypeScript, Tailwind CSS, TipTap 3, Yjs, SQLite (local) / Neon Postgres (production), Vercel.
- **More:** [Architecture](ARCHITECTURE.md) · [AI workflow](AI_WORKFLOW.md) · [Submission summary](SUBMISSION.md) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [Development vault](docs/dev-vault/START-HERE.md) (decisions, backlog, bug book, agent logs)

## Demo accounts

Sign-in is simulated by design so reviewers can test sharing without creating accounts: pick a user on the sign-in page (no password). The choice is stored in an HMAC-signed `ajaia_session` cookie.

| User | Email |
| --- | --- |
| Alice Chen | `alice@ajaia.test` |
| Bob Rivera | `bob@ajaia.test` |
| Carol Okafor | `carol@ajaia.test` |

To try sharing, sign in as Alice, share a document with `bob@ajaia.test`, then open a private window (or another browser), sign in as Bob, and open it from **Shared with me**.

## Features

**Documents and home**
- Create, rename, autosave (Saving / Saved / Error status), reload with content and formatting intact.
- Home with **All documents / Starred / Trash** tabs, "Owned by me" vs "Shared with me" with owner names and role badges, title and **full-text content search** (permission-scoped, highlighted snippets), owner filter, sort, and 5 starter templates.
- Trash (restore or delete forever), Starred, **File → Make a copy**.

**Editor**
- Docs-style menu bar (File, Edit, Insert, Format, Tools, Help) and toolbar.
- Bold, italic, underline, strikethrough, superscript/subscript, text color, highlight, font family and size, headings, bullet / numbered / checklist lists, alignment, line spacing, paragraph indent (Tab / Shift+Tab), links, tables, blockquote.
- Images from an HTTPS URL or **uploaded from your computer** (PNG, JPG, GIF, WebP up to 1 MB; SVG rejected).
- Page break, table of contents, footnotes, date, special characters, capitalization, clear formatting, paint format.
- **File → Page setup** (Letter / A4 / Legal, portrait / landscape, margins), ruler margins saved per document and applied to print.
- Find and replace (Ctrl/Cmd+F, Ctrl/Cmd+H), outline panel, zoom, word count (Ctrl/Cmd+Shift+C), keyboard shortcuts dialog (Ctrl/Cmd+/), browser spellcheck.

**Collaboration**
- Share by email as **editor** or **viewer**; **General access** "Anyone in Ajaia with the link" as viewer or editor (owner only). Viewers get a read-only document.
- Comments anchored to selected text, threaded replies, resolve.
- Version history with read-only preview and non-destructive restore; "Last edit was … by …" indicator.
- Presence avatars and live updates; save-conflict detection (`409`) with a banner naming the other editor ("Reload latest" / "Keep my version") and a warning before leaving with unsaved changes.
- **Real-time co-editing** (on in production): edits from other editors appear live with named, colored cursors, using Yjs (CRDT) synced over short HTTP polling (~0.7 s) into Postgres, with no WebSocket server or paid sync service. Controlled by `NEXT_PUBLIC_REALTIME`.

**Import and export**
- Upload `.txt`, `.md`, or `.docx` (max 2 MB) to create a new editable document. Sample files are in [`samples/`](samples/).
- Download as Markdown (`.md`), Word (`.docx`), or PDF (browser print with print styles).

## Supported file uploads

| Use | Types | Limit |
| --- | --- | --- |
| Import as document | `.txt`, `.md`, `.docx` | 2 MB; empty → `400`, too large → `413`, other types → `415` |
| Image in a document | `.png`, `.jpg`, `.gif`, `.webp` | 1 MB; SVG and other types rejected in the browser and on the server |

## Run locally

Requires Node.js 22.13 or newer and npm (Node.js 24 LTS recommended). No `.env` file or external database is needed: the app creates `local.db` (SQLite) and seeds the demo users on first request.

```bash
npm install
npm run dev
```

Open http://localhost:3000. For two users at once locally, use a private window, or `localhost` in one tab and `127.0.0.1` in another.

## Tests and checks

```bash
npm test            # Vitest: permissions, documents, sharing, import/export, history, comments, search, trash, stars, collab, sanitization, editor tools
npm run typecheck   # next typegen && tsc --noEmit
npm run lint
npm run build
```

API smoke tests against a running server: `scripts/smoke-api.sh` and `scripts/smoke-collab.sh`.

Results on the final deployed commit `093f78f`: `npm test` 172/172 tests in 24 files, typecheck/lint/build clean on a clean `git archive`; on the live URL `scripts/smoke-api.sh` 68/68 and `scripts/smoke-collab.sh` 39/39.

## Production configuration

The live app runs on Vercel with Neon Postgres (free tiers; reviewers pay nothing).

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` (or `POSTGRES_URL`) | Production | Postgres connection string. Without it the app uses local SQLite. |
| `SESSION_SECRET` | Production | Secret for signing session cookies. |
| `NEXT_PUBLIC_REALTIME` | No | `1` enables Yjs real-time co-editing with live cursors. |
| `NEXT_PUBLIC_SUGGESTING` | No | `1` enables the experimental Suggesting mode (off in production). |
| `NEXT_DIST_DIR` | No | Custom build directory for running parallel dev servers. |

## Project structure

- `src/app/` – pages and API routes (`/api/documents/*`, `/api/import`, `/api/session`, `/api/trash`, `/api/stars`, …)
- `src/components/` – editor, menus, toolbar, sharing, comments, history, outline, presence, UI primitives
- `src/lib/` – database adapter (SQLite/Postgres), permissions, documents, import/export, sanitization, sessions, collab
- `tests/` – Vitest suites and fixtures · `samples/` – files to try import · `scripts/` – smoke tests
