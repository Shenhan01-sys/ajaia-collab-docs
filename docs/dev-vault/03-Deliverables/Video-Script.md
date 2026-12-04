# Video Walkthrough Script (3 to 5 Minutes)

Target duration: ~4 minutes. Record on the live deployed URL (`https://ajaia-collab-docs-six.vercel.app`) using two browser windows (normal + private/incognito).

## 0:00 - 0:25 | Intro & Sign-In as Alice
- **Action:** Open `https://ajaia-collab-docs-six.vercel.app` in Window 1.
- **Click:** Select **Alice Chen (`alice@ajaia.test`)** on the user picker.
- **Say:** "This is a lightweight collaborative document editor built with Next.js, TipTap, SQLite locally, and Neon Postgres in production. It uses simulated sign-in with an HMAC-signed cookie so anyone can test multi-user sharing right away without setting up passwords."

## 0:25 - 1:15 | Create, Format, Autosave, and Refresh
- **Action:** On `/documents`, click **New document**.
- **Click:** Rename the title to `Q1 Launch Plan`.
- **Click:** In the TipTap editor, type a heading (use **H1** or **H2**), a paragraph with **Bold**, **Italic**, and **Underline** text, and a **Bullet list** or **Ordered list**.
- **Point out:** The status indicator changing from `Saving` to `Saved`.
- **Action:** Hard-refresh the browser (`Cmd+R`).
- **Say:** "Edits debounce and autosave to the database as TipTap HTML. After a full page refresh, both the title and rich formatting stay intact."

## 1:15 - 1:50 | File Upload (.docx)
- **Action:** Go back to `/documents`. Point out the supported file types note (`.txt`, `.md`, `.docx`, max 2 MB).
- **Click:** Click **Upload** and choose `samples/project-brief.docx` from the repository's `samples/` folder (which includes real Word headings, lists, bold, italic, and underline; `samples/meeting-notes.md` and `samples/plain-note.txt` are also available).
- **Action:** Show the newly created editable document opening with converted headings and text.
- **Say:** "Uploading a `.docx`, `.md`, or `.txt` file converts it on the server via Mammoth or Marked and creates a new editable document owned by the uploader."

## 1:50 - 2:45 | Sharing: Viewer vs Editor Enforcement
- **Action:** On `Q1 Launch Plan`, click **Share**.
- **Click:** Enter `bob@ajaia.test`, select **Viewer**, and submit.
- **Action:** Switch to Window 2 (incognito) and sign in as **Bob Rivera (`bob@ajaia.test`)**.
- **Point out:** Bob's `/documents` view clearly separates **Owned by me** from **Shared with me**, showing the **Viewer** badge and owner **Alice Chen**.
- **Click:** Open `Q1 Launch Plan` as Bob.
- **Point out:** The read-only banner and disabled editing controls.
- **Say:** "Permissions are enforced server-side with pure role checks. Viewers cannot edit, and `PATCH` requests from a viewer are rejected with `403`."
- **Action:** Switch back to Alice in Window 1, open **Share**, and change Bob's role from **Viewer** to **Editor**.
- **Action:** Switch to Window 2, refresh as Bob, verify the **Editor** badge, make a quick edit, wait for `Saved`, and refresh again to confirm persistence.

## 2:45 - 3:30 | Collaboration, Tradeoffs, and Scope Cuts
- **Action:** Briefly open the **Comments** and **History** panels and point out the collaborator **Presence** avatars in the header.
- **Say:** "Key architectural choices:
  1. Direct SQL behind a tiny dual SQLite/Postgres adapter instead of an ORM, so reviewers get zero-setup SQLite locally while production runs on Neon Postgres.
  2. Optimistic concurrency (`409` conflict banner with Reload latest / Keep my version), coalesced version history with non-destructive restore, inline comments, and 5-second heartbeat presence instead of stateful WebSocket CRDTs on serverless Vercel.
  3. Selective adoption of MIT Tiptap Simple Editor controls rather than copying full-stack clones tied to paid third-party services, while intentionally cutting text headers/footers, print page numbering, and real auth."

## 3:30 - 4:00 | How AI Was Used
- **Say:** "I used an orchestrator and parallel worker agents to split the API, UI, file import, and deployment work after locking TypeScript contracts first. I actively overruled AI suggestions where they added unnecessary complexity or hit blockers, such as rejecting Drizzle ORM, pivoting from Turso to Neon Postgres with a dual adapter verified against Postgres 16 in Docker, trimming an official Tiptap installer from 163 files down to the 84 controls we needed, rejecting unlicensed or paid-backend clones and taking only MIT ruler and line-height utilities with third-party notices, replacing `dangerouslySetInnerHTML` in History preview with a read-only TipTap editor plus server-side sanitization, fixing toolbar focus-steal and `tidy()` line-break bugs caught by tests, keeping experimental real-time and suggesting modes behind disabled flags pending full verification, and disabling experimental Next.js cache flags. Correctness is verified via TypeScript, 172 Vitest unit tests across 24 files, 107 API and collaboration smoke checks across SQLite and live Neon Postgres, and end-to-end checks on the live deployment."
