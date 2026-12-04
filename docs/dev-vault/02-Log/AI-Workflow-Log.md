---
tags: [log, ai-workflow, ajaia]
updated: 2026-12-05 00:55
---

# AI Workflow Log

Sumber untuk deliverable "AI workflow note". Soal menilai penggunaan AI yang praktis, bukan volume. Catat jujur dan spesifik, **saat kejadian**. Empat hal yang diminta soal: (1) alat AI apa, (2) di mana AI benar-benar mempercepat, (3) keluaran AI yang diubah atau ditolak, (4) cara memverifikasi kebenaran, kualitas UX, dan keandalan.

Entri baru ditambahkan di bawah (terbaru di atas). Templat: [[Templates/Entri-Log-AI]]. Jangan mengarang; kosongkan bila tidak terjadi.

## Alat AI yang dipakai (perbarui)

| Alat | Dipakai untuk |
|---|---|
| Claude Code (Orchestrator-Opus) | desain, keputusan arsitektur, koordinasi, review |
| Claude Code (Worker Sonnet) | implementasi, tes, dokumen |
| Agen worker lain (Hydrogen, gpt) | bagian yang didelegasikan, catat model yang dipakai |

## Entri

### 2026-12-05 02:48–02:55, Worker-Sonnet2, T-53 kontrol tidak polos
- **Tugas:** mengganti kontrol bawaan browser (konfirmasi, checkbox, input file) dengan gaya aplikasi.
- **Apa yang dihasilkan AI:** `ConfirmDialog.tsx`, CSS checkbox/radio/angka, tombol pemilih gambar (`3ec4355`, `0751966`).
- **Diubah atau ditolak (dan kenapa):** karena dialog sendiri tidak bisa menahan navigasi, klik link dan Back dibatalkan dulu lalu diulang bila disetujui; checkbox checklist yang tidak sejajar sesudah digambar ulang diperbaiki.
- **Verifikasi:** salinan bersih typecheck, eslint, build, npm test 172/172; klik di build dev lokal. Belum diuji di live.

### 2026-12-05 01:51–02:04, Worker-Hydrogen, Export DOCX, Trash & Starred Documents (T-39, T-40, T-49; ce3429e, 3a9f125, 1893332)
- **Tugas:** membangun converter + endpoint export `.docx` (`T-39`), sistem Trash soft-delete/restore/permanent-delete (`T-40`), dan fitur Starred per pengguna (`T-49`), lalu deploy & uji di URL live.
- **Apa yang dihasilkan AI:** `src/lib/export-docx.ts` berbasis `docx@9.16.2` + parser `export.ts`, dukungan `?format=docx` pada route `/api/documents/[id]/export`, skema tabel `trash` dan `stars` di `src/lib/db.ts`, query/fungsi & sanitasi akses di `src/lib/documents.ts`, route `/api/trash`, `/api/documents/[id]/restore-from-trash`, `/api/stars`, `/api/documents/[id]/star`, `TrashView.tsx` + integrasi tab `All documents | Starred | Trash` di `DocumentList.tsx`, serta `tests/export-docx.test.ts`, `tests/trash.test.ts`, `tests/stars.test.ts`, dan perluasan `scripts/smoke-api.sh`.
- **Diubah atau ditolak (dan kenapa):**
  1. **Pembersihan sesi ephemeral saat soft-delete (`T-40`):** implementasi awal soft-delete hanya menulis tabel `trash`, yang membuat 2 tes lama (`presence.test.ts` & `collab.test.ts`) gagal dan berisiko meninggalkan state Yjs lama bila dokumen di-restore; diubah agar soft-delete menghapus `presence`, `awareness`, dan `yjs_updates` dalam satu batch transaksi sambil mempertahankan dokumen, `shares`, `stars`, komentar, dan versi.
  2. **Keamanan & portabilitas DB/SSRF (`T-39`, `T-40`, `T-49`):** ekspor `.docx` sengaja tidak pernah melakukan fetch jaringan untuk tag `<img src="https://...">` (menghindari SSRF server-side) dan hanya menyematkan `data:image/png|jpeg|gif`; semua query SQL menggunakan `?` dan `ON CONFLICT(...)` yang portabel untuk SQLite dan PostgreSQL.
  3. **Vercel CLI deployment scope:** perintah `vercel deploy --prod --cwd "$TMP"` sempat menolak otorisasi sesudah `cp -R .vercel`; dijalankan lewat `(cd "$TMP" && vercel deploy --prod --yes --scope shenhan01-sys-projects)` sehingga terbit rapi ke `ajaia-collab-docs-go5qkjtaz-shenhan01-sys-projects.vercel.app`.
- **Verifikasi:** arsip bersih `1893332`: `npm run typecheck` lolos, `vitest run` **144/144** (18 file, termasuk 7 tes round-trip `mammoth`), `npm run build` lolos; di live `https://ajaia-collab-docs-six.vercel.app`: `smoke-api.sh` **68/68**, `smoke-collab.sh` **39/39**, serta klik E2E browser live (`Star` -> `Starred` tab -> `Move to trash` -> `Trash` -> `Restore` -> `Delete forever` -> 404, dan download `.docx` 200 byte `PK`).

### 2026-12-05 01:47–02:04, Worker-Sonnet2, T-41, T-42, T-47, titik pasang T-46
- **Tugas:** superscript/subscript, page break, daftar isi, zoom, "Last edit", Suggesting mode di balik flag, dan memasang hook co-editing rekan di editor.
- **Apa yang dihasilkan AI:** `blocks.ts`, `LastEdit.tsx`, `useZoom.ts`, `suggestions.ts`, `SuggestionList.tsx`, perubahan editor/toolbar/menu/CSS, 9 tes baru (`df68141`, `1ff008e`, `7886de0`, `2baaacc`).
- **Diubah atau ditolak (dan kenapa):** zoom `transform` diganti CSS `zoom`; gulir halus daftar isi diganti gulir langsung (tidak bergerak saat diuji); label "Page break" yang tidak muncul diperbaiki; Suggesting dibatasi ke sisip/hapus teks agar tidak ada perubahan yang lolos tanpa terlacak.
- **Verifikasi:** build salinan bersih, typecheck, lint, npm test 148/148, klik di build dev lokal (termasuk dua sesi co-editing). Uji itu menemukan B-24 (dokumen kosong setelah Restore saat real-time ON) dan B-25 (fokus tertinggal di menu). Belum diuji di live.

### 2026-12-05 01:34–01:50, Worker-Hydrogen, B-23 typecheck clone bersih, deploy gelombang 3 & E2E live (c60a5ee)
- **Tugas:** memperbaiki `B-23` (`npm run typecheck` di clone bersih), men-deploy `8dbb6d9`, `cdd13bd`, `14b3b40`, `873041b`, `c60a5ee`, dan menjalankan E2E live untuk fitur baru (`T-29`, `T-31`, `T-31b`, `T-33`..`T-38`, `B-11`, `B-16`, `B-19`, `B-20`).
- **Apa yang dihasilkan AI:** pembaruan `package.json` (`"typecheck": "next typegen && tsc --noEmit"`), deploy berurutan dari arsip bersih, dan skrip E2E multi-tab di live.
- **Diubah atau ditolak (dan kenapa):** dalam uji dua host, domain kedua (`ajaia-collab-docs-shenhan01-sys-projects.vercel.app`) mengalami tabrakan cookie dari agen lain yang juga sedang menguji di host tersebut; pengujian Carol dialihkan ke URL deployment terisolasi `ajaia-collab-docs-mb6mkwy0e-shenhan01-sys-projects.vercel.app`. Saat `T-34`, seleksi DOM murni lewat `evaluate()` tidak memicu seleksi ProseMirror sehingga komentar awal tidak membawa kutipan; diganti seleksi keyboard nyata (`Shift+ArrowRight`) sesudah memfokuskan paragraf.
- **Verifikasi:** di clone bersih `c60a5ee`, `npm run typecheck && npm test` (115/115) `&& npm run build` lolos; di live `https://ajaia-collab-docs-six.vercel.app`: `GET /` 200, `GET /icon.svg` 200, `smoke-api.sh` 57/57, `smoke-collab.sh` 39/39 (`cdd13bd`), serta seluruh alur E2E live `T-29`/`B-16`, `T-31`/`B-19`, `T-31b`, `T-33`, `T-34`, `T-35`/`B-20`, `T-36`, `T-37`, `T-38` lolos (`B-11` parsial: `Keep my version` + judul baru lolos, banner belum menampilkan nama Carol dan leave-confirm belum diklik terpisah).

