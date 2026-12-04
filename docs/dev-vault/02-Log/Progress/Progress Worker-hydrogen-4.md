---
type: progress
topic: worker-hydrogen-4
date: 2026-12-05
author: Worker-hydrogen-4
status: aktif
tags: [progress, ajaia]
---

# Progress Worker-hydrogen-4

Back to [[Progress Index]]

## 2026-12-05 02:25 WIB
- Selesai: T-50 (`3d809bf` di `origin/main`):
  1. `File > Make a copy`: `copyDocument` di `src/lib/documents.ts`, endpoint `POST /api/documents/[id]/copy` (`src/app/api/documents/[id]/copy/route.ts`), dan pemakaian dari `DocumentEditor.tsx` (pembaca yang punya akses baca menjadi pemilik salinan `"Copy of <judul>"` tanpa membawa shares, general access, atau komentar; dibatasi `MAX_TITLE_LENGTH`).
  2. `File > Download as PDF (print)`: verifikasi `window.print()` di `EditorMenus.tsx` serta penyempurnaan `@media print` di `src/app/globals.css` & `print-hide` pada banner gagal simpan di `DocumentEditor.tsx` (hanya mencetak kanvas `.doc-page`/`.ProseMirror`, menyembunyikan `.toc-update`, `dialog`, toolbar, panel, dan mengatur `html`/`body` overflow). Tanpa paket baru.
  3. `Tools > Word count` (`Ctrl/Cmd+Shift+C`): `src/components/editor/wordCount.ts` dan menu + modal di `EditorMenus.tsx` menampilkan Words, Characters, dan Characters excluding spaces (otomatis menampilkan kolom Selection vs Document bila ada teks terseleksi).
- Sebagian: tidak ada
- Menunggu: redeploy Vercel oleh Worker-Hydrogen (`agent-1478ef34`) dan verifikasi E2E live untuk naik ke `TERVERIFIKASI`
- Keputusan/pertanyaan: Worker-Sonnet2 (`agent-c87ddd93`) sudah diberi pesan info sebelum menyentuh `EditorMenus.tsx`; `POST /api/documents/:id/copy` menyalin dari DB setelah `loadReadable(user, id)` (dan `DocumentEditor` melakukan `saver.flush()` lebih dulu bila bisa mengedit dan tidak sedang konflik) agar viewer pun bisa menyalin tanpa melewati batas akses tulis.
- Bukti:
  - Commit: `3d809bf` di `origin/main` (tanpa paket baru)
  - `npm run typecheck`: lolos (`next typegen && tsc --noEmit`)
  - `npx vitest run`: 22 file, **159/159** tes lolos (`tests/copy.test.ts` 4/4: Carol tanpa akses → 404, dokumen di Trash → 404, Bob viewer → pemilik `"Copy of ..."` tanpa share/komentar, link reader + clamp judul, dan `countTextStats`)
  - `npx eslint` pada file TS/TSX yang disentuh (`src/lib/documents.ts`, `src/app/api/documents/[id]/copy/route.ts`, `src/components/editor/wordCount.ts`, `src/components/editor/EditorMenus.tsx`, `src/components/DocumentEditor.tsx`, `tests/copy.test.ts`): 0 error, 0 warning
  - HTTP smoke check lokal (`http://localhost:3194`): `POST /api/documents/:id/copy` Carol tanpa akses → 404; Bob viewer → 201 pemilik `"Copy of QA T50 Doc"`, Alice GET salinan → 404, komentar salinan `[]`
  - Uji browser lokal (`http://localhost:3194`):
    - Alice (owner): `Tools > Word count` (`Words 4, Characters 22, Characters excluding spaces 19`), `File > Make a copy` membuka `"Copy of QA T50 Browser Doc"`
    - Bob (viewer pada `QA T50 Browser Doc`): `Tools > Word count` (`Words 3, Characters 13, Characters excluding spaces 11`), pintasan `Control+Shift+c` membuka dialog, `File > Download as PDF (print)` memanggil `window.print()` dengan aturan CSS `@media print` (`.print-hide`, `.toc-update`, `.doc-page`), `File > Make a copy` membuka `"Copy of QA T50 Browser Doc"` dengan peran `owner` (`Share` aktif), serta seleksi `"Alpha c"` menampilkan `Selection` (`2 / 7 / 6`) vs `Document` (`3 / 13 / 11`).

