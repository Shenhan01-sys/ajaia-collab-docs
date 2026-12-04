---
type: koordinasi
topic: gelombang-1-kontrak-dan-build-inti
date: 2026-12-05
author: Orchestrator-Opus & NotulenVault-Hydrogen
status: selesai
tags: [koordinasi, gelombang-1, ajaia]
---

# 01 - Gelombang 1: Kontrak dan Build Inti (00:45 WIB)

Rekap delegasi gelombang 1 setelah kontrak arsitektur dan tipe inti dikunci pada 00:43–00:46 WIB (K-001..K-017).

## 1. Pembagian Tugas dan Pemilik

| ID | Tugas | Pemilik | Ruang lingkup |
|---|---|---|---|
| T-01..T-03 | Stack, kontrak, skeleton Next.js 16, seed, sesi HMAC | Orchestrator-Opus | `src/lib/{types,db,session,permissions}.ts`, `next.config.ts` |
| T-04, T-07a, T-09 (API), T-18, T-20 | Data access dokumen & sharing, route API, ekspor `.md`, QA E2E live | Worker-Sonnet | `src/lib/{documents,http,export}.ts`, `src/app/api/**`, `scripts/smoke-api.sh` |
| T-05, T-06, T-07b, T-08b, T-09 (UI) | Pilih user, daftar Owned/Shared, editor TipTap, Share dialog, Upload UI, halaman error | Worker-Sonnet2 | `src/app/page.tsx`, `src/app/documents/**`, `src/components/**` |
| T-08a, T-10 | Impor `.txt`/`.md`/`.docx` + `POST /api/import` + tes Vitest | Worker-gpt6.1Terra | `src/lib/import.ts`, `src/app/api/import/route.ts`, `tests/**` |
| T-11, T-15 (screenshot) | Project Vercel, DB produksi, env, deploy & screenshot live | Worker-Hydrogen | Vercel (`ajaia-collab-docs`), Neon `ajaia-collab-docs-db`, `03-Deliverables/screens/` |
| T-12..T-16 | Log AI, draf deliverable Inggris, script video, perawatan vault | NotulenVault-Hydrogen | `02-Log/AI-Workflow-Log.md`, `03-Deliverables/*.md`, `00-Progress.md` |

## 2. Kontrak Terkunci

- Kontrak API 12 endpoint (`Arsitektur-dan-Alur.md` bagian 3a) dan tipe di `src/lib/types.ts` (hanya diubah Opus).
- Izin murni `resolveRole`, `canRead`, `canEdit`, `canManage` di `src/lib/permissions.ts`; dokumen tanpa akses dijawab `404` agar tidak membocorkan ID.
- Satu working tree `app/`: commit per path milik sendiri (`git add <file>`), tanpa `git pull`/`stash`/`reset`, `NEXT_DIST_DIR` per agen.

## 3. Pivot Produksi dan Hasil Terverifikasi

- **Pivot K-017 (00:52 WIB):** Turso Marketplace meminta persetujuan terms di browser saat Hans tidur. Opus mengganti target produksi ke Neon Postgres (`ajaia-collab-docs-db`, Free, `sin1`, `auth=false`) lewat adaptor SQLite/Postgres di `src/lib/db.ts` (`f8cd7fa`).
- **Hasil akhir gelombang 1:**
  - API & impor: `38/38` `smoke-api.sh` lolos di SQLite, Postgres 16 Docker, dan URL live (`https://ajaia-collab-docs-six.vercel.app`); `31/31` Vitest lolos (`233019d`, `f8cd7fa`).
  - UI & E2E live: lolos QA klik langsung di live dan build lokal (`T-20`, `01..03-*.png`, `live-*.png`), dengan catatan minor `B-06..B-08` (diteruskan ke gelombang 2) dan `B-09` (ekspor checklist, masih TODO).

Lanjut: [[04-Koordinasi/00 - Index Koordinasi]] · [[04-Koordinasi/02 - Gelombang 2 Kolaborasi Kelas Google Docs (01.00 WIB)]]