### 2026-12-05 01:32–01:40, Worker-Sonnet2, general access, polesan, peringatan keluar (T-37 UI, T-38, B-11)
- **Tugas:** UI akses lewat link, judul tab, logo, loading dan halaman error, fokus keyboard, peringatan sebelum meninggalkan perubahan yang belum tersimpan.
- **Apa yang dihasilkan AI:** `GeneralAccess.tsx`, `Logo.tsx`, `Notice.tsx`, `icon.svg`, penjaga klik link dan tombol Back, info pengubah di banner bentrok.
- **Diubah dari permintaan:** klik link saat simpan biasa masih berjalan tidak memunculkan dialog (simpanan tetap terkirim); dialog hanya saat bentrok, ditolak, atau gagal.
- **Verifikasi:** typecheck, lint, npm test, klik di build lokal. Live, Safari, Firefox belum diuji.

### 2026-12-05 01:26–01:32, Worker-Sonnet2, pemasangan fitur tim (T-33..T-36)
- **Tugas:** memasang find and replace, sorotan komentar, outline, gambar URL, jarak baris, penggaris, dan `spellcheck` ke editor.
- **Apa yang dihasilkan AI:** sambungan di `DocumentEditor.tsx`, menu, toolbar, `extensions.ts`, CSS margin dan gambar.
- **Diputuskan saat memasang:** margin penggaris hanya tampilan per browser, tidak disimpan di dokumen; panel komentar tetap ter-mount saat tertutup.
- **Verifikasi:** typecheck, lint, npm test 90/90, build salinan bersih; klik di dev server lokal. Live, Safari, Firefox belum diuji.

### 2026-12-05 01:19–01:27, Worker-Sonnet2, tabel dan Copy link (T-31)
- **Tugas:** tabel di editor dan tombol salin tautan di dialog Share.
- **Apa yang dihasilkan AI:** `TableTools.tsx` (grid 6×6, bilah baris/kolom), CSS tabel, Copy link dengan toast; satu paket resmi `@tiptap/extension-table` 3.35.1 (MIT); tes strip HTML tabel.
- **Diubah setelah uji:** ketikan sesaat setelah menyisipkan tabel hilang karena fokus terlambat.
- **Verifikasi:** typecheck, lint, build, npm test 80/80; klik di build lokal dengan dua akun. Isi clipboard asli tidak bisa dibaca alat uji; live, Safari, Firefox belum diuji.

### 2026-12-05 01:12–01:22, Worker-Hydrogen, deploy 9c6902f & uji penerimaan gelombang 2 live (T-28)
- **Tugas:** men-deploy `ee2f684` dan `9c6902f` (termasuk `a7e7a57` B-09) melalui gerbang arsip bersih lalu menjalankan seluruh alur uji penerimaan T-28 pada dua host live terpisah (`ajaia-collab-docs-six.vercel.app` untuk Alice, `ajaia-collab-docs-shenhan01-sys-projects.vercel.app` untuk Bob).
- **Apa yang dihasilkan AI:** otomasi skrip browser paralel untuk mensimulasikan pengetikan bersamaan (memicu 409 `edit conflict`), uji semua kontrol toolbar dan reload HTML, serta pemeriksaan presence, live update, komentar, riwayat versi + restore, mode viewer, dan ekspor Markdown.
- **Diubah atau ditolak (dan kenapa):** skrip uji awal memakai helper `type(target, ...)` yang mengganti isi `.ProseMirror` dan memicu tabrakan klik saat popover Highlight masih terbuka; disesuaikan agar fokus sekali lalu mengetik tanpa target serta mengirim `Escape` untuk menutup popover, sehingga memverifikasi perilaku UI asli tanpa mengubah kode aplikasi.
- **Verifikasi:** gerbang `9c6902f` (`next typegen && tsc --noEmit && vitest run` 52/52 `&& next build`) lolos; `smoke-api.sh` live `38/38`; `smoke-collab.sh` live `39/39` (`ee2f684`); seluruh 12 langkah E2E T-28 di dua browser host terpisah lolos dengan timing terukur (avatar ≤1.3 dtk, live update 2.0 dtk, komentar 1.0 dtk) dan dokumen uji dibersihkan kembali.

### 2026-12-05 01:10–01:20, Worker-Sonnet2, bilah menu ala Docs (T-29)
- **Tugas:** menu File/Edit/Insert/Format/Help, dialog shortcut, dan cetak ke PDF.
- **Apa yang dihasilkan AI:** `MenuBar.tsx` (pola ARIA menubar), `EditorMenus.tsx`, CSS `@media print`; tanpa paket baru.
- **Diubah setelah uji:** klik sesudah hover menutup menu; fokus tanpa panah membuka menu yang salah; di lebar 390 px menu keluar layar.
- **Verifikasi:** typecheck, lint, build, npm test 62/62; klik di build lokal. Tata letak cetak dilihat dengan mengaktifkan CSS print di layar; dialog cetak asli, Safari, Firefox, dan live belum diuji.

### 2026-12-05 00:59–01:10, Worker-Sonnet2, editor gaya Docs (T-22)
- **Tugas:** adopsi Tiptap Simple Editor dan bangun toolbar serta layout gaya Docs.
- **Apa yang dihasilkan AI:** layout editor baru, `components/editor/*`, sambungan panel komentar/riwayat/presence, live update.
- **OSS dipakai lalu dinilai:** installer resmi `@tiptap/cli add simple-editor` dicoba dulu di salinan scratch. Hasilnya 163 file, sekitar 20 paket, 17 error lint. Yang diambil hanya kontrol toolbar yang dipakai (84 file, MIT) di `src/components/tiptap-*`.
- **Ditolak (dan kenapa):** upload gambar (tidak ada penyimpanan file), code block, search/replace, subscript/superscript, dark mode, halaman template. Error lint di kode upstream dimatikan per file dengan komentar, kodenya tidak diubah.
- **Diubah setelah uji:** klik tombol toolbar mencuri fokus sehingga ketikan cepat sesudahnya hilang; kini fokus tetap di teks. Jumlah kata kosong setelah reload; dipindah ke komponen status bar. Toolbar memakan tinggi layar HP; jadi satu baris geser. Rename kini ikut antrean autosave (temuan QA live).
- **Verifikasi:** typecheck, lint, build, npm test 46/46; klik di build lokal dengan dua akun. Belum diuji di live, Safari, Firefox.

### 2026-12-05 01:00–01:06, Worker-Hydrogen, riwayat versi (T-24), gerbang deploy & uji live b00157b
- **Tugas:** membangun fitur riwayat versi (`versions.ts`, hook di `documents.ts`, 3 route API, `HistoryPanel.tsx`, `tests/versions.test.ts`), memperbarui routine deploy dengan gerbang build + rollback, lalu deploy & uji di URL live.
- **Apa yang dihasilkan AI:** `recordVersion` dengan penggabungan < 2 menit dan timestamp monotonik, `restoreVersion` yang menjaga snapshot pra-restore agar bisa dibatalkan, `HistoryPanel.tsx` dengan pratinjau `.ProseMirror` dan konfirmasi restore inline, 4 tes Vitest, dan pembaruan routine `ajaia-monitor-redeploy`.
- **Diubah atau ditolak (dan kenapa):**
  1. **Mencegah restore menimpa snapshot pra-restore:** `restoreVersion` mencatat state saat ini dulu lalu memanggil `updateDocument(..., { forceNewVersion: true })`; tanpa `forceNewVersion`, aturan penggabungan `< 2 menit` pada `updateDocument` akan menimpa versi pra-restore bila user yang sama baru saja mengedit < 2 menit sebelumnya.
  2. **Perbaikan lint `react-hooks/set-state-in-effect`:** draf pertama `HistoryPanel` memanggil `setState` sinkron di `useEffect`; diganti wrapper `<HistoryPanelInner key={props.documentId} />` dan state refresh tick sehingga eslint bersih.
  3. **Pengujian terisolasi dari WIP `tiptap-ui`:** `tsc --noEmit` langsung di `app/` gagal pada 2 file WIP worker lain (`use-color-highlight.ts`, `use-text-align.ts`), sedangkan pada salinan arsip bersih `HEAD` (`b00157b`), `npx next typegen && npm run typecheck && npm test && npm run build` lulus penuh. Untuk routine deploy, `node_modules` disalin dengan `cp -Rc` (APFS clone) alih-alih symlink karena Turbopack menolak symlink di luar root proyek.