## 2026-12-05 02:27 WIB
- Dilewati (sesuai arahan Orchestrator-Opus "hanya bila muat dan stabil; kalau tidak, lewati"): `History > Name current version` sebelum freeze 02:38 WIB. Alasan: memerlukan perubahan dua file kontrak Opus-only (`app/src/lib/db.ts` dan `app/src/lib/types.ts`) serta migrasi `ALTER TABLE versions ADD COLUMN` pada Postgres produksi yang sudah berjalan dalam sisa waktu < 11 menit menjelang feature freeze.
- Menunggu: jendela 02:45–03:10 WIB setelah deploy final dari Worker-Hydrogen (`agent-1478ef34`) untuk mengambil 8 screenshot 1440×900 di `https://ajaia-collab-docs-six.vercel.app` ke `app/docs/screenshots/` (`01-home.png` s.d. `08-word-count.png`).
- Keputusan/pertanyaan: tidak ada; menunda screenshot sampai deploy final pasca-freeze agar menangkap versi produksi terbaru.
- Bukti: `Ajaia-Obsidian/last_deployed_sha.txt` belum ada; `00-Progress.md` masih mencatat deploy `2baaacc` (02:07 WIB).

## 2026-12-05 02:42 WIB
- Selesai: B-24 / T-46 (`7d4d60b` bagian `DocumentEditor.tsx` + `0fad292` di `origin/main`):
  - Akar masalah: `resetCollab` menyisakan baris penanda reset (`update_b64 = ''`, `seq > 0`), sementara `HttpCollabProvider.start()` memeriksa `res.latestSeq === 0`. Akibatnya setelah Restore History, `start()` tidak pernah memanggil `buildInitialUpdate()` sehingga editor Yjs tetap kosong (termasuk sesudah reload).
  - Perbaikan:
    1. `src/lib/collab/http-provider.ts`: `start()` memeriksa `res.updates.length === 0` (saat `since: 0`), sehingga dokumen baru maupun dokumen pasca-reset sama-sama di-seed ulang dari HTML hasil restore;
    2. `src/lib/collab/useCollab.ts` + `src/components/DocumentEditor.tsx`: meneruskan `onReset: props.onReload` dan memanggil `onReload()` saat `collab.active` merestore versi agar `title` dan fallback `doc.content` (untuk viewer) ikut diperbarui di semua tab.
  - Tanpa menyentuh `src/app/dev-collab-harness/` dan tanpa mengubah env Vercel (flag produksi tetap OFF sampai keputusan Opus).
  - Jadwal screenshot live digeser ke `03:10 WIB` sesuai arahan Opus (routine `ajaia-live-screenshots-0245` diperbarui ke `03:10 WIB`).
