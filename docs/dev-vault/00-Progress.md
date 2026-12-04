---
tags: [progress, ajaia]
updated: 2026-12-05 03:00
---

# 00-Progress

**Batas portal: ~04:26 WIB (cek ulang di portal). Target paket Hans: 03:45 WIB.**
**URL live:** https://ajaia-collab-docs-six.vercel.app (deploy aktif: `81a789b` 02:48 WIB [`ojt29fb9o`], `npm test` **172/172** [24 file], `smoke-api` live **68/68**, `smoke-collab` live **39/39**; QA E2E live `B-21`, `B-22`, `T-48` lolos 02:51–02:56 WIB; HEAD `main` lokal `093f78f`, `npm test` **172/172** [24 file], menunggu redeploy `T-53` & `T-custom-select`; preview `NEXT_PUBLIC_REALTIME=1` pada `0fad292` [`dbofjzexl`] lolos E2E Worker-hydrogen-4 02:51 WIB, flag prod masih OFF)
**Status baku (`CLAUDE.md`):** `TODO` -> `DOING` -> `DEPLOY` (sudah live/lokal, belum E2E live) -> `TERVERIFIKASI` (E2E klik langsung di URL live lolos dengan bukti: siapa, jam, langkah). `DONE` lama diperlakukan sebagai `DEPLOY` sampai ada bukti E2E live.

## Ringkasan Buku Bug & File BEKU

- **Buku Bug:** [[02-Log/Buku-Bug]] (`B-01..B-27`):
  - `TERVERIFIKASI`: `B-05..B-09`, `B-11` (E2E live QA `1893332` 01:58–02:07 WIB), `B-12` (E2E live QA `1893332` 02:14 WIB), `B-13`, `B-14`, `B-15` (E2E live 01:29 S1), `B-16` (E2E live `c60a5ee` 01:49 H), `B-19` (E2E live `cdd13bd` 01:41 H), `B-20` (E2E live `cdd13bd` 01:45 H), `B-21` (E2E live QA `81a789b` 02:51–02:55 WIB), `B-22` (E2E live QA `81a789b` 02:52–02:55 WIB), `B-23` (`c60a5ee` archive + live 57/57 H), `B-25` (E2E live QA `df68141`/`1893332`), `B-26` (`93a9031`, `smoke-collab` 39/39 live + Trash Alice kosong 02:28 H), `B-27` (`f881e1b`, clean-archive `typecheck` `93a9031`/`2183536` lolos + deploy live `849wg5yxg`/`f8d2t8h1p` + E2E `T-52` QA 02:41).
  - `DEPLOY`: `B-01..B-04`, `B-17` (`8706bc5`, dicek Opus di 127.0.0.1), `B-24` (`0fad292` + `7d4d60b`, real-time restore re-seed, lolos lokal flag ON/OFF `168/168` & preview live `dbofjzexl` `NEXT_PUBLIC_REALTIME=1` 02:51 WIB; flag prod tetap OFF menunggu QA 3-tab & keputusan Opus `<= 03:08` WIB).
  - `DOING`: `B-18` (README draf `5ff057e`, `engines >= 22.12`, ESLint butuh `22.13` -> finalisasi 03:30).
  - `DITERIMA`: `B-10` (tabrakan cookie browser bersama di host yang sama; lingkungan uji, bukan bug produk).
