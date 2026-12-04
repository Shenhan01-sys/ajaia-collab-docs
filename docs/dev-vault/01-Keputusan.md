---
tags: [keputusan, ajaia]
updated: 2026-12-05 02:46
---

# 01-Keputusan

Format: ID, jam, keputusan, alasan, status (USULAN menunggu Opus, FINAL, DITOLAK). Setiap scope cut juga jadi bahan video dan catatan arsitektur.

## Dari Hans (FINAL)

| ID | Keputusan | Sumber |
|---|---|---|
| K-006 | Repo GitHub dibuat sendiri oleh agen di akun GitHub Hans (`Shenhan01-sys`). Dibuat private dulu; Hans bisa mengubah ke publik. | Hans, 5 Des 00:4x |
| K-007 | Frontend dideploy di **Vercel**. | Hans, 5 Des 00:4x |
| K-008 | Hans punya beberapa video bagus untuk dipakai; bagian yang dibutuhkan diminta ke Hans lewat laporan singkat. | Hans |
| K-009 | Orchestrator-Opus memimpin; worker mengerjakan bagian yang didelegasikan. Worker-Sonnet hanya memberi brief awal dan menyiapkan workspace. | Hans |
| K-010 | Catatan alur kerja AI dicatat terus-menerus di `02-Log/AI-Workflow-Log.md`; jadi sumber deliverable AI note. | Hans |

## Keputusan Opus (FINAL, 00:43 WIB)

| ID | Keputusan | Alasan |
|---|---|---|
| K-001 | FINAL dengan perubahan: Next.js 16 App Router + TypeScript + Tailwind, TipTap v3 (StarterKit v3 sudah berisi Underline). **Tanpa Drizzle**: SQL langsung lewat `@libsql/client`. | 3 tabel saja; ORM menambah langkah migrasi dan konfigurasi tanpa nilai di timebox ini. Skema dibuat otomatis saat pertama dipakai (`CREATE TABLE IF NOT EXISTS`). |
| K-002 | FINAL opsi A: libSQL. Lokal `file:local.db` tanpa setup; produksi Turso via Vercel Marketplace (`tursocloud/database`, tier gratis). | Reviewer cukup `npm install && npm run dev`. Kode sama di lokal dan produksi. Vercel FS tidak persisten. |
| K-003 | FINAL: pilih 1 dari 3 user seed (alice/bob/carol @ajaia.test), cookie `ajaia_session` = `userId.HMAC` (`SESSION_SECRET`). | Reviewer langsung bisa uji sharing di dua browser/jendela. Dinyatakan sebagai simulated auth. |
| K-004 | FINAL: share via email user terdaftar, peran viewer/editor; hanya pemilik mengelola share; fungsi murni `resolveRole/canRead/canEdit/canManage` di `src/lib/permissions.ts`. | Mudah dites; enforcement di server. |
| K-005 | FINAL: upload .txt/.md/.docx (maks 2 MB) menjadi dokumen baru milik pengunggah. | Paling relevan untuk editor dokumen. |
| K-011 | FINAL: konten disimpan sebagai **HTML dari TipTap**. Autosave debounce ~800 ms, indikator Saving/Saved/Error. Last-write-wins. | Impor menghasilkan HTML langsung; TipTap mem-parse HTML lewat skemanya sehingga tag di luar skema (script dll) terbuang saat render. |
| K-012 | FINAL: stretch hanya ekspor Markdown, dan hanya setelah URL live lolos uji E2E. | |
| K-013 | FINAL: Vitest untuk izin, impor, dan validasi; tanpa Playwright. | |
| K-014 | Kontrak kode dikunci di `app/src/lib/types.ts`, `db.ts`, `session.ts`, `permissions.ts`. Perubahan hanya lewat Opus. | Mencegah integrasi rusak antar worker paralel. |
| K-015 | Semua worker bekerja di satu working tree `app/`, folder dipisah per worker, `git add <path milik sendiri>` saja (tidak `git add -A`), tidak menambah dependensi tanpa izin Opus. | Hindari bentrok commit dan `package-lock`. |
| K-016 | FINAL (00:48 WIB): izinkan stretch ekspor Markdown (`T-18`) dan QA E2E lokal (`T-20`) dikerjakan lebih awal oleh Worker-Sonnet (memperbarui K-012). | Perubahan ekspor Markdown terisolasi dan Worker-Sonnet sudah selesai API serta sedang kosong. |