- **Verifikasi:** `eslint` 0 error pada 7 file T-24; pada arsip bersih `b00157b` (`next typegen`, `tsc --noEmit`, `vitest run` 37/37 dari 6 file, `next build`) lulus; uji klik restore `HistoryPanel` pada harness lokal sementara (`localhost:3109`, SQLite `/tmp/ajaia-h-test.db`, lalu dibersihkan) berhasil mengembalikan judul/konten dan memicu `onRestored`; deploy live `b00157b` ke `https://ajaia-collab-docs-six.vercel.app` dengan `smoke-api.sh` 38/38 + cek HTTP endpoint `/versions` & `/restore` di Postgres produksi lolos (`LIVE_VERSIONS_OK 2`).

### 2026-12-05 00:54–00:59, Worker-Sonnet2, UI bentrok simpan (T-21)
- **Tugas:** kirim `baseUpdatedAt` pada setiap simpan, serialkan konten dan rename, tampilkan pilihan saat 409.
- **Apa yang dihasilkan AI:** antrean simpan tunggal di `autosave.ts`, banner "Reload latest / Keep my version" di editor.
- **Diubah atau ditolak (dan kenapa):**
  1. Draf "Keep my version" (sesuai arahan tugas: timpa) juga mengirim judul dari layar. Uji dua sesi menunjukkan itu akan membatalkan rename orang lain secara diam-diam; sekarang hanya teks yang ditimpa, plus rename sendiri yang belum tersimpan.
  2. Ditambah penanganan 409 palsu: bila server sudah berisi persis yang mau ditulis (balasan sebelumnya hilang), dianggap tersimpan.
- **Verifikasi:** dua sesi login terpisah di browser pada build lokal; typecheck, lint, build, `npm test` 32/32.
- **Batas:** tidak ada merge; salah satu versi teks tetap hilang sesuai pilihan pengguna. Tautan header "Ajaia Docs" dan tombol Back saat bentrok meninggalkan halaman tanpa peringatan (hanya "All documents", reload/tutup tab, dan Switch user yang memperingatkan). Belum diuji di live.

### 2026-12-05 00:55–00:58, Worker-Hydrogen, redeploy bc9110e, 4 screenshot live & routine pantau
- **Tugas:** deploy ulang commit terbaru (`bc9110e`), verifikasi `smoke-api.sh`, mengambil 4 screenshot 1280x800 dari URL live (`live-*.png`), dan mengaktifkan pemantau redeploy sampai ~03:15 WIB.
- **Apa yang dihasilkan AI:** deploy `bc9110e` via arsip sementara bersih, pembersihan dokumen uji lama dan impor sampel `app/samples/project-brief.docx`, pengambilan 4 screenshot via OpenBot browser + crop terpusat `1280x800` ke `03-Deliverables/screens/live-{signin,documents,editor,viewer}.png`, serta routine OpenBot `ajaia-monitor-redeploy` (interval 10 menit).
- **Diubah atau ditolak (dan kenapa):** viewport default OpenBot browser `1800x1047`; hasil capture dicrop ke `1280x800` terpusat atas-tengah (bukan di-scale) dan diperiksa visual satu per satu agar header serta konten utama utuh tanpa distorsi. Saat screenshot halaman pemilih akun, penungguan awal sempat menangkap teks `"Loading users…"`; diperbaiki dengan kondisi `window.location.pathname === '/' && !innerText.includes('Loading users')`.
- **Verifikasi:** `BASE=https://ajaia-collab-docs-six.vercel.app bash scripts/smoke-api.sh` lulus 38/38; `file` memastikan keempat PNG berukuran `1280 x 800`; keempat gambar diperiksa visual.

### 2026-12-05 00:51–00:54, Worker-Hydrogen, provisioning Neon Postgres gratis & verifikasi live (T-11)
- **Tugas:** membuat resource Neon baru `ajaia-collab-docs-db` (Free, `sin1`), mengecek nama env yang disuntikkan, men-deploy commit `f8cd7fa` (adaptor Postgres), dan memverifikasi API + UI live.
- **Apa yang dihasilkan AI:** perintah `vercel integration add neon --name ajaia-collab-docs-db --plan free_v3 -m region=sin1 -m auth=false -e production -e preview --no-env-pull --json`, deploy bersih dari `git archive HEAD`, eksekusi `smoke-api.sh` terhadap URL live, dan uji E2E UI di OpenBot browser.
- **Diubah atau ditolak (dan kenapa):**
  1. Memilih `-m auth=false` dan `--no-env-pull` agar Neon tidak menyuntikkan sistem auth terpisah dan `.env.local` tetap bersih untuk dev/tes SQLite lokal.
  2. Tetap tidak menyentuh resource Neon lama `EvolFit_Hans` milik proyek lain.
- **Verifikasi:** `vercel env ls` menunjukkan `DATABASE_URL`, `POSTGRES_URL`, dan variabel `PG*`/`POSTGRES_*` terpasang di Production & Preview; `BASE=https://ajaia-collab-docs-six.vercel.app bash scripts/smoke-api.sh` lulus 38/38 (`0 failed`); di OpenBot browser pada URL live: login Alice Chen -> New document -> ketik konten -> status `Saved` -> reload URL -> konten tetap ada -> hapus dokumen uji & logout.

### 2026-12-05 00:45–00:55, Worker-Sonnet2, seluruh UI (T-05, T-06, T-07b, T-08b, T-09 UI)
- **Tugas:** pilih user, daftar dokumen + upload, editor TipTap + autosave, dialog share, mode viewer, halaman error.
- **Apa yang dihasilkan AI:** `src/components/**` dan halaman di `src/app/` (tanpa dependensi baru), termasuk `autosave.ts` (satu request pada satu waktu, retry, flush saat halaman ditutup).
- **Diubah atau ditolak (dan kenapa):**
  1. Efek yang menyetel `document.title` dibuang: judul tab kembali ke "Ajaia Docs" saat diuji.
  2. Versi pertama mengunci tombol "Switch user" selamanya bila simpan ditolak (403). Ditemukan lewat uji penurunan peran saat mengetik; sekarang bertanya "Switch user anyway?" (commit e51ceca).
  3. Dua kegagalan uji awal berasal dari skrip uji (mengetik di akhir dokumen, selector ambigu), bukan dari app.
- **Verifikasi:** typecheck, eslint pada `src`, build, `npm test` 31/31; klik di browser pada build produksi lokal port 3102 dengan SQLite file; 3 screenshot di `03-Deliverables/screens/`.
- **Belum diuji:** URL live / Postgres, dua orang mengedit bersamaan (last-write-wins, tanpa deteksi konflik), Safari/Firefox, upload .txt dan >2 MB lewat UI, dokumen >60 KB saat tab ditutup (browser menampilkan peringatan, tidak diuji).
- **Waktu hemat (estimasi jujur):** tidak diukur.