- **Daftar File BEKU (aktif setelah freeze 02:40 WIB, `K-021`/`K-024`):**
  - Seluruh file fitur yang sudah `TERVERIFIKASI` tidak diubah lagi kecuali untuk perbaikan bug tercatat di `Buku-Bug.md` atas izin Orchestrator-Opus:
    - Kontrak & lib inti: `app/src/lib/{types,db,session,permissions,documents,http,import,export,export-docx,comments,versions,presence,sanitize}.ts`
    - Route API terverifikasi: `app/src/app/api/{users,session,me,stars,trash,import}/**`, `app/src/app/api/documents/**` (`[id]`, `access`, `comments`, `copy`, `export`, `presence`, `restore-from-trash`, `shares`, `star`, `versions`)
    - UI & ekstensi terverifikasi: `app/src/components/{DocumentList,TrashView,ShareDialog,GeneralAccess,CommentsPanel,HistoryPanel,PresenceAvatars,MenuBar,LastEdit,Logo,Notice}.tsx`, `app/src/components/editor/{extensions,EditorToolbar,EditorMenus,TableTools,SpecialCharactersModal,PageSetupModal,pageSetup,wordCount,formatPainter,textTools,indent}.ts*`, `app/src/components/editor-addons/{find-replace,outline}/**`, `app/src/components/tiptap-ui/insert-image-button/**`, `app/src/components/ruler/**`, `app/src/app/{page,not-found,icon.svg}` & `app/src/app/documents/**`
  - **Pengecualian sementara pasca-freeze (`K-026`, batas commit 03:05 WIB):** (1) verifikasi QA 3-jendela & keputusan flag prod untuk `B-24` (`0fad292`: `src/lib/collab/{http-provider,useCollab}.ts`); (2) `T-47` (`suggestions.ts`, `SuggestionList.tsx`, flag OFF); (3) deploy & E2E live `T-53` (`ConfirmDialog.tsx`, gaya kontrol `3ec4355`/`0751966`) + `T-custom-select` (`tiptap-ui-primitive/select/`, `093f78f`); (4) `B-18` `app/README.md` + `package.json` `engines` (finalisasi 03:30).

## Jadwal berlaku (K-021, K-023, K-024, K-026: freeze 02:40 WIB, jendela handover s.d. 03:05 WIB)

| Fase | Jam WIB | Isi |
|---|---|---|
| Gelombang 3–4 (fitur besar paralel & perbaiki keterbatasan) | s.d. 02:40 | selesaikan `B-21`/`B-22` & fitur besar paralel di balik flag (`T-39..T-44`, `T-46..T-49`) tanpa merusak alur TERVERIFIKASI |
| **Feature freeze (BEKU)** | **02:40** | development umum berhenti; item handover `K-026` (`B-21`, `B-22`, `T-48`, `B-24`, serta polish `T-53`/`T-custom-select`) boleh commit s.d. **03:05 WIB** bila lolos typecheck + vitest + klik lokal; keputusan `NEXT_PUBLIC_REALTIME` `<= 03:08 WIB` |
| E2E penuh & stabilisasi | 02:40–03:10 (dokumen s.d. 03:15) | E2E live penuh bersama (`T-28` gelombang 3–4), perbaikan bug tercatat, screenshot ulang (`03:10`), dan pembaruan dokumen |
| Deliverable final di `app/` | 03:30 | salin README, ARCHITECTURE, AI_WORKFLOW, SUBMISSION, VIDEO_URL ke `app/` (tutup B-18) + cek akhir T-19 |
| Paket untuk Hans | 03:45 | paket siap (Drive checklist, link live, teks portal) menunggu Hans |
| Batas portal | ~04:26 | cek ulang timer portal; kirim sebelum waktu habis |

## Status per tugas (T-01..T-53 + B-09, B-11, B-15, B-20..B-27, snapshot 03:00 WIB)

