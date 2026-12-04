# Submission Summary

**Author:** Hans Gunawan

- **Live product:** https://ajaia-collab-docs-six.vercel.app
- **Walkthrough video:** see `VIDEO_URL.txt`
- **Source code:** https://github.com/Shenhan01-sys/ajaia-collab-docs (also `source-code.zip` in this folder; (the development vault with decisions, bug book, and agent logs is in `docs/dev-vault/`))

## Folder contents

- `source-code.zip` – full Next.js project (no `node_modules`, no `.env`, no local database)
- `README.md` – features, demo accounts, supported uploads, local setup, tests
- `ARCHITECTURE.md` – system design, data model, API contract, permission model, priorities, scope cuts, next steps
- `AI_WORKFLOW.md` – AI tools used, where they helped, what was changed or rejected, how output was verified
- `SUBMISSION.md` – this file
- `VIDEO_URL.txt` – walkthrough video link
- `THIRD_PARTY_NOTICES.md` – attributions for adapted MIT code
- `screenshots/` – captures of the live app

## Demo accounts (no password)

`alice@ajaia.test` (Alice Chen) · `bob@ajaia.test` (Bob Rivera) · `carol@ajaia.test` (Carol Okafor). Use a private window for the second user.

## Run locally

```bash
npm install
npm run dev     # http://localhost:3000, SQLite created automatically
npm test
```

Results on the final deployed commit `093f78f`: `npm test` 172/172 tests in 24 files, typecheck/lint/build clean on a clean `git archive`; on the live URL `scripts/smoke-api.sh` 68/68 and `scripts/smoke-collab.sh` 39/39.

## What works end to end (verified on the live URL)

- Create, rename, rich-text edit, autosave, reload with formatting intact.
- Import `.txt`, `.md`, `.docx` into new documents; export `.md`, `.docx`, and print to PDF.
- Share as editor or viewer, General access by link, "Shared with me", read-only viewer, no access for others (`404`).
- Comments with threaded replies, version history with restore, presence, save-conflict banner naming the other editor.
- Trash, Starred, Make a copy, full-text search scoped to the user's permissions.
- Docs-style menus and toolbar: tables, images (URL or upload up to 1 MB), page setup and margins, find and replace, outline, table of contents, footnotes, word count, keyboard shortcuts, paint format, and more.
- **Real-time co-editing** with named cursors between two browsers (Yjs over HTTP polling).

## What is partial

- **Real-time** relies on HTTP polling (~0.7 s latency) rather than WebSockets.
- **Suggesting mode** is built but off in production (text insert/delete only).
- **Page setup** has no headers, footers, or printed page numbers; the editor is one continuous page.
- **Sign-in** is simulated on purpose (demo account picker).

## Next 2 to 4 hours

1. Pagination with headers, footers, and page numbers.
2. Real authentication and email notifications for shares and mentions.
3. WebSocket transport for real-time editing and a Playwright end-to-end suite.
4. Finish Suggesting mode.

Details and rationale: `ARCHITECTURE.md` → "Known Limitations" and "Next Steps".