### 2026-12-05 00:52, Orchestrator-Opus, migrasi DB produksi ke Postgres Neon (K-017)
- **Tugas:** mengatasi blocker persetujuan terms Turso Marketplace di Vercel dan menyiapkan adaptor DB portabel untuk SQLite lokal + Postgres produksi.
- **Apa yang dihasilkan AI:** adaptor kecil `Db` di `src/lib/db.ts` (`pg` Pool saat `DATABASE_URL`/`POSTGRES_URL` tersedia, libSQL SQLite saat tidak), `toPgPlaceholders()` untuk mengubah `?` menjadi `$1..$n`, transaksi `BEGIN/COMMIT/ROLLBACK` pada `batch()`, dan seed `ON CONFLICT (id) DO NOTHING`.
- **Diubah atau ditolak (dan kenapa):** AI awalnya merencanakan Turso untuk produksi (`K-002`). Saat Worker-Hydrogen mencoba provisioning, Turso Marketplace mewajibkan persetujuan terms di browser dengan login Hans (sedang tidur). Opus mengecek bahwa integrasi Neon sudah terpasang di akun Vercel Hans dan seluruh SQL di `src/lib/documents.ts` sudah portabel (hanya placeholder `?` dan `INSERT OR IGNORE` yang berbeda). Rencana Turso ditinggalkan dan `db.ts` diubah menjadi adaptor dua dialek dengan resource Neon baru (`ajaia-collab-docs-db` plan Free).
- **Verifikasi:** `npm test` 31/31 lulus (SQLite) dan `scripts/smoke-api.sh` 38/38 lulus terhadap Postgres 16 lokal di Docker (OrbStack) memakai `DATABASE_URL`; commit `f8cd7fa`.
- **Waktu hemat (estimasi jujur):** ~25 menit dibanding memigrasi ke ORM atau menulis ulang query.

### 2026-12-05 01:10–01:14, Worker-Sonnet, B-09 ekspor checklist
- **Tugas:** ekspor Markdown menghilangkan centang checklist setelah editor baru (T-22) memakai task list.
- **Apa yang dihasilkan AI:** perbaikan `src/lib/export.ts` (`listItemChildren`, prefiks `[x] `/`[ ] `, `<mark>`), 6 tes baru dengan HTML asli.
- **Diubah atau ditolak (dan kenapa):**
  1. Tidak memakai HTML tulisan tangan sebagai fixture. Bentuk asli dibaca dari API setelah mencentang kotak di editor lokal, dan untuk mark lain HTML kandidat dimuat ke editor lalu disimpan ulang agar serialisasinya asli. Hasilnya berbeda dari tebakan: urutan atribut `data-checked` lalu `data-type`, `rgb(...)` pada warna, titik koma di akhir `style`, `target`/`rel` pada link.
  2. Dua opsi highlight dari brief (`==teks==` atau teks biasa) ditolak; dipilih `<mark>` karena tampil di GitHub dan pratinjau umum, konsisten dengan `<u>`. Keputusan ini bisa dibalik, catat di `01-Keputusan.md` bila Orchestrator ingin yang lain.
  3. Skrip pengambilan fixture awalnya salah karena `type` mode append selalu menambah di akhir dokumen, bukan di kursor; fixture akhirnya diambil dari template "To-do list" dan dari muat ulang HTML kandidat.
- **Verifikasi:** `npx vitest run` 52 lulus, `tsc` dan eslint bersih, ekspor lewat API pada dokumen buatan editor memberi `- [x]`/`- [ ]` dengan sublist benar.
- **Belum diuji:** ekspor di live setelah deploy; checklist dengan banyak tingkat (>2); task item berisi beberapa paragraf.
- **Waktu hemat (estimasi):** sekitar 10 menit; nilai utamanya fixture dari output asli.

### 2026-12-05 01:03–01:08, Worker-Sonnet, kehadiran pengguna dengan heartbeat (T-25)
- **Tugas:** tampilkan siapa yang membuka dokumen dan muat ulang konten saat ada edit dari orang lain, tanpa WebSocket dan tanpa paket baru.
- **Apa yang dihasilkan AI:** `src/lib/presence.ts` (`heartbeat`, `leave`, SQL portabel SQLite/Postgres), route `POST/DELETE /api/documents/:id/presence`, hook `usePresence` (beat 5 dtk, jeda saat tab tersembunyi, DELETE `keepalive` saat `pagehide`), `PresenceAvatars` (inisial, warna dari hash id, "+N"), `tests/presence.test.ts` (9 tes).
- **Diubah atau ditolak (dan kenapa):**
  1. Brief awal hanya menyaring pengguna dari `last_seen`. Kutambah syarat "masih punya akses" (pemilik atau ada baris `shares`), jika tidak, orang yang aksesnya dicabut tetap tampil sampai 20 detik berikutnya. Ada tesnya.
  2. Brief menyebut `sendBeacon`/`fetch keepalive DELETE`. `sendBeacon` hanya bisa POST, jadi dipakai `fetch(..., {method:'DELETE', keepalive:true})`.
  3. Baris presence lama (>10 menit) dihapus saat beat berikutnya supaya tabel tidak membengkak, di luar brief.
  4. State hook tidak diperbarui bila daftar pengguna dan `updatedAt` tidak berubah, agar editor tidak re-render tiap 5 detik.
- **Verifikasi:** `npx vitest run` 46 lulus (7 file), `tsc --noEmit` dan eslint bersih. Uji dua jendela pada build produksi lokal (host `alice.localhost` dan `bob.localhost` agar cookie terpisah): Bob melihat Alice 0,5 dtk setelah membuka dokumen; Alice melihat Bob kurang dari 4 dtk; edit Bob terlihat di jendela Alice sekitar 2 dtk setelah diketik; avatar Bob hilang 23 dtk setelah tab ditutup lewat CDP.
- **Belum diuji:** di URL live (Postgres); tab latar belakang di browser nyata (beat berhenti, avatar hilang setelah 20 dtk); lebih dari 4 pengguna (hanya ada 3 akun seed); penutupan tab biasa memicu `pagehide` (CDP tidak memicunya, jadi yang teramati adalah jendela 20 dtk).
- **Waktu hemat (estimasi):** sekitar 25 menit.

### 2026-12-05 01:00–01:07, Worker-Sonnet, QA end-to-end di live (T-20)
- **Tugas:** klik langsung seluruh alur di URL live dan di build produksi lokal, laporkan bug UI, ambil 3 screenshot, hapus dokumen uji.
- **Apa yang dihasilkan AI:** skrip `run_script` untuk tiap alur (login, buat, rename, format, upload `.md/.txt/.docx`, file 3 MB, `.pdf`, share, pindah akun, ubah peran, ekspor), 3 screenshot, laporan bug.
- **Diubah atau ditolak (dan kenapa):**
  1. Beberapa "bug" pertama ternyata salah skrip, bukan salah aplikasi, dan dibuang dari laporan: `type` bawaan menimpa isi editor (perlu mode `append`), `Control+a` bukan pilih-semua di Mac, `Tab` memindahkan fokus keluar editor lalu `Enter` membuka tautan header, dan huruf pertama hilang karena mengetik beberapa milidetik setelah memilih dropdown (fokus kembali ke editor sedikit terlambat).
  2. Dokumen yang tampak "hilang" dan 404 pada PATCH disebabkan cookie sesi dipakai bersama agen lain di browser OpenBot yang sama. Bukan bug aplikasi. Solusinya memakai host alias berbeda; untuk lokal `alice.localhost` dan `bob.localhost`.
  3. Klik berdasarkan teks hampir mengenai tombol "Delete" karena nama dokumen sama; skrip dibuat memakai nama lengkap elemen.
- **Verifikasi:** hasil per langkah dibaca dari DOM (HTML editor, teks banner, status HTTP dari `fetch`), bukan hanya dari screenshot. Temuan nyata: judul dialog Share basi setelah rename, judul hanya tersimpan saat blur atau Enter.
- **Belum diuji:** pesan galat "email tidak dikenal" lewat dialog (skrip terlalu cepat; API-nya sudah diuji 404); drag-and-drop upload; browser selain Chromium; layar sentuh.
- **Waktu hemat (estimasi):** sulit diukur; nilai utamanya menemukan masalah lingkungan (cookie bersama) sebelum disangka bug aplikasi.