| ID | Tugas | Pemilik | Status | Commit terakhir | Jam WIB |
|---|---|---|---|---|---|
| T-01 | Stack, skema DB, kontrak API | Opus | TERVERIFIKASI | `1a16bec` | 00:46 |
| T-02 | Skeleton Next.js + deps + push GitHub | Opus | TERVERIFIKASI | `1a16bec` | 00:46 |
| T-03 | Seed 3 user + sesi cookie (lib) | Opus | TERVERIFIKASI | `1a16bec` | 00:46 |
| T-04 | API dokumen + sesi: CRUD, rename, simpan | S1 | TERVERIFIKASI | `32e278d` | 01:05 |
| T-05 | Editor TipTap + toolbar + autosave + indikator | S2 | TERVERIFIKASI | `e51ceca` | 01:05 |
| T-06 | Halaman pilih user + daftar Owned vs Shared | S2 | TERVERIFIKASI | `1cd59d6` | 01:05 |
| T-07a | API sharing (upsert, cabut, enforcement) | S1 | TERVERIFIKASI | `32e278d` | 01:05 |
| T-07b | UI dialog Share + banner read-only viewer | S2 | TERVERIFIKASI | `1cd59d6` | 01:05 |
| T-08a | Impor txt/md/docx -> HTML + `POST /api/import` | GT | TERVERIFIKASI | `b9949cb` | 01:05 |
| T-08b | Tombol Upload + info tipe didukung | S2 | TERVERIFIKASI | `1cd59d6` | 01:05 |
| T-09 | Validasi & error handling (API + UI) | S1, S2 | REVIEW | `32e278d` / `1cd59d6` | 00:55 |
| T-10 | Tes Vitest: izin, impor, validasi, kolaborasi, sanitasi, ekspor, trash, stars, suggesting, search/replies, copy/tools, indent/footnote, page-settings/image, page-setup | GT | Parsial (**172/172** Vitest 24 file di live `81a789b` & HEAD `093f78f` + **68/68** `smoke-api` + **39/39** `smoke-collab`) | `81a789b` / `093f78f` | 02:56 |
| T-11 | Vercel + Neon Postgres + env + deploy & smoke live | H, Opus | DEPLOY (`81a789b` live 02:48 [`ojt29fb9o`], `172/172` Vitest, `smoke-api` 68/68, `smoke-collab` 39/39, E2E QA `B-21`/`B-22`/`T-48` TERVERIFIKASI 02:56; `3ec4355`/`0751966`/`093f78f` menunggu redeploy) | `81a789b` | 02:48 |
| T-12 | `README.md` | NV draf, Opus final | REVIEW | `03-Deliverables` + `5ff057e` | 01:44 |
| T-13 | Catatan arsitektur (`ARCHITECTURE.md`) | NV draf, Opus final | REVIEW | `03-Deliverables` | 01:44 |
| T-14 | Catatan AI workflow (`AI_WORKFLOW.md`) | NV draf, Opus final | REVIEW | `03-Deliverables` | 01:44 |
| T-15 | `SUBMISSION.md` + `VIDEO_URL.txt` + screenshot | NV draf, H screen | REVIEW | `bc9110e` / `03-Deliverables` | 01:44 |
| T-16 | Script video 3–5 menit + urutan klik | NV | DEPLOY | `03-Deliverables` | 00:52 |
| T-17 | Folder Drive + unggah + teks form portal | Hans+Opus | TODO | `Portal-Submission.md` draf | |
| T-18 | (Stretch) ekspor Markdown | S1 | TERVERIFIKASI | `a7e7a57` | 01:22 |
| T-19 | Cek akhir deliverable vs Submission-Checklist | Opus | TODO | | |
| T-20 | QA E2E lokal dan live alur inti | S1 | TERVERIFIKASI | `03-Deliverables/screens/01..03-*.png` | 01:07 |
| T-21 | Deteksi bentrok simpan (API 409 + banner UI) | Opus, S2 | TERVERIFIKASI | `ec37243` | 01:22 |
| T-22 | Editor kelas Docs (Tiptap Simple Editor MIT) | S2 | TERVERIFIKASI | `a09aa54` | 01:22 |
| T-23 | Komentar dokumen: API, izin, panel & polling | GT | TERVERIFIKASI | `d3c0297` | 01:22 |
| T-24 | Riwayat versi: backend, API, `HistoryPanel`, tes | H | TERVERIFIKASI | `b00157b` | 01:22 |
| T-25 | Kehadiran (avatar) + live update (heartbeat) | S1 | TERVERIFIKASI | `45636da` | 01:22 |
| T-26 | Smoke test kolaborasi & regresi Postgres 16 | GT | TERVERIFIKASI | `7a44c38` | 01:22 |
| T-27 | Beranda ala Docs (template, pencarian, filter, urutan, Owned/Shared) | GT | TERVERIFIKASI | `9c6902f` | 01:18 |
| T-28 | E2E live gelombang 2, gelombang 3 & penuh gelombang 4 | H | TERVERIFIKASI (gel. 2 `9c6902f` & gel. 3 `c60a5ee`); TODO 02:40 (penuh gel. 4) | `c60a5ee` | 01:50 |
| T-29 | Bilah menu ala Docs (File, Edit, Insert, Format, Help, print CSS) | S2 | TERVERIFIKASI (E2E live `c60a5ee` 01:49 H) | `71f6b1b` | 01:50 |
| T-30 | E2E live beranda + impor | GT | TERVERIFIKASI | `9c6902f` | 01:18 |
| T-31 | Tabel + Copy link (`f1dfb23`); pasang T-33..T-36 + `spellcheck` | S2 | TERVERIFIKASI (E2E live `cdd13bd`/`c60a5ee` H) | `381d8ec` | 01:50 |
| T-31b | Ekspor Markdown konversi tabel editor ke tabel GFM | S1 | TERVERIFIKASI (E2E live `c60a5ee` H) | `0e0c148` | 01:50 |
| T-32 | Audit & uji clone bersih `next dev` (`B-17`) + `README.md` (`B-18`) | GT | REVIEW (`B-17` DEPLOY `8706bc5`, `B-18` DOING `5ff057e`, `B-23` TERVERIFIKASI `c60a5ee`) | `c60a5ee` | 01:50 |
| T-33 | Find & replace (`src/components/editor-addons/find-replace/`) | S1, S2 | TERVERIFIKASI (E2E live `c60a5ee` H) | `9fbfdde` | 01:50 |
| T-34 | Komentar berjangkar (decoration `quote` + klik fokus/gulir) | GT, S2 | TERVERIFIKASI (E2E live `c60a5ee` H) | `002335a` | 01:50 |
| T-35 | Outline (`src/components/outline/OutlinePanel.tsx` H1–H3) | GT, S2 | TERVERIFIKASI (E2E live `cdd13bd`/`c60a5ee` H) | `25ede60` | 01:50 |
| T-36 | Penggaris, jarak baris, gambar URL + `THIRD_PARTY_NOTICES.md` (`K-022`) | GT, S2 | TERVERIFIKASI (E2E live `c60a5ee` H) | `381d8ec` | 01:50 |
| T-37 | General access ("Anyone in Ajaia with the link") + `link_visits` | S1 (BE), S2 (UI) | TERVERIFIKASI (E2E API & UI live `c60a5ee` H) | `cf9b6ed` | 01:50 |
| T-38 | Polesan (judul tab, logo/favicon, skeleton, kartu 404/no access, fokus, HP) | S2 | TERVERIFIKASI (E2E live `c60a5ee` H) | `873041b` | 01:50 |
| T-39 | Ekspor `.docx` (`K-024`) | H (+ S2 menu) | TERVERIFIKASI (E2E live QA `1893332` 02:06 WIB) | `ce3429e`, `1ff008e` | 02:06 |
| T-40 | Trash: hapus lunak + pulihkan/hapus permanen (`K-024`) | H | TERVERIFIKASI (E2E live H 02:03 & QA 02:12 pada `1893332`) | `3a9f125`, `1893332` | 02:12 |
| T-41 | Superscript/subscript, page break, daftar isi (TOC), zoom (`K-024`) | S2 (+ H-3 `.md`) | TERVERIFIKASI (E2E live QA `40f506f` 02:26: `2baaacc` TOC focus outline & `40f506f` `.md` `<sup>`/`<sub>`; plus `1893332`) | `40f506f` | 02:26 |
| T-42 | Indikator "Last edit by" (`K-024`) | S2 | TERVERIFIKASI (E2E live QA `1893332` 02:08 WIB) | `df68141` | 02:08 |
| T-43 | Balasan komentar (`K-024`) | Worker-hydrogen-3 (dari GT) | TERVERIFIKASI (E2E live QA `40f506f` 02:26 WIB) | `8f586e6` | 02:26 |
| T-44 | Cari isi dokumen / full-text search (`K-024`) | Worker-hydrogen-3 (dari GT) | TERVERIFIKASI (E2E live QA `40f506f` 02:26 WIB) | `8f586e6` | 02:26 |
| T-45 | *(Dicoret / dibatalkan)* | — | DIBATALKAN | | |
| T-46 | Real-time co-editing Yjs via HTTP polling + caret (`NEXT_PUBLIC_REALTIME`, `K-024`) | Worker-hydrogen-4 (dari S1) | DEPLOY (flag OFF di prod; `B-24` diperbaiki di `7d4d60b` + `0fad292`, lolos lokal ON/OFF & preview live `dbofjzexl` `NEXT_PUBLIC_REALTIME=1` 02:51 WIB, menunggu QA 3-tab & keputusan Opus `<= 03:08`) | `0fad292` | 02:51 |
| T-47 | Suggesting mode: mark insert/delete + Accept/Reject (`NEXT_PUBLIC_SUGGESTING`, `K-024`) | S2 | DOING (parsial, flag OFF di `81a789b`) | `7886de0` | 02:01 |
| T-48 | Page setup: Letter/A4/Legal, portrait/landscape, margin per dokumen & `@page` print CSS (`K-024`, `K-026`) | H (handover dari GT) | TERVERIFIKASI (lingkup inti; header/footer & nomor halaman dipotong; live `81a789b` 02:46 H & QA 02:51–02:56 WIB) | `81a789b` | 02:56 |
| T-49 | Starred documents (`K-024`) | H | TERVERIFIKASI (E2E live H 02:03 & QA 02:12 pada `1893332`) | `1893332` | 02:12 |
| T-50 | Make a copy (`POST /api/documents/:id/copy`), Download as PDF (`@media print`), Word count (`Ctrl/⌘+Shift+C`) | Worker-hydrogen-4 | TERVERIFIKASI (E2E live QA 02:36–02:39 WIB pada `93a9031`/`2183536`) | `3d809bf` | 02:41 |
| T-51 | Keyboard shortcuts audit, Clear formatting (`Ctrl/⌘+\`), Paint format, Special characters | Worker-hydrogen-3 | TERVERIFIKASI (E2E live QA 02:33–02:38 WIB pada `93a9031`/`2183536`) | `db70eb1` | 02:41 |
| T-52 | Capitalization, Insert Date, paragraph indent (`Tab`/`Shift+Tab` + DOCX), Insert Footnote | Worker-hydrogen-3 | TERVERIFIKASI (E2E live QA 02:35–02:41 WIB pada `93a9031` & `2183536`) | `2183536` | 02:41 |
| T-53 | Kontrol tidak polos (`ConfirmDialog`, checkbox/radio/angka, tombol pemilih gambar) + `T-custom-select` (13 `<select>` diganti Popover `Select`) | S2, Worker-hydrogen-3 | DOING (lolos lokal `172/172` Vitest; `3ec4355` + `0751966` S2 & `093f78f` H-3 di `main`; menunggu redeploy & E2E live) | `0751966`, `093f78f` | 02:55 |
| B-09 | Fix ekspor `.md` checklist (`[x]`/`[ ]`) + `<mark>` | S1 | TERVERIFIKASI (E2E live S1 01:29 WIB) | `a7e7a57` | 01:29 |
| B-11 | Peringatan keluar/Back saat bentrok/gagal + Keep my version judul & pengubah | S2 | TERVERIFIKASI (E2E live QA `1893332` 02:07 WIB) | `df68141` | 02:07 |
| B-15 | Fix stored XSS pratinjau History (`HistoryPanel.tsx:186` + `sanitize.ts`) | S1 | TERVERIFIKASI (E2E live S1 01:29 WIB pada `8706bc5`) | `d99765c` | 01:29 |
| B-20 | Outline mendengar pembaruan dokumen jarak jauh (`docChanged`) | GT | TERVERIFIKASI (E2E live `cdd13bd` H 01:45 WIB) | `25ede60` | 01:45 |
| B-21 | Margin penggaris tersimpan per dokumen + ikut cetak (K-023) | Worker-hydrogen-3 (dari GT) | TERVERIFIKASI (E2E live QA `81a789b`, 02:51–02:55 WIB) | `7d4d60b` | 02:55 |
| B-22 | Upload gambar raster `data:image` <= 1 MB dengan sanitasi & `.md`/`.docx` (K-023) | Worker-hydrogen-3 (dari GT) | TERVERIFIKASI (E2E live QA `81a789b`, 02:52–02:55 WIB) | `7d4d60b` | 02:55 |
| B-23 | `npm run typecheck` jalankan `next typegen && tsc --noEmit` untuk clone bersih | H | TERVERIFIKASI (`c60a5ee` clean archive + live 57/57 H 01:49) | `c60a5ee` | 01:49 |
| B-24 | Real-time (`NEXT_PUBLIC_REALTIME=1`) kosong setelah Restore History | Worker-hydrogen-4 (dari S1) | DEPLOY (`0fad292` + `7d4d60b`, `168/168` Vitest, lolos lokal ON/OFF & preview live `dbofjzexl` 02:51 WIB; flag prod OFF menunggu QA 3-tab & keputusan Opus `<= 03:08`) | `0fad292` | 02:51 |
| B-25 | Fokus tertinggal di menu setelah perintah sisip (mis. `Insert -> Page break`) | S2 | TERVERIFIKASI (E2E live QA `df68141`/`1893332`) | `df68141` | 02:12 |
| B-26 | `smoke-collab.sh` hapus tanpa `?permanent=1` (tinggalkan 2 doc di Trash Alice) | H | TERVERIFIKASI (`93a9031` 02:28 WIB: `smoke-collab` 39/39 + `/api/trash` kosong) | `93a9031` | 02:28 |
| B-27 | Duplikasi import & item menu `Date` di `EditorMenus.tsx` (`82f4a58`) | T-52 / H-3 & H-4 | TERVERIFIKASI (`f881e1b` tutup duplikasi, deploy live `93a9031`/`2183536` lolos typecheck & E2E `T-52` QA 02:41) | `f881e1b` | 02:41 |

## Sedang dikerjakan (03:00 WIB — fase BEKU pasca-freeze 02:40 WIB; jendela handover K-026 s.d. 03:05 WIB)

- **Worker-Hydrogen (`agent-1478ef34`):** menyelesaikan handover `T-48` Page setup (`81a789b`) & mendeploy `81a789b` (`ojt29fb9o`, **172/172** Vitest, **68/68** `smoke-api`, ready 39s) + memantau redeploy berikutnya (`093f78f`) s.d. 03:15 WIB.
- **Worker-Hydrogen-QA (`agent-13f0a7a4`):** memverifikasi `B-21`, `B-22`, `T-48`, dan regresi `68/68` + `39/39` pada live `81a789b` (02:51–02:56 WIB); menunggu redeploy `093f78f` (`T-53` + `T-custom-select`) serta uji silang 3 jendela preview `NEXT_PUBLIC_REALTIME=1` (`dbofjzexl`) sebelum laporan akhir 03:20 WIB.
- **Worker-Sonnet2 (`agent-c87ddd93`):** menyelesaikan `T-53` bagian UI kontrol (`3ec4355`, `0751966`: `ConfirmDialog`, checkbox/radio/angka bergaya, tombol pemilih gambar; lolos lokal `172/172` Vitest), menunggu redeploy & E2E live.
- **Worker-hydrogen-3 (`agent-52211b03`):** menyelesaikan `T-custom-select` (`093f78f`: mengganti seluruh 13 `<select>` native dengan Popover `Select` di `DocumentList`, `ShareDialog`, `GeneralAccess`, `LineHeightButton`, `EditorToolbar`, `PageSetupModal`, `172/172` Vitest), menunggu redeploy & E2E live.
- **Worker-hydrogen-4 (`agent-c1b4209e`):** menyelesaikan deploy preview `https://ajaia-collab-docs-dbofjzexl-shenhan01-sys-projects.vercel.app` (`NEXT_PUBLIC_REALTIME=1`, `0fad292`) dan verifikasi E2E preview 02:51 WIB (`0` 5xx/`429` dalam 100 event log); menunggu keputusan Opus untuk flag production (`<= 03:08 WIB`) dan jadwal 8 screenshot `1440x900` live pukul **03:10 WIB**.
- **NotulenVault-Hydrogen:** menyelaraskan vault (`00-Progress`, `02-Backlog`, `Buku-Bug`, `Log-Proyek`, `04-Koordinasi`) dengan status live `81a789b` & `main` `093f78f` (`K-026`) serta memutakhirkan deliverable Inggris.

## Berikutnya (urut)

1. Kerjakan fitur paralel gelombang 3–4 (`B-21`, `B-22`, `T-39..T-44`, `T-46..T-49`) di balik feature flag sampai **02:40 WIB** (`K-024`) tanpa merusak alur yang sudah `TERVERIFIKASI`.
2. **02:40 WIB Feature Freeze (BEKU):** matikan flag fitur besar yang belum stabil (jangan dihapus, catat jujur sebagai parsial di `Buku-Bug.md` & deliverable).
3. **02:40–03:10 WIB E2E Penuh Bersama:** redeploy final ke Vercel + E2E live penuh seluruh gelombang (`T-28`), perbaikan bug tercatat, dan screenshot ulang; `03:30` salin deliverable ke `app/` (tutup `B-18`); `03:45` paket siap untuk Hans.

## Menunggu Hans

- [ ] Link video bagus yang dimiliki Hans (atau jadwal rekam walkthrough 3–5 menit setelah app jalan).
- [ ] Izin publikasikan repo GitHub (jika diperlukan untuk reviewer) atau akses folder submission.
- [ ] Buat folder Google Drive dan unggah deliverable (butuh akun Hans).
- [ ] Izin klik Submit di portal (batas ~04:26 WIB).

## Selesai / Terverifikasi

- 00:40 Workspace, `CLAUDE.md`, vault Obsidian, salinan soal.
- 00:46 T-01..T-03 kontrak FINAL (K-001..K-015), repo GitHub private `Shenhan01-sys/ajaia-collab-docs`, skeleton Next.js 16 + deps di-push (`1a16bec`, `16bff74`), build lolos.
- 00:47–00:50 T-04, T-07a, T-08a, T-09 (API) selesai (`2b99245`, `32e278d`, `cab6426`, `b9949cb`): `smoke-api.sh` 34/34; impor `.txt`/`.md`/`.docx` 201, `.pdf` 415; `samples/` + `styleMap: ["u => u"]`; `npm test` 13/13.
- 00:52–00:55 K-017 FINAL (`f8cd7fa`): DB produksi pindah ke Neon Postgres (`src/lib/db.ts` adaptor SQLite/Postgres); `smoke-api.sh` 38/38 di Postgres 16 Docker; ekspor Markdown (`233019d`, `npm test` 31/31); UI inti (`1cd59d6`, `e51ceca`) selesai & lolos uji browser lokal.
- 00:54–00:58 T-11 produksi live di https://ajaia-collab-docs-six.vercel.app (`ajaia-collab-docs-db` Free `sin1`), `smoke-api.sh` live 38/38; 4 screenshot live (`bc9110e`, `1280x800`).
- 01:00–01:10 T-21 (`7f9f7a0`, `ec37243`), K-019 (`5087a05`, `83cd2d8`), T-23 (`d3c0297`), T-24 (`b00157b`), T-20 QA E2E live alur inti (`01..03-*.png`), T-26 (`7a44c38`), T-25 (`45636da`, `npm test` 46/46), T-22 (`25556a5`, `a09aa54`).
- 01:12–01:25 `B-09` (`a7e7a57`), `T-27` (`ee2f684`, `9c6902f`), **T-28 / T-30 TERVERIFIKASI** di live `9c6902f`; `B-15` (`d99765c`, `npm test` 62/62), `T-29` (`71f6b1b`), `B-17` (`8706bc5`) ter-deploy live (`smoke-api` 38/38).
- 01:45–01:50 **B-23 (`c60a5ee`) & Gelombang 3 TERVERIFIKASI live** (`T-29`/`B-16`, `T-31`/`B-19`, `T-31b`, `T-33`, `T-34`, `T-35`/`B-20`, `T-36`, `T-37`, `T-38` di live `c60a5ee` oleh Worker-Hydrogen; `B-11` parsial); Opus menetapkan **K-024** (kejar fitur besar paralel `T-39..T-44`, `T-46..T-49` di balik flag s.d. 02:40 WIB; E2E penuh 02:40–03:10).
- 01:53–02:15 Gelombang 4 tahap awal **TERVERIFIKASI live** + lanjutan mendarat di `main`: `T-39` ekspor `.docx` (`ce3429e`, `1ff008e`), `T-40` Trash (`3a9f125`, `1893332`), `T-49` Starred (`1893332`), `T-41` sup/sub/page break/TOC/zoom (`df68141`), `T-42` Last edit by (`df68141`), `B-11` nama pengubah & konfirmasi keluar (`df68141`), dan `B-25` fokus sesudah menu (`df68141`) lolos E2E live pada `1893332` (`68/68` `smoke-api`, `39/39` `smoke-collab`); `2baaacc` (`T-47` flag OFF `7886de0` + `T-41` focus outline, `148/148` Vitest, `68/68` `smoke-api`) live 02:07 WIB; `T-43` balasan komentar + `T-44` full-text search (`8f586e6`, `151/151` Vitest, Worker-hydrogen-3) & `T-41` `.md` `<sup>`/`<sub>` (`40f506f`, gerbang Opus **152/152** Vitest) mendarat di `main`.
- 02:18–02:30 Deploy `40f506f` live (`286ir5vvn`) & **T-43**, **T-44**, **T-41** (TOC focus & `.md` `<sup>`/`<sub>`) **TERVERIFIKASI live** (QA 02:26 WIB: `68/68` `smoke-api`, `39/39` `smoke-collab`); `T-51` (`db70eb1`, `155/155` Vitest, Worker-hydrogen-3), `T-50` (`3d809bf`, `159/159` Vitest, Worker-hydrogen-4), `T-52` (`82f4a58`..`2183536`, `163/163` Vitest + clean-archive `typecheck` lolos, Worker-hydrogen-3), dan `B-26` (`93a9031`) mendarat di `main` (`B-27` pada `82f4a58` sempat gagal gerbang typecheck, ditutup di `f881e1b`); riset referensi fitur `K-025` (`03-Deliverables/Referensi-Fitur.md`, 18 fitur tanpa menyalin kode) selesai.
- 02:32–02:42 Deploy `93a9031` & `2183536` (`f8d2t8h1p`, `163/163` Vitest, `68/68` `smoke-api`, `39/39` `smoke-collab`) + **T-50**, **T-51**, **T-52**, dan **B-27** **TERVERIFIKASI live** oleh QA (02:41 WIB); `B-21`/`B-22` (`7d4d60b`, Worker-hydrogen-3) & `B-24` (`0fad292`, Worker-hydrogen-4) mendarat di `main` (**168/168** Vitest, 23 file) menunggu redeploy; freeze **02:40 WIB** berlaku dan daftar file `BEKU` ditetapkan.
- 02:44–02:56 **K-026** handover (`03:05` window): `T-48` (`81a789b`, Worker-Hydrogen) commit & deploy ke live (`ojt29fb9o`, **172/172** Vitest [24 file], `68/68` `smoke-api`, `39/39` `smoke-collab`); **B-21**, **B-22**, dan **T-48** (lingkup inti) **TERVERIFIKASI live** oleh QA (`81a789b`, 02:51–02:56 WIB); preview `NEXT_PUBLIC_REALTIME=1` (`dbofjzexl` pada `0fad292`) lolos E2E Worker-hydrogen-4 (02:51 WIB, `0` 5xx/`429`); `T-53` (`3ec4355`, `0751966` S2) + `T-custom-select` (`093f78f` H-3) mendarat di `main` (**172/172** Vitest lokal) menunggu redeploy.
