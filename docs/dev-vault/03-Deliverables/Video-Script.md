# Video Walkthrough Script (target 4:30, max 5:00)

Record on the live URL `https://ajaia-collab-docs-six.vercel.app` with **two windows side by side**: Window 1 normal (Alice), Window 2 private/incognito (Bob). Have `samples/project-brief.docx` ready on disk. Speak in English. Times are guides.

## 0:00 – 0:20 | Intro and sign-in
- **Do:** Window 1 → open the URL → pick **Alice Chen**.
- **Say:** "This is Ajaia Docs, a collaborative document editor modeled on Google Docs. Next.js and TipTap on Vercel, Postgres on Neon. Sign-in is a demo account picker on purpose, so reviewers can test sharing with two users right away."

## 0:20 – 1:05 | Create, format, autosave, reload
- **Do:** **New document** (or Blank template) → rename to `Q1 Launch Plan`.
- **Do:** Type a heading (style dropdown → Heading 1), a paragraph with **bold / italic / underline**, a bullet list, change **Line spacing** with the dropdown, insert a small table (Insert → Table).
- **Point out:** status "Saving… → All changes saved", menu bar File / Edit / Insert / Format / Tools / Help.
- **Do:** Reload (Cmd+R).
- **Say:** "Everything autosaves, and after a full reload the title and formatting are intact."

## 1:05 – 1:35 | Import a .docx
- **Do:** Back to home → point at the supported types note (`.txt`, `.md`, `.docx`, 2 MB) → **Upload** `project-brief.docx`.
- **Say:** "Uploads become new editable documents. Headings, lists, bold, italic, and underline survive the conversion."

## 1:35 – 2:30 | Sharing and permissions
- **Do:** Open `Q1 Launch Plan` → **Share** → `bob@ajaia.test` as **Viewer** → Done.
- **Do:** Window 2 → sign in as **Bob Rivera** → home shows **Shared with me** with the Viewer badge and owner Alice → open it.
- **Point out:** read-only banner, editing controls disabled.
- **Say:** "Roles are checked on the server: a viewer's save request gets a 403, and a user with no access gets a 404."
- **Do:** Window 1 → Share → change Bob to **Editor**. (Optionally show **General access → Anyone with the link**.)

## 2:30 – 3:15 | Real-time co-editing (the highlight)
- **Do:** Window 2 → reload as Bob (now Editor). Put both windows side by side. Type in Bob's window, then in Alice's.
- **Point out:** text appearing live in the other window, **named colored cursor**, presence avatars in the header.
- **Do:** Alice selects a sentence → **Comment** → Bob replies in the comment thread. Open **History** and show a version preview.
- **Say:** "Real-time editing uses Yjs, a CRDT, synced over short HTTP polling (under a second) into Postgres, so there is no WebSocket server and no paid sync service. If the flag is off, the app falls back to conflict detection with a banner naming the other editor."

## 3:15 – 3:45 | Quick feature tour (pick 3–4, keep it fast)
- Tools → **Word count**; File → **Page setup** (A4, landscape); Insert → **Image → upload**; File → **Download → Word (.docx)**; home → **search by content**, **Starred**, **Trash**.

## 3:45 – 4:15 | Decisions and scope cuts
- **Say:** "Key decisions: a tiny SQLite/Postgres adapter instead of an ORM, so it runs locally with zero setup. Big features behind flags, turned on only after testing on a preview build. Only MIT-licensed code; LibreOffice and ONLYOFFICE were used for ideas only because of their GPL and AGPL licenses. Deliberately cut: real authentication, email notifications, headers/footers with page numbers, and Suggesting mode, which is built but off."

## 4:15 – 4:45 | How AI was used
- **Say:** "I ran this as a team of AI agents: one orchestrator and several parallel workers for backend, editor UI, deployment, QA, and documentation, coordinating through a shared decision log and bug book, which is in the repo under `docs/dev-vault`. I overruled the AI where it added risk: no ORM, switching from Turso to Neon when setup was blocked, rejecting clones tied to paid services, fixing a stored XSS in the history preview, reassigning stalled work, and refusing a late schema change. Every merge had to pass type checks and 172 automated tests, and a QA agent re-tested each production deploy in the browser."

## Recording tips
- Close other tabs; zoom the browser to 100–110 %; hide bookmarks bar.
- If real-time lags, wait a moment — it polls for changes about every 0.7 s.
- Upload as **unlisted** (YouTube) or Loom/Drive link viewable by anyone with the link; check it opens in a private window.