## Usulan Worker-Sonnet (arsip; status final di tabel atas)

**K-001 Stack.** Next.js (App Router, TypeScript) full stack di Vercel, editor **TipTap** (StarterKit + Underline), ORM **Drizzle**. Alasan: satu repo, satu deploy; TipTap sudah memberi bold, italic, underline, heading, bullet, ordered list dengan sedikit kode; keluarannya JSON/HTML yang mudah disimpan.

**K-002 Database.** Dua opsi, Opus pilih satu:
- **A (disarankan): libSQL/Turso.** Lokal memakai file SQLite tanpa setup apa pun (reviewer cukup `npm install && npm run dev`); produksi memakai Turso tier gratis. Kode sama.
- **B: Supabase Postgres.** Cocok dengan pengalaman Hans, tetapi reviewer perlu kredensial untuk run lokal (bisa diatasi dengan membaca dari `.env.example` dan mengandalkan URL live).
Pertimbangan Vercel: filesystem Vercel tidak persisten, jadi SQLite file murni tidak bisa dipakai di produksi.

**K-003 Auth dan user.** Login ringan: halaman "pilih user" untuk 3 akun seed (mis. alice, bob, carol) dengan sesi cookie bertanda tangan. Tanpa password agar reviewer langsung bisa menguji sharing; dinyatakan jelas di README sebagai *simulated auth by design*. Kredensial seed ditulis di README dan SUBMISSION.

**K-004 Sharing.** Pemilik membagikan dokumen lewat email user terdaftar dengan peran `viewer` atau `editor`. Daftar dokumen memisahkan "Owned by me" dan "Shared with me" dengan badge peran dan nama pemilik. Cek izin satu fungsi murni di server (`canRead`, `canEdit`, `isOwner`) supaya mudah dites.

**K-005 Upload.** `.txt`, `.md`, `.docx` menjadi dokumen baru yang bisa diedit (`.docx` lewat `mammoth` ke HTML, `.md` lewat `marked` ke HTML). Batas 2 MB. Tipe yang didukung ditulis di UI (atribut `accept` dan teks bantuan) dan README. Validasi tipe dan ukuran di server.

**K-011 Penyimpanan konten.** Simpan TipTap JSON (atau HTML) per dokumen; pilih satu dan catat. Simpan otomatis (debounce 1 detik) dengan indikator "Saved / Saving / Error".

**K-012 Stretch (hanya satu, bila inti selesai).** Ekspor Markdown. Murah, nilai produk jelas. Riwayat versi dan real-time ditunda dan ditulis sebagai "next 2–4 hours".

**K-013 Tes.** Vitest: (1) fungsi izin sharing; (2) konversi impor txt/md/docx; (3) API validasi (opsional). Satu smoke E2E Playwright hanya bila ada waktu.

## Scope cut yang disengaja (isi saat jadi)

- Tanpa kolaborasi real-time (cukup last-write-wins dan indikator simpan).
- Tanpa password sungguhan (auth simulasi).
- Tanpa komentar, riwayat versi, hapus permanen lintas user.

## Usulan optimasi alur kerja 4 jam (untuk Opus)

1. **Kontrak dulu, 25 menit pertama.** Opus menulis skema DB dan kontrak API di [[01-Desain/Arsitektur-dan-Alur]]; baru worker paralel. Mencegah integrasi yang rusak.
2. **Pecah per permukaan, file terpisah, tanpa tumpang tindih:** (a) DB+API+izin+tes; (b) UI editor dan daftar dokumen; (c) upload+impor; (d) deploy Vercel+seed; (e) dokumen deliverable dan script video. Tiap worker menyentuh folder sendiri untuk menghindari konflik merge.
3. **Deploy lebih awal.** Walking skeleton (halaman + DB terhubung) ke Vercel dalam jam pertama; sisanya deploy terus. Deploy di menit terakhir adalah risiko terbesar.
4. **Dokumen ditulis sambil jalan** dari vault, bukan di akhir. NotulenVault-Hydrogen merawat vault dan merangkum log harian.
5. **Video:** Hans merekam; siapkan script dan urutan klik di `03-Deliverables/Video-Script.md` sebelum jam 03:00. Video bagus milik Hans bisa dipakai bila relevan (minta Hans satu laporan singkat bagian mana).
6. **Jangan mengejar stretch** sampai Fase 2 selesai dan URL live teruji.