### 2026-12-05 00:48–00:52, Worker-Sonnet, ekspor Markdown (T-18, stretch)
- **Tugas:** konverter HTML ke Markdown tanpa dependensi baru, route unduh, dan tes.
- **Apa yang dihasilkan AI:** `src/lib/export.ts` (parser tag kecil + renderer: p, h1–h6, strong/b, em/i, u, s, code, a, br, list bersarang, blockquote, pre, hr), `src/app/api/documents/[id]/export/route.ts`, `tests/export.test.ts` (18 tes), 5 cek tambahan di `scripts/smoke-api.sh`.
- **Diubah atau ditolak (dan kenapa):**
  1. Draf pertama `tidy()` menghapus spasi di akhir setiap baris. Itu menghapus dua spasi penanda *hard break* Markdown, sehingga `<br>` berubah menjadi baris biasa dan gabung jadi satu paragraf saat dirender. Tes `<br>` gagal dan menunjukkannya; diganti dengan `trim()` yang hanya menyentuh ujung teks.
  2. Awalnya nama file memakai global `escape()` yang sudah usang untuk header `filename*`; diganti dengan encode manual karakter `' ( ) *`.
  3. Tidak memasang library `turndown` karena Opus meminta tanpa dependensi baru; konsekuensinya konverter hanya mencakup node TipTap kita plus beberapa tambahan, dan tag lain hanya dipertahankan teksnya.
- **Verifikasi:** 18 tes unit (tiap node, entity, escape Markdown, HTML rusak, nama file), `npx vitest run` 31 lulus, `tsc --noEmit` bersih, smoke test API 38 lulus, header respons diperiksa dengan `curl -i` pada judul berisi aksen dan karakter `:` dan `/`.
- **Belum diuji:** hasil ekspor dibuka di aplikasi Markdown nyata; tombol UI; dokumen sangat besar (1 MB).
- **Waktu hemat (estimasi):** sekitar 20 menit.

### 2026-12-05 00:46–00:54, Worker-Hydrogen, deploy Vercel awal & env (T-11)
- **Tugas:** menautkan project Vercel `ajaia-collab-docs`, menonaktifkan Deployment Protection, memasang `SESSION_SECRET`, mencoba provisioning Turso gratis via Marketplace, dan deploy awal.
- **Apa yang dihasilkan AI:** setup CLI non-interaktif (`vercel link`, `vercel api` patch `ssoProtection: null`, `vercel env add SESSION_SECRET` untuk Production dan Preview), serta deploy bersih dari `git archive HEAD` di direktori sementara agar tidak membawa file WIP worker lain di working tree bersama.
- **Diubah atau ditolak (dan kenapa):**
  1. Tidak menjalankan `vercel deploy --prod` langsung dari `app/` karena ada file untracked/edit WIP milik worker lain; memakai `git archive HEAD` + salin `.vercel/` ke direktori sementara lalu dihapus selesai deploy.
  2. Git auto-deploy setelah `vercel git connect` berstatus `BLOCKED` karena email author commit lokal (`Shenhan@MacBook-Pro-2.local`) tidak tertaut di akun Vercel; deploy dialihkan ke `vercel deploy --prod`.
  3. Menambahkan `--no-env-pull` saat mencoba `vercel integration add tursocloud/database` agar `.env.local` tidak menulis kredensial DB produksi yang bisa terpakai dev/tes lokal.
- **Verifikasi:** `vercel env ls` menampilkan `SESSION_SECRET` di Production & Preview; `curl` ke `https://ajaia-collab-docs-six.vercel.app/` -> `200`, `GET /api/users` -> `200` (3 user seed), `POST /api/session` mengembalikan cookie `ajaia_session`, `GET /api/documents` -> `500` (karena `TURSO_DATABASE_URL` belum ada).
- **Hambatan:** `tursocloud/database` butuh persetujuan terms di browser (`accept-terms`), sesi `vercel.com` di OpenBot browser belum login dan tidak ada login/key tersimpan di Vault.

### 2026-12-05 00:48, Orchestrator-Opus, perbaikan impor .docx dan sampel reviewer
- **Tugas:** meninjau hasil impor `.docx` (T-08a) dan menyiapkan file sampel siap pakai untuk reviewer.
- **Apa yang dihasilkan AI:** fixture `.docx` dari worker impor, lalu file sampel baru di `app/samples/` (`project-brief.docx`, `meeting-notes.md`, `plain-note.txt`), aturan `styleMap: ["u => u"]` di `src/lib/import.ts`, dan tes tambahan untuk `h1`/`h2`/`ol`/`u`.
- **Diubah atau ditolak (dan kenapa):** fixture `.docx` buatan worker sebelumnya ternyata hanya memakai heading visual (bukan style Heading Word asli), dan `mammoth` membuang garis bawah (`underline`) secara default. Opus membuat `samples/project-brief.docx` dari HTML lewat LibreOffice headless agar memakai style Heading Word asli, daftar, bold, italic, dan underline, lalu menambahkan `styleMap: ["u => u"]` agar underline tetap terjaga saat impor.
- **Verifikasi:** `npm test` 13/13 lolos (termasuk tes baru untuk `h1`/`h2`/`ol`/`u`); commit `b9949cb` di `origin/main`.
- **Waktu hemat (estimasi jujur):** ~15 menit untuk generasi dokumen `.docx` ber-style asli dan regresi tes.

### 2026-12-05 00:43–00:50, Orchestrator-Opus, keputusan stack, scaffolding, dan kunci kontrak
- **Tugas:** memfinalkan stack, DB produksi, konfigurasi Next.js + Vitest, dan mengunci kontrak kode sebelum delegasi paralel ke 5 agen.
- **Apa yang dihasilkan AI:**
  1. Skeleton Next.js 16.5, setup `@libsql/client`, dan kontrak kode (`src/lib/types.ts`, `src/lib/db.ts`, `src/lib/session.ts`, `src/lib/permissions.ts`).
  2. Pengecekan integrasi DB produksi lewat `vercel integration discover turso`.
  3. Penyesuaian `next.config.ts` (`distDir` dari `NEXT_DIST_DIR`), pemulihan repo git asli, dan pembaruan `@types/node` ke `^24` untuk `vitest` 5.
- **Diubah atau ditolak (dan kenapa):**
  1. **Menolak Drizzle (usulan K-001):** diganti SQL langsung lewat `@libsql/client` dengan inisialisasi skema `CREATE TABLE IF NOT EXISTS` saat pertama dipakai. Alasan: hanya 3 tabel (`users`, `documents`, `shares`); ORM menambah konfigurasi dan langkah migrasi untuk reviewer tanpa nilai tambah di timebox ini.
  2. **DB produksi lewat Vercel Marketplace:** `turso` CLI tidak terpasang, sehingga dicek lewat `vercel integration discover turso` (tersedia `tursocloud/database`).
  3. **Insiden `.git` dari `create-next-app`:** generator template membuat `.git` baru yang menimpa repo asli. Terdeteksi saat `git push` gagal ("repository not found"); repo asli dipulihkan sebelum commit ulang. Pelajaran: selalu cek `git remote -v` setelah scaffolding.
  4. **Konflik peer dependency `vitest`:** `npm i -D vitest` gagal karena `@types/node@20` bentrok dengan Vitest 5. Alih-alih memakai `--force`, `@types/node` dinaikkan ke `^24`.
  5. **Flag eksperimental template Next 16.5:** template menyalakan `cacheComponents` dan `partialPrefetching`. Keduanya dimatikan dan `distDir` membaca `process.env.NEXT_DIST_DIR || ".next"` agar beberapa worker bisa menjalankan dev server paralel tanpa bentrok.
  6. **Urutan kerja:** kontrak dikunci lebih dulu sebagai kode (`types.ts`, `db.ts`, `session.ts`, `permissions.ts`) sebelum delegasi paralel ke 5 agen.
- **Verifikasi:** `tsc --noEmit` dan `npm run build` lolos setelah konfigurasi `next.config.ts`; commit `1a16bec` dan `16bff74` masuk ke `origin/main`.
- **Waktu hemat (estimasi jujur):** ~45 menit dibanding setup manual skema, auth HMAC, dan scaffolding kontrak tipe.