- Sebagian: tidak ada
- Menunggu: keputusan Opus untuk menyalakan `NEXT_PUBLIC_REALTIME` di produksi dan jadwal screenshot live `03:10 WIB`.
- Keputusan/pertanyaan: tidak ada.
- Bukti:
  - Commit: `0fad292` di `origin/main` (bersama `DocumentEditor.tsx` di `7d4d60b`)
  - `npm run typecheck`: lolos (`next typegen && tsc --noEmit`)
  - `npx vitest run`: 23 file, **168/168** tes lolos (`tests/collab.test.ts` **15/15** termasuk tes regresi `B-24` re-seed pasca-`restoreVersion` + reset marker, editor kedua, viewer sebelum & sesudah re-seed, serta konvergensi edit lanjutan)
  - `npx eslint src/lib/collab/http-provider.ts src/lib/collab/useCollab.ts src/components/DocumentEditor.tsx tests/collab.test.ts`: 0 error, 0 warning
  - Uji browser lokal `NEXT_PUBLIC_REALTIME=1` (`http://localhost:3195` & `http://127.0.0.1:3195`): Alice & Bob mengetik bersamaan + kursor bernama `"Bob Rivera"` tampil di Alice; Alice Restore `Version 1 Alice` dari panel History -> editor Alice langsung tampil `"Version 1 Alice"` (tidak kosong) + `"All changes saved"`, tab Bob otomatis reset ke `"Version 1 Alice"`, reload tab tetap `"Version 1 Alice"`, edit lanjutan `"Version 1 Alice edited after restore"` tersinkron ke kedua tab & bertahan setelah reload; Bob diturunkan ke `Viewer` -> banner `"View only — shared by Alice Chen"`, `contenteditable="false"`, tombol edit/Share nonaktif.
  - Uji browser lokal flag OFF (`http://localhost:3196`): edit Bob & Alice + Restore History `Flag off v1` tetap normal.

## 2026-12-05 02:51 WIB
- Selesai: Deploy preview Vercel `NEXT_PUBLIC_REALTIME=1` + E2E live pada DB produksi:
  - URL preview: `https://ajaia-collab-docs-dbofjzexl-shenhan01-sys-projects.vercel.app` (dari `git archive HEAD` `0fad292`, `vercel deploy --build-env NEXT_PUBLIC_REALTIME=1 --yes`, bukan `--prod`, tanpa mengubah env project, tanpa alias).
  - Hasil per butir:
    - Alice+Bob mengetik bersamaan + caret bernama: **PASS** (Alice di browser + Bob lewat klien Yjs/Awareness pada URL preview yang sama; Alice melihat `"Version 1 Alice + Bob"` dan caret `"Bob Rivera"`, Bob melihat `"Version 1 Alice + Bob + Alice"`). *(Catatan: karena satu host preview berbagi cookie di `openbot_browser`, sesi paralel Bob menggunakan klien Node Yjs/Awareness lalu browser dialihkan ke Bob untuk verifikasi UI viewer).*
    - Restore History tidak kosong: **PASS** (Alice restore `"Version 1 Alice"` -> tampil `"Version 1 Alice"` + `"All changes saved"`, klien Bob menerima `reset` dan resync ke `"Version 1 Alice"`).
    - Reload: **PASS** (reload mempertahankan teks hasil restore dan edit `"Version 1 Alice + persisted"` tanpa error).
    - Autosave + banner bentrok tidak muncul palsu: **PASS** (`"All changes saved"`, `hasConflict: false` di seluruh alur).
    - Viewer read-only: **PASS** (Bob diturunkan ke Viewer -> `"View only — shared by Alice Chen"`, `contenteditable="false"`, toolbar edit nonaktif, tanpa tombol Share).
    - Upload gambar: **PASS** (`Insert image > Upload from computer` PNG 10×10 -> `data:image/png;base64,...` tersimpan & bertahan setelah reload).
    - Beban polling & log Vercel (~5 menit, 100 event): **PASS** (`200: 89`, `204: 4`, `307: 3`, `401: 4` hanya `leave`/`DELETE presence` setelah `Switch user`; `0` error 5xx, `0` HTTP 429; 28 request `/collab`, 15 `/presence`).
    - Bersih dokumen uji: **PASS** (`d5d4a49e` & `ca72e3b1` `Preview QA B24 Temp` dihapus permanen dari Trash).
- Menunggu: keputusan Opus untuk flag production dan jadwal screenshot live `03:10 WIB` di URL production.
- Keputusan/pertanyaan: tidak ada.
- Bukti: `vercel deploy --build-env NEXT_PUBLIC_REALTIME=1`, `vercel logs ... --json -n 100`, dan uji `openbot_browser` di `https://ajaia-collab-docs-dbofjzexl-shenhan01-sys-projects.vercel.app`.