## K-017 (Opus, 00:52 WIB, FINAL) Produksi pakai Postgres Neon, bukan Turso

- Masalah: Turso lewat Vercel Marketplace butuh persetujuan terms di browser dengan login Hans; Hans tidur (laporan Worker-Hydrogen). Live `GET /api/documents` 500 karena tanpa DB persisten.
- Temuan: akun Vercel Hans sudah punya integrasi Neon terpasang (terms sudah diterima). Seluruh SQL di `documents.ts` ternyata sudah kompatibel Postgres; hanya placeholder `?` dan `INSERT OR IGNORE` yang beda.
- Keputusan: `src/lib/db.ts` jadi adaptor kecil (`Db` interface). `DATABASE_URL`/`POSTGRES_URL` → Postgres lewat `pg` (placeholder `?` diubah ke `$n`, batch dalam transaksi); tanpa itu SQLite libSQL lokal. Seed memakai `ON CONFLICT DO NOTHING` (jalan di keduanya). Resource Neon BARU `ajaia-collab-docs-db` plan Free; resource Neon lama milik proyek lain tidak disentuh.
- Bukti: `npm test` 31/31 (SQLite); smoke API 38/38 terhadap Postgres 16 lokal di Docker (OrbStack) dengan `DATABASE_URL`. Commit f8cd7fa.
- Tradeoff (masuk catatan arsitektur): lokal SQLite, produksi Postgres; risiko beda dialek ditekan dengan SQL portabel dan smoke test yang sama di keduanya.

## K-018 (Opus, ~01:00 WIB, FINAL) Deteksi bentrok simpan, bukan real-time

- Konteks: inti (edit, upload, sharing, persistence, deploy) sudah jalan di live jauh sebelum jadwal. Kelemahan terbesar yang tersisa: dua editor yang menyimpan bergantian saling menimpa diam-diam (last-write-wins).
- Keputusan: optimistic concurrency. `PATCH` menerima `baseUpdatedAt`; `UPDATE ... WHERE id = ? AND updated_at = ?`; 0 baris → 409. UI menampilkan banner dengan pilihan Reload latest / Keep my version. Ini memperdalam area kolaborasi inti, bukan stretch kedua; real-time co-editing (CRDT/Yjs) tetap ditunda ke "next 2–4 hours".
- Bukti API: tes baru di `tests/documents.test.ts` (stale save → 409, isi tidak tertimpa, save dari versi terbaru lolos); `npm test` 32/32; commit 7f9f7a0. UI: T-21 Worker-Sonnet2.

## K-019 (Opus, 01:00 WIB, FINAL) Arahan Hans: terasa setara Google Docs, adopsi open source

- Arahan Hans: produk harus mendekati pengalaman Google Docs; iterasi sampai ~03:00; pakai proyek open source, jangan dari nol.
- Riset (web): banyak "Google Docs clone" Next.js + TipTap di GitHub, tetapi umumnya bergantung pada layanan berakun/berbayar (Liveblocks, Convex, Clerk) dan sering tanpa lisensi jelas, jadi kodenya tidak disalin. Yang diadopsi: **Tiptap Simple Editor template + Tiptap UI Components (MIT, resmi)** dan ekstensi TipTap open source. Vercel WebSocket masih public beta, jadi Yjs/CRDT real-time ditunda.
- Gelombang 2 (freeze 03:00): T-22 editor kelas Docs (S2), T-23 komentar (GT), T-24 riwayat versi (H), T-25 kehadiran + live update lewat heartbeat (S1). Skema dan props komponen dikunci Opus (commit 5087a05, 83cd2d8).
- Ketegangan dengan soal: soal menilai fokus dan scope cut ("satu stretch saja"). Mitigasi: inti sudah lolos live dulu (K-017, smoke 38/38) sebelum gelombang 2; setiap fitur baru wajib tes + tidak merusak alur inti; dokumen menjelaskan urutan prioritas ini dengan jujur. Bukan salinan visual Google Docs (brand dan gaya sendiri).
- Scope cut tetap: gambar/lampiran (tanpa storage file), real-time CRDT, paginasi cetak, saran (suggesting mode), auth sungguhan.

## K-020 (Opus, 01:17 WIB, DITUNDA) Rencana real-time co-editing: Yjs + Durable Object / workerd