### 2026-12-05 00:42–00:47, Worker-Sonnet, API dokumen, sesi, dan sharing (T-04, T-07a, T-09 API)
> Koreksi jam: judul entri ini dan entri ekspor Markdown semula memakai jam tebakan; jam di atas diambil dari waktu commit (`32e278d` 00:47, `233019d` 00:49).
- **Tugas:** data access, helper HTTP, 8 route handler, dan skrip smoke test.
- **Apa yang dihasilkan AI:** `src/lib/documents.ts` (list, get, create, update, delete, upsert dan cabut share, skema zod), `src/lib/http.ts` (`HttpError`, `handle`, `requireUser`, `parseJson`), route di `src/app/api/{users,session,me,documents/**}`, dan `scripts/smoke-api.sh` (34 cek).
- **Diubah atau ditolak (dan kenapa):**
  1. Draf awal skrip smoke test punya cek "forged cookie is rejected" yang memakai request tanpa cookie sama sekali, jadi lolos tanpa membuktikan apa pun. Diganti dengan request yang mengirim cookie `u_alice` dengan tanda tangan palsu.
  2. Tidak menambah `ON DELETE CASCADE` sebagai satu-satunya pengaman: `deleteDocument` menghapus `shares` secara eksplisit di batch yang sama, sesuai arahan, karena foreign key bisa mati di beberapa klien libSQL.
  3. Dokumen tanpa akses dijawab 404, bukan 403, supaya keberadaan dokumen tidak bocor. 403 hanya untuk pengguna yang sudah boleh membaca tetapi tidak boleh mengubah.
- **Verifikasi:** `tsc --noEmit` dan eslint bersih untuk `src/lib` dan `src/app/api`; server dev jalan di port 3101 dengan DB file terpisah; `smoke-api.sh` hasilnya 34 lolos, 0 gagal. Typecheck seluruh proyek masih menampilkan error di `src/components/Toolbar.tsx` milik worker UI (belum selesai), bukan di kode ini.
- **Belum diuji:** beban bersamaan, penyimpanan otomatis cepat berturutan (last-write-wins, tanpa deteksi konflik), dan jalur Turso produksi (semua tes memakai SQLite file lokal).
- **Waktu hemat (estimasi):** sekitar 30–40 menit dibanding menulis 8 route dan skrip uji tangan.

### 2026-12-05 00:40, Worker-Sonnet, persiapan workspace
- **Tugas:** baca soal portal, ringkas requirement, siapkan workspace, CLAUDE.md, vault, dan usulan alur kerja.
- **Apa yang dihasilkan AI:** salinan soal ke `Assignment/`, draf CLAUDE.md (diadaptasi dari proyek lain milik Hans), kerangka vault, usulan stack dan pembagian kerja (K-001..K-013).
- **Diubah atau ditolak:** isi CLAUDE.md contoh dibuang bagian skripsi dan Applify; hanya pola yang dipakai (aturan baca ulang, tracker, log keputusan, bukti sebelum selesai).
- **Verifikasi:** soal dibaca langsung dari portal; semua usulan diberi label USULAN sampai Opus memutuskan.
- **Waktu hemat (estimasi jujur):** (isi)

### 2026-12-05 00:47, Worker-gpt6.1Terra, impor dan tes
- **Dihasilkan AI:** konversi txt, Markdown dan DOCX, route impor, dan tes izin, impor, dan akses dokumen.
- **Diubah:** fixture DOCX dari textutil memakai HTML dengan judul dan teks tebal; textutil menyimpan judul sebagai format visual, bukan gaya heading semantik. Tidak mengklaim konversi gaya heading DOCX teruji.
- **Verifikasi:** `npm test` 12/12 lulus; curl txt/md/docx 201 dan pdf 415 dengan sesi lokal. `npm run typecheck` gagal pada tipe perintah TipTap di Toolbar yang sedang dikerjakan worker UI.
- **Batas:** belum ada tes beban atau uji di deployment; file sementara dan database uji dibuat di /tmp.
- **Pembaruan verifikasi 01:03:** typecheck seluruh proyek kemudian lulus pada pemeriksaan T-23; kegagalan Toolbar di atas adalah keadaan sebelumnya.

### 2026-12-05 01:03, Worker-gpt6.1Terra, komentar
- **Dihasilkan AI:** API dan panel komentar dengan kutipan teks, polling 10 detik, validasi, dan pembatasan peran; tes hak akses dengan SQLite in-memory.
- **Pilihan:** komentar ditampilkan sebagai daftar komentar mandiri; belum ada balasan bertingkat atau penanda posisi kutipan yang bertahan saat isi diedit.
- **Verifikasi:** `npm test` 37/37, typecheck dan lint pada file komentar lulus; uji HTTP lokal memakai dua sesi: Alice dan Bob viewer menulis, Alice menyelesaikan komentar Bob, Bob membaca status tersebut.
- **Batas:** panel belum diuji lewat browser setelah dipasang di editor; SQL Postgres dan deploy live belum diuji. Database uji terpisah dibuat di /tmp.

### 2026-12-05, Worker-gpt6.1Terra, smoke test kolaborasi Postgres
- **Dihasilkan AI:** skrip HTTP untuk komentar, riwayat, presence, konflik dan izin, dengan skip jika route belum tersedia.
- **Diubah:** deteksi skip membedakan halaman route 404 dari error API 404; jeda singkat mencegah cap waktu uji konflik sama.
- **Verifikasi:** container PostgreSQL 16 lokal: smoke-collab 39 lulus, 0 gagal, 0 skip; smoke-api 38 lulus, 0 gagal. Database aktif diverifikasi melalui query tabel users di container.
- **Batas:** uji lokal, bukan database produksi atau uji antarmuka browser.

### 2026-12-05 01:10, Worker-gpt6.1Terra, beranda dokumen
- **Dihasilkan AI:** kartu lima template, isi dokumen contoh, pencarian judul, filter kepemilikan, urutan dan waktu relatif; unggah dan hapus milik owner dipertahankan.
- **Pilihan:** dokumen milik sendiri dan bersama digabung dalam satu daftar dengan badge peran dan nama pemilik agar tetap mudah dibedakan.
- **Verifikasi:** typecheck, lint file terkait dan build lulus; browser lokal mengklik kelima template dan memeriksa HTML editor termasuk checklist, search, kedua filter dan urutan judul. Screenshot `03-Deliverables/screens/home.png`.
- **Batas:** belum diuji live; dokumen contoh dibuat pada database lokal untuk uji.

### 2026-12-05 01:12, Worker-gpt6.1Terra, kelompok dokumen
- **Dihasilkan AI:** pemisahan daftar owned/shared dengan hitungan, owner dan ikon; sort berlaku per kelompok.
- **Verifikasi:** typecheck dan lint komponen lulus. Satu tes export pada working tree bersama gagal saat file export sedang diubah worker lain; pemilik diberi tahu.
- **Batas:** E2E live masih menunggu deploy.
- **Pembaruan 01:18:** live setelah deploy `9c6902f` diperiksa dengan Alice dan Bob: lima template, search/filter/sort, tiga impor dan sharing berhasil; dokumen uji dihapus. Suite terbaru 62/62 lulus.

### 2026-12-05 01:18, Worker-Sonnet, B-15 stored XSS di pratinjau History
- **Dihasilkan AI:** celah ditemukan Orchestrator-Opus saat membaca kode gelombang 2 (pratinjau versi memakai `dangerouslySetInnerHTML`); contoh review AI yang menangkap celah sebelum ada pengguna. Perbaikan oleh Worker-Sonnet: pratinjau lewat editor TipTap read-only, plus `stripDangerousHtml` di server dan 10 tes.
- **Verifikasi:** tes otomatis (payload `<img onerror>`, `<script>`, `javascript:`, `onclick`, HTML editor asli tidak berubah satu byte); uji browser lokal dengan versi mentah berbahaya yang disisipkan langsung ke database.
- **Yang salah atau hampir salah:** rancangan pertama memakai regex atas seluruh string atribut dan bisa merusak tanda kutip bila nilai atribut memuat ` onclick=`; diganti pemindai atribut satu per satu, dengan tes. Satu tes awal salah mengira `<img/src=x/onerror=...>` berbahaya; di peramban itu nilai `src` biasa, jadi tes diubah.
- **Batas:** filter server hanya regex, bukan sanitizer penuh; perlindungan utama ada di skema klien. Belum E2E di live.

