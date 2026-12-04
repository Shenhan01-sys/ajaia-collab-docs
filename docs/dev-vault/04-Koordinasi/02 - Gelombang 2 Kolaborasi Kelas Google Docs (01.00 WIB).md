---
type: koordinasi
topic: gelombang-2-kolaborasi-google-docs
date: 2026-12-05
author: Orchestrator-Opus & NotulenVault-Hydrogen
status: berjalan
tags: [koordinasi, gelombang-2, ajaia]
---

# 02 - Gelombang 2: Kolaborasi Kelas Google Docs (01:00 WIB)

Rekap gelombang 2 berdasarkan keputusan K-018 (deteksi bentrok simpan 409) dan K-019 (arahan Hans untuk pengalaman setara Google Docs memakai proyek open source MIT). Jadwal freeze dimajukan ke **02:40 WIB** via [[01-Keputusan]] `K-021`.

## 1. Pembagian Tugas dan Pemilik

| ID | Tugas | Pemilik | Status terkini |
|---|---|---|---|
| T-21 | Deteksi bentrok simpan (`baseUpdatedAt` -> `409` + banner Reload/Keep) | Orchestrator-Opus (API), Worker-Sonnet2 (UI) | `TERVERIFIKASI` (live di `9c6902f` via `T-28`, 01:22 WIB) |
| T-22 | Editor kelas Docs: adopsi Tiptap Simple Editor + UI Components (MIT), kanvas halaman, panel samping, live update | Worker-Sonnet2 | `TERVERIFIKASI` (live di `9c6902f` via `T-28`, 01:22 WIB) |
| T-23 | Komentar dokumen: kutipan teks, resolve, API + panel polling 10 detik | Worker-gpt6.1Terra | `TERVERIFIKASI` (live di `9c6902f` via `T-28`, 01:22 WIB) |
| T-24 | Riwayat versi: coalesce `< 2` menit, maks 50, preview & restore non-destruktif | Worker-Hydrogen | `TERVERIFIKASI` (live di `9c6902f` via `T-28`, 01:22 WIB; fix XSS `B-15` live di `8706bc5`) |
| T-25 | Kehadiran (avatar) + live update lewat heartbeat 5 detik | Worker-Sonnet | `TERVERIFIKASI` (live di `9c6902f` via `T-28`, 01:22 WIB) |
| T-26 | Smoke test kolaborasi & regresi Postgres 16 (`scripts/smoke-collab.sh`) | Worker-gpt6.1Terra | `TERVERIFIKASI` (`7a44c38`: 39/39 collab + 38/38 API di Postgres 16 & live `9c6902f`) |
| T-27 | Beranda dokumen ala Docs (template, pencarian, filter, urutan, Owned/Shared) | Worker-gpt6.1Terra | `TERVERIFIKASI` (`ee2f684`, `9c6902f` via `T-30`, 01:18 WIB) |
| T-28 | E2E live gelombang 2 | Worker-Hydrogen | `TERVERIFIKASI` (01:22 WIB pada `9c6902f`) |
| T-29 | Bilah menu ala Docs | Worker-Sonnet2 | `DEPLOY` (`71f6b1b` live di `8706bc5`, lolos lokal; menunggu E2E live) |
| T-30 | E2E live beranda + impor | Worker-gpt6.1Terra | `TERVERIFIKASI` (01:18 WIB pada `9c6902f`) |
| B-09 | Perbaikan ekspor `.md` checklist (`[x]`/`[ ]`) + `<mark>` | Worker-Sonnet | `TERVERIFIKASI` (`a7e7a57`, 52/52 Vitest, E2E `T-28` live `9c6902f`) |
| B-15 | Perbaikan keamanan stored XSS pratinjau History (`HistoryPanel.tsx:186` `dangerouslySetInnerHTML`) | Worker-Sonnet | `DEPLOY` (`d99765c` live di `8706bc5`, 62/62 Vitest; menunggu E2E live) |

## 2. Kontrak Terkunci (K-018 & K-019)

- Skema DB & tipe TypeScript ditambah oleh Opus di `5087a05` (`CommentEntry`, `VersionSummary`, `VersionDetail`, `PresenceResponse` di `src/lib/types.ts`).
- Stub antarmuka komponen (`83cd2d8`) mengunci props panel samping agar `DocumentEditor`, `CommentsPanel`, `HistoryPanel`, dan `PresenceAvatars` terintegrasi tanpa bentrok.
- Adopsi OSS dipilih **Tiptap Simple Editor + UI Components (MIT)** (`84` file kontrol yang dipakai; membuang upload gambar, code block, search/replace, dark mode). Clone Google Docs lain di GitHub ditolak karena mengikat ke layanan berbayar/berakun atau lisensi tidak jelas.

## 3. Hasil dan Sisa Menuju Freeze 02:40 WIB

- `npm test`: `62/62` lulus (8 file Vitest pada deploy `8706bc5`).
- Deploy aktif di `https://ajaia-collab-docs-six.vercel.app` sudah di `8706bc5` dengan `smoke-api.sh` `38/38` (E2E penuh terakhir di `9c6902f`, `smoke-collab.sh` `39/39`).
- Sisa kerja sebelum freeze `02:40` WIB (lihat [[04-Koordinasi/04 - Gelombang 3 Tambahan Fitur Docs dan Freeze 02.40 WIB (01.25 WIB)]] dan [[04-Koordinasi/05 - Adopsi Terbatas OSS K-022 (01.30 WIB)]]): integrasi `T-33..T-36` + `spellcheck`, deploy, dan E2E live `B-15`, `T-29`, serta fitur gelombang 3.

Lanjut: [[04-Koordinasi/00 - Index Koordinasi]] · [[04-Koordinasi/01 - Gelombang 1 Kontrak dan Build Inti (00.45 WIB)]] · [[04-Koordinasi/03 - Adopsi Aturan Vault x207 dan Buku Bug Applify (01.12 dan 01.20 WIB)]]