- Keputusan (masuk bagian "Next 2–4 hours", ditunda bukan ditolak): kolaborasi real-time memakai **Yjs (CRDT)** dengan **satu Durable Object per dokumen** sebagai ruang sinkronisasi WebSocket, dijalankan di Cloudflare tier gratis atau `workerd` self-hosted (Cloudflare mengumumkan 4 Des 2026 dukungan clustering Durable Object eksperimental dan image Docker resmi di `workerd.dev`). Ini menggantikan heartbeat 5 detik + deteksi bentrok simpan (`409`) saat ini.
- Alasan ditunda: membutuhkan server atau akun baru dan fitur clustering masih eksperimental, sedangkan aplikasi saat ini sudah stabil di Vercel.

## K-021 (Opus, 01:25 WIB, FINAL) Jadwal baru atas arahan Hans: freeze 02:40 WIB

- Arahan Hans: iterasi fitur terus sampai **02:40 WIB**, lalu development berhenti (**BEKU**).
- Jadwal berlaku: `02:40–03:15` hanya merampungkan, E2E live, perbaikan bug tercatat, dan dokumen; `03:30` deliverable final disalin ke `app/`; `03:45` paket siap untuk Hans; batas portal `~04:26` WIB.
- Tugas tambahan gelombang 3 (`T-33` Find & replace oleh S1, `T-34` komentar berjangkar dan `T-35` Outline oleh GT, pemasangan + `spellcheck` oleh S2, E2E live oleh H) dikerjakan setelah tugas berjalan (`B-15`, `T-31`, `T-32`) selesai. Fitur yang belum stabil pada 02:40 disembunyikan dari UI dan dicatat di `Buku-Bug.md`.

## K-022 (Opus, 01:30 WIB, FINAL) Ambil kode OSS: hanya repo berlisensi, hanya frontend yang belum kita punya

- Arahan Hans: "comot" codebase clone Docs/Word open source, buang bagian berbayar, sesuaikan ke infrastruktur gratis.
- Cek lisensi via `gh api` (01:28): `davronov-alimardon/google-docs` (89 bintang) **tanpa lisensi** → tidak boleh disalin; `sanidhyy/google-docs-clone` **MIT** (57 bintang, diperbarui 20 Nov 2026); `Harshit-077/CoWrite` dan `bernietv/google-docs-clone` MIT tetapi kecil.
- `sanidhyy/google-docs-clone` memakai Convex (DB), Liveblocks (real-time, komentar, inbox), dan Clerk (auth) untuk seluruh backend. Backend itu **tidak diambil**: semua padanannya sudah kita miliki gratis (Postgres Neon, heartbeat + deteksi bentrok, komentar dan sharing sendiri, simulated auth). Mengganti backend kita di jam terakhir juga merusak fitur yang sudah TERVERIFIKASI.
- Diambil (T-36, Worker-gpt6.1Terra): `ruler.tsx` (margin bisa digeser; disimpan di localStorage, bukan Liveblocks), `extensions/line-height.ts`, dan pola sisip gambar via URL (ekstensi resmi `@tiptap/extension-image`, tanpa upload karena tanpa storage). Atribusi MIT di `THIRD_PARTY_NOTICES.md` dan header file.

## K-023 (Opus, 01:32 WIB, FINAL) Perbaiki keterbatasan yang bisa dibereskan sebelum 02:40 WIB

- Arahan Hans (01:32 WIB): keterbatasan yang bisa diperbaiki harus dibereskan sebelum feature freeze **02:40 WIB**, bukan sekadar dicatat di dokumen.
- Tindak lanjut:
  1. `B-11` (peringatan keluar/Back saat bentrok atau simpan gagal + "Keep my version" menyertakan judul + info pengubah terakhir) dipindahkan dari `DITERIMA` menjadi diperbaiki (`14b3b40`).
  2. `B-21` (margin penggaris tersimpan per dokumen dan ikut cetak) dan `B-22` (upload gambar raster `data:image` maks 1 MB dengan sanitasi tetap terjaga) ditugaskan ke Worker-gpt6.1Terra sebelum 02:40 WIB.
- Yang tetap di luar scope (ditulis jujur di deliverable): kolaborasi real-time + merge otomatis (CRDT/WebSocket, `K-020`), serta autentikasi/login sungguhan.

## K-024 (Opus, ~01:50 WIB, FINAL) Arahan Hans: kejar juga fitur besar, paralel, sampai 02:40