### 2026-12-05 01:23, Worker-gpt6.1Terra, verifikasi clone reviewer
- **Dikerjakan AI:** menjalankan alur bersih tanpa env serta pemeriksaan versi Node dan mencatat B-17/B-18.
- **Verifikasi:** clone `71f6b1b`, Node 26: install, dev, import, share, test 62/62, lint, build dan production start berhasil; Bob melihat dokumen. Node 20.20.2: test 62/62 dan build berhasil. Dev pada 127.0.0.1 tidak terhidrasi, production pada host itu berjalan.
- **Batas:** README repo belum berisi instruksi proyek; belum menguji instalasi bersih di mesin lain.

### 2026-12-05 01:25, Worker-gpt6.1Terra, jangkar komentar dan outline
- **Dihasilkan AI:** ekstensi decoration untuk kutipan komentar unresolved, sinkronisasi panel dan komponen outline heading.
- **Pilihan:** cocokkan kemunculan pertama pada satu blok, tanpa menulis isi dokumen; kutipan yang hilang tidak disorot. Integrasi editor diserahkan ke pemilik editor.
- **Verifikasi:** typecheck, lint dan 2 tes pencarian kutipan lulus; belum diuji dalam browser atau deployment.

### 2026-12-05 01:29, Worker-Sonnet, Find & replace (T-33) dan ekspor tabel
- **Dihasilkan AI:** ekstensi ProseMirror find & replace (dekorasi sorot, navigasi, Replace/Replace all) dengan 14 tes tanpa browser, komponen bar, dan konversi tabel HTML ke tabel GFM dengan 7 tes.
- **Verifikasi:** tes otomatis menjalankan logika murni; uji klik di halaman uji sementara. Uji klik menemukan satu bug nyata yang tidak tertangkap tes: kursor pencarian tidak menggulir ke match jauh karena ProseMirror hanya menggulir saat editor fokus; diperbaiki dengan scroll manual.
- **Yang salah atau hampir salah:** satu asersi tes memeriksa urutan key JSON dan gagal padahal perilakunya benar (diperbaiki di tes, bukan di kode). Beberapa klik skrip uji ambigu (tombol "Replace" cocok dengan 5 elemen).
- **Batas:** belum dipasang di editor asli dan belum E2E live; ekspor tabel belum diuji dengan tabel yang punya colspan/rowspan dari editor asli (hanya HTML buatan tangan).

### 2026-12-05 01:29, Worker-gpt6.1Terra, komponen OSS editor
- **Sumber:** `sanidhyy/google-docs-clone` (MIT); teks lisensi lengkap dan atribusi disalin ke `THIRD_PARTY_NOTICES.md`.
- **Dihasilkan/diubah AI:** mengadaptasi logika ruler ke localStorage per dokumen dan interaksi pointer/keyboard, line-height menjadi empat nilai terbatas; memakai ekstensi Image resmi TipTap dan dialog URL HTTPS.
- **Ditolak:** Convex, Liveblocks, Clerk dan resize/upload gambar karena infrastruktur sudah berbeda dan storage gambar di luar scope.
- **Verifikasi:** npm test 90/90, typecheck dan lint file baru lulus; tes line-height set/unset serta sanitizer gambar https/data/javascript. Integrasi dan uji browser belum selesai.

### 2026-12-05 01:31, Worker-gpt6.1Terra, README reviewer
- **Dihasilkan AI:** README ringkas berdasarkan draf vault, kode dan uji clone; metadata versi Node ditambahkan sesuai keputusan Opus.
- **Diubah:** klaim fitur baru yang belum diuji live tidak dimasukkan; menu bar diberi label verifikasi lokal; Node 24 direkomendasikan karena rentang dependensi berbeda.
- **Verifikasi:** `npm test` 90/90, lint dan typecheck lulus. Tiga dokumen pendamping yang ditautkan masih menunggu penyalinan oleh Opus; daftar fitur akan ditinjau setelah freeze.

### 2026-12-05 01:32, Worker-gpt6.1Terra, pembaruan outline
- **Temuan:** Worker-Sonnet2 menemukan bahwa pembaruan jarak jauh memakai `emitUpdate:false` sehingga outline tidak menerima event update.
- **Perubahan AI:** dengarkan transaksi yang mengubah dokumen; transaksi seleksi tidak dihitung ulang.
- **Verifikasi:** Alice mengubah heading melalui API lokal, Bob viewer dengan outline terbuka melihat dua heading baru tanpa reload; 90/90 tes, typecheck dan lint komponen lulus. Belum diuji live.

### 2026-12-05 01:34, Worker-Sonnet, General access lewat link (T-37 backend)
- **Dihasilkan AI:** aturan izin dengan peran link (fungsi murni `resolveRole`), kueri `link_access` yang portabel SQLite/Postgres, fungsi `setGeneralAccess`, route PUT, 18 tes, 17 cek smoke.
- **Verifikasi:** tes unit untuk 9 kombinasi share/link, tes alur Carol (viewer → 403, editor → 200, restricted → 404), komentar dan presence mengikuti link; smoke script terhadap server lokal 55/55.
- **Yang salah atau hampir salah:** dua tes awal salah mengasumsikan perilaku (versi history terbuka untuk viewer lewat link, dan mencabut share otomatis menutup akses padahal link masih aktif); kode benar, tes diperbaiki. Presence tadinya hanya menampilkan owner dan orang ber-share, sehingga pengguna lewat link tak akan tampak: ditemukan saat membaca kode presence, ditutup dengan tes.
- **Batas:** UI dan E2E live belum.

### 2026-12-05 02:14, Worker-hydrogen-3, balasan komentar (T-43) dan pencarian isi dokumen (T-44)
- **Dihasilkan AI:** tabel `comment_replies` + indeks di `db.ts`, endpoint `POST/DELETE` balasan komentar, UI thread balasan di `CommentsPanel.tsx`, fungsi `extractPlainText`/`buildSnippet` + `listDocuments(user, query)` di `documents.ts`, UI pencarian + sorotan cuplikan di `DocumentList.tsx`, dan tes Vitest (`comments.test.ts`, `search.test.ts`).
- **Diubah/diperbaiki:** tes awal `comments.test.ts` sempat gagal intermiten karena dua balasan berurutan tercipta dalam milidetik yang sama sehingga urutan `created_at` seri jatuh ke `id`; diperbaiki dengan jeda 2 ms antar balasan pada pengujian urutan kronologis. Pencarian isi dokumen membuang tag HTML dan URL `data:image` sebelum pencocokan di server agar query seperti `strong` atau `base64` tidak memicu hasil palsu.
- **Verifikasi:** `npm run typecheck`, `npx vitest run` (20 file, 151/151 tes), `eslint` file terkait, `smoke-api.sh` lokal (68/68), serta uji klik browser lokal sebagai Alice (owner), Bob (viewer), dan Carol (tanpa akses) memastikan tidak ada kebocoran dokumen lintas pengguna. Belum diuji di URL live (menunggu deploy).

### 2026-12-05 02:18, Worker-hydrogen-3, ekspor Markdown <sup>/<sub> (T-41) & uji silang Trash/Starred
- **Dihasilkan AI:** penanganan `case "sup"` dan `case "sub"` di `src/lib/export.ts` memakai `wrap("<sup>", ...)` dan `wrap("<sub>", ...)` beserta kasus uji di `tests/export.test.ts`.
- **Diubah/diperbaiki:** satu tes awal keliru mengira spasi sebelum `<sub> </sub>` ikut terhapus; diselaraskan agar menguji penghapusan tag kosong (`<sub> </sub>`) tanpa spasi ganda di input.
- **Verifikasi:** `npm run typecheck`, `npx vitest run` (152/152), `eslint`, dan uji browser lokal membuat `quantum formula x<sup>2</sup> and H<sub>2</sub>O` lewat tombol toolbar editor lalu memeriksa `GET /api/documents/:id/export`, serta uji integrasi lokal T-43/T-44 bersama Trash (restore & permanent delete) dan tab Starred sebagai Alice & Bob.

