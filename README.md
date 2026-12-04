# Ajaia Collaborative Docs

A lightweight document editor for writing, sharing and reviewing rich-text documents.

Live demo: https://ajaia-collab-docs-six.vercel.app

## Features

- Create, rename, edit and delete documents. Changes save automatically.
- Format text with headings, bold, italic, underline, lists, links, alignment and other editor controls.
- Start from a blank document or a meeting, project, checklist or weekly status template. Search, filter and sort the document list.
- Share documents with an editor or viewer. The home page separates documents you own from those shared with you.
- Add comments to selected text, resolve comments, browse earlier versions and restore a version. Viewers can comment but cannot edit a document.
- See active collaborators and receive remote updates. If two people save conflicting changes, choose whether to reload the latest version or keep your own.
- Import `.txt`, `.md` and `.docx` files up to 2 MB as editable documents. Sample files are in [`samples/`](samples/).
- Export documents as Markdown.
- Use the editor menu bar and print layout (verified locally).

## Demo accounts

Sign-in is simulated by design: pick an account on the sign-in page. No password is required.

| User | Email |
| --- | --- |
| Alice Chen | `alice@ajaia.test` |
| Bob Rivera | `bob@ajaia.test` |
| Carol Okafor | `carol@ajaia.test` |

To try sharing, sign in as Alice and share a document with `bob@ajaia.test`. Open a private window or another browser, sign in as Bob, and find it under **Shared with me**. For local testing, `localhost` and `127.0.0.1` can also hold separate sessions. Demo sign-in is intended for evaluation, not as production authentication.

## Run locally

Use Node.js 22.12 or newer and npm. Node.js 24 LTS is recommended.

```bash
git clone https://github.com/Shenhan01-sys/ajaia-collab-docs.git
cd ajaia-collab-docs
npm install
npm run dev
```

Open http://localhost:3000. No `.env` file or external database is needed for local use. The app creates `local.db` in the project root and seeds the demo users on first access.

Run the checks or start a production build locally:

```bash
npm test
npm run lint
npm run typecheck
npm run build
npm start
```

## Production configuration

The live app runs on Vercel with Neon Postgres on a free tier. Set `DATABASE_URL` to a Postgres connection string and `SESSION_SECRET` to a strong secret for signing session cookies. `POSTGRES_URL` is also accepted as a database URL. Without a Postgres URL, the app uses local SQLite.

## Project structure

- `src/app/`: pages and API routes.
- `src/components/`: editor, document list, sharing and collaboration UI.
- `src/lib/`: persistence, permissions, import, export and validation.
- `tests/`: automated tests and fixtures.
- `samples/`: sample files for import.
- `scripts/`: API smoke tests.

The app uses Next.js, React, TypeScript, Tailwind CSS and TipTap. It uses libSQL for local SQLite and `pg` for Postgres.

See [Architecture](ARCHITECTURE.md), [AI workflow](AI_WORKFLOW.md), [Submission](SUBMISSION.md) and [third-party notices](THIRD_PARTY_NOTICES.md).