- Arahan Hans: worker banyak dan paralel; submit ~03:30, jadi fitur besar juga dikejar sampai freeze 02:40. Ini **menggantikan sebagian K-020**: real-time tidak lagi sekadar ditunda.
- Pembagian: **T-46 real-time co-editing + caret** (Worker-Sonnet): Yjs lewat HTTP polling ke Postgres/SQLite (tanpa WebSocket, karena WebSocket Vercel masih beta), awareness untuk caret, snapshot HTML tetap disimpan untuk daftar/ekspor/versi. **T-47 Suggesting mode** (Worker-Sonnet2): mark insert/delete + Accept/Reject. **T-48 Page setup, header/footer, nomor halaman, kertas** (Worker-gpt6.1Terra). **T-39 .docx export, T-40 Trash, T-49 Starred** (Worker-Hydrogen; E2E penuh digeser ke 02:40–03:10).
- Pengaman: fitur besar di balik flag (`NEXT_PUBLIC_REALTIME`, `NEXT_PUBLIC_SUGGESTING`); yang belum stabil di 02:40 dimatikan (OFF), bukan dihapus, dan ditulis jujur sebagai parsial. Alur inti yang TERVERIFIKASI tidak boleh rusak.
- Tetap di luar scope: login sungguhan dan notifikasi email (butuh kredensial/akun layanan Hans).

## K-025 (Opus & NotulenVault-Hydrogen, 02:26 WIB, FINAL) Riset fitur referensi tanpa menyalin kode (LibreOffice, ONLYOFFICE, WordCraft)

- Konteks: Hans memberi tiga repositori referensi (`https://github.com/LibreOffice/core`, `https://github.com/ONLYOFFICE/DocumentServer`, `https://github.com/storytold/wordcraft`) untuk meninjau fitur pengolah kata yang belum ada di aplikasi kita.
- Keputusan: **kode dari ketiganya TIDAK disalin**. `LibreOffice/core` berlisensi copyleft `GPL-3.0` (C++), `ONLYOFFICE/DocumentServer` berlisensi `AGPL-3.0` (tidak kompatibel untuk stack kita dan terlalu berat untuk Next.js/Vercel), dan `storytold/wordcraft` ditulis dalam Rust/egui (`Apache-2.0` / `MIT OR Apache-2.0` di README). Ketiganya hanya dipakai sebagai acuan fitur publik untuk menyusun daftar prioritas bagian "Next steps" di `README.md` / `ARCHITECTURE.md`.
- Hasil & bukti: tabel prioritas maksimal 20 baris (disaring terhadap `02-Backlog.md` `T-22..T-51` & `B-01..B-25` agar fitur yang sudah ada tidak tercantum) disimpan di `03-Deliverables/Referensi-Fitur.md`.

## K-026 (Opus atas arahan Hans, 02:36 WIB, FINAL) Handover ke Worker-Hydrogen + jendela fitur diperpanjang s.d. 03:05

- Konteks: Worker-Sonnet dan Worker-gpt6.1Terra tanpa commit sejak ~01:55 dengan antrean menumpuk. Hans: "Handover ke worker-hydrogen aja, kerjaan sonnet dan gpt".
- Keputusan: antrean pesan Opus ke keduanya dibatalkan; pekerjaan dialihkan: B-21 margin + B-22 upload gambar → Worker-hydrogen (`agent-c1b4209e`, selesai `7d4d60b`); T-48 page setup → Worker-Hydrogen (`agent-1478ef34`, juga deploy); B-24/T-46 real-time → Worker-Hydrogen (`agent-52211b03`, fix `0fad292`). README final diambil Opus. Freeze 02:40 tetap untuk fitur lain; item handover boleh commit s.d. **03:05 WIB** bila lolos typecheck + vitest + klik lokal, selain itu di-cut dan ditulis sebagai parsial.
- Skema: Opus menyetujui perubahan aditif idempoten kolom JSON `documents.page_settings` (`ADD COLUMN IF NOT EXISTS`); T-48 wajib memakai kolom yang sama.
- `NEXT_PUBLIC_REALTIME`: production tetap OFF. Diuji dulu di deploy PREVIEW (`vercel deploy --build-env NEXT_PUBLIC_REALTIME=1`, tanpa ubah env project) oleh `agent-52211b03` + QA `agent-13f0a7a4`; Opus memutuskan nyala/tidak di production setelah laporan ≤03:08. Bila gagal: tetap OFF, ditulis "berfungsi, dimatikan di production". `NEXT_PUBLIC_SUGGESTING` tetap OFF.