### 2026-12-05 02:23, Worker-hydrogen-3, alat editor T-51 (Keyboard shortcuts, Paint format, Clear formatting Ctrl+\, Special characters)
- **Dihasilkan AI:** modul `formatPainter.ts`, dialog `SpecialCharactersModal.tsx` tanpa paket eksternal, wiring `Ctrl/⌘ + \` dan audit daftar pintasan `EditorMenus.tsx` terhadap ekstensi TipTap terpasang (`extensions.ts`), tombol `Paint format` di `EditorToolbar.tsx`, serta `tests/editor-tools.test.ts`.
- **Diubah/diperbaiki:** pembacaan mark seleksi pada `captureFormatMarks` menggunakan `doc.nodesBetween(from, to, ...)` alih-alih `$from.marks()` agar seleksi kata terformat setelah teks biasa tidak terbaca kosong; prop tombol toolbar disesuaikan ke `data-active-state` sesuai primitive TipTap UI.
- **Verifikasi:** `npm run typecheck`, `npx vitest run` (21 file, 155/155 tes), `eslint`, dan uji browser lokal sebagai Alice (owner) dan Bob (viewer).

### 2026-12-05 02:30, Worker-hydrogen-3, T-52 (Capitalization, Date, Paragraph Indent, Footnote)
- **Dihasilkan AI:** `textTools.ts` (`transformCase`/`applyCaseTransform` menjaga mark inline, `formatTodayDate`, `insertFootnote` berbasis skema standar `superscript` + `orderedList`), `indent.ts` (`Indent` extension + helper murni `stepIndent`/`clearIndent`), dukungan `data-indent` di `export-docx.ts`, serta kasus uji di `tests/editor-tools.test.ts`.
- **Diubah/diperbaiki:** tiga perbaikan cepat dari verifikasi langsung: (1) urutan argumen `htmlToDocxBuffer(html, title)` di tes awal terbalik, diperbaiki; (2) `insertFootnote` awalnya meninggalkan mark superskrip aktif dan membuat daftar kedua akibat paragraf kosong ekor `trailingNode` TipTap, diperbaiki dengan trailing space bermark `inherited` dan mengabaikan paragraf kosong ekor; (3) duplikasi `B-27` di `EditorMenus.tsx` akibat commit paralel `3d809bf`/`82f4a58` dihapus di `f881e1b`.
- **Verifikasi:** `npm run typecheck` di repo & salinan bersih `git archive HEAD`, `npx vitest run` (22 file, 163/163 tes), `eslint`, dan uji klik browser lokal di `http://localhost:3109`.

### 2026-12-05 02:41, Worker-hydrogen-3, B-22 (upload gambar <= 1 MB) & B-21 (margin per dokumen + print + page_settings JSON)
- **Dihasilkan AI:** migrasi idempoten kolom JSON `documents.page_settings` (Postgres `ADD COLUMN IF NOT EXISTS` & SQLite `PRAGMA table_info`), kontrak `PageSettings` (`marginLeft/Right/Top/Bottom`, `paperSize`, `orientation`), logika merge & validasi di `documents.ts`, sinkronisasi `Ruler.tsx`/`autosave.ts`/`DocumentEditor.tsx`, `@media print` margin variabel CSS di `globals.css`, upload raster `png/jpg/gif/webp <= 1 MB` dengan penolakan SVG di klien (`InsertImageButton.tsx`) & server (`sanitize.ts`/`documents.ts`), plus `tests/page-settings.test.ts` dan perluasan `tests/line-height-image.test.ts`.
- **Diubah/diperbaiki:** `Image` extension di TipTap v3 default `allowBase64: false` sehingga `data:image` akan terbuang saat reload jika tidak diset `Image.configure({ allowBase64: true })`; `autosave.ts` `OverwritePatch` disesuaikan agar `keepMine` tetap cocok tanpa mewajibkan `pageSettings`.
- **Verifikasi:** `npm run typecheck`, `npx vitest run` (23 file, 168/168 tes), `eslint` 12 file, dan uji browser lokal `http://localhost:3109` (tolak `.svg` & `>1 MB`, unggah PNG persisten + ekspor `.md`/`.docx`, margin persisten & terlihat pada viewer tanpa `Ruler`).

### 2026-12-05 02:48, Worker-Hydrogen, T-48 Page setup & deploy 81a789b
- **Dihasilkan AI:** `pageSetup.ts` (`PAPER_SPECS`, `normalizePageSettings`, `pageContainerStyle`, `buildPrintPageCss`, `samePageSettings`), `PageSetupModal.tsx` (dialog `File > Page setup` dengan orientasi, ukuran kertas Letter/A4/Legal, margin dalam inci, dan validasi sinkron dengan schema server), penyesuaian `Ruler.tsx` (`pageWidth`), `autosave.ts`, `DocumentEditor.tsx`, `EditorMenus.tsx`, `globals.css`, serta `tests/page-setup.test.ts` di atas kontrak `page_settings` dari `7d4d60b`.
- **Diubah/diperbaiki:** uji browser E2E lokal menangkap bahwa `<input type="number" step="0.1">` pada `PageSetupModal.tsx` menolak nilai pecahan standar seperti `0.75"` dan `1.25"` lewat validasi HTML5 `stepMismatch` sebelum `onSubmit` terpanggil; diganti menjadi `step="any"`. Selain itu, `header/footer` teks & nomor halaman cetak dipotong agar tidak menyentuh kontrak `types.ts`/`documents.ts` menjelang tenggat 03:05 WIB.
- **Verifikasi:** `npm run typecheck`, `eslint` 7 file, `vitest run` (24 file, 172/172 tes), gerbang arsip bersih `81a789b` + deploy Vercel (`ojt29fb9o`), `smoke-api.sh` live **68/68**, dan E2E klik langsung di `localhost:3112` serta `https://ajaia-collab-docs-six.vercel.app` (A4 Landscape `1123px`, margin `48/72/120/144px`, `@page` print CSS persisten setelah reload, dokumen uji dihapus permanen `204`).

### 2026-12-05 02:56, Worker-hydrogen-3, Komponen Custom Select berbasis Popover (seluruh 13 `<select>`)
- **Dihasilkan AI:** primitive `src/components/tiptap-ui-primitive/select/{select.tsx,index.tsx}` (`@radix-ui/react-popover`, `combobox`/`listbox`/`option`, keyboard nav, type-ahead, portal ke `closest("dialog")`, guard `:disabled`, `restoreFocusOnSelect`) serta penggantian seluruh `<select>` di `DocumentList.tsx`, `ShareDialog.tsx`, `GeneralAccess.tsx`, `LineHeightButton.tsx`, `EditorToolbar.tsx`, dan `PageSetupModal.tsx`.
- **Diubah/diperbaiki:** `Modal` di `ui.tsx` memakai `<dialog>.showModal()` (top layer browser), jadi `PopoverPrimitive.Portal` harus menargetkan `triggerRef.current?.closest("dialog")` agar dropdown di `ShareDialog` dan `PageSetupModal` tidak tertutup top layer; selain itu `SelectProps` ditambah `id` agar `<label htmlFor="page-setup-paper">` tetap terhubung, dan `EditorToolbar` memakai `restoreFocusOnSelect={false}` agar kursor ketik editor tidak hilang saat memilih style/font.
- **Verifikasi:** `rg -n "<select" src/` (0 sisa), `npm run typecheck`, `npx vitest run` (24 file, 172/172 tes), `eslint` 8 file, dan uji klik/keyboard browser lokal `http://localhost:3109` sebagai Alice (owner) dan Bob (viewer) + tangkapan `Ajaia-Obsidian/03-Deliverables/screens/select-after.png`; lebar 390 px belum teruji langsung (hanya guard CSS `max-w-[calc(100vw-16px)]`).

<!-- entri berikutnya di atas baris ini -->

## Ringkasan untuk AI note (diisi menjelang akhir)

- **Tempat AI paling mempercepat:** (isi)
- **Yang diubah atau ditolak (contoh konkret):** (isi)
- **Cara verifikasi:** tes otomatis (apa), klik langsung di URL live, review diff manual, (isi)
- **Hal yang AI salah atau hampir salah:** (isi, spesifik)
