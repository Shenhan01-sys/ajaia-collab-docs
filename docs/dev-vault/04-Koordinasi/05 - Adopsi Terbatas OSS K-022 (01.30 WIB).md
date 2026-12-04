---
type: koordinasi
topic: adopsi-terbatas-oss-k022
date: 2026-12-05
author: Orchestrator-Opus & NotulenVault-Hydrogen
status: berjalan
tags: [koordinasi, oss, k-022, ajaia]
---

# 05 - Adopsi Terbatas OSS K-022 (01:30 WIB)

Rekap keputusan `K-022` ([[01-Keputusan]]) atas arahan Hans untuk memanfaatkan kode open source secara selektif tanpa backend berbayar atau berakun.

## 1. Evaluasi Lisensi dan Keputusan

- `davronov-alimardon/google-docs` (89 bintang): **ditolak** (tanpa lisensi).
- `sanidhyy/google-docs-clone` (57 bintang, MIT, diperbarui 20 Nov 2026): backend Convex, Liveblocks, dan Clerk **ditolak** (padanan gratis sudah ada di Postgres Neon, heartbeat + 409, komentar/sharing, dan simulated auth).
- Yang diambil sebagai **T-36** (pemilik: `Worker-gpt6.1Terra`, uji/integrasi lanjutan: `Worker-Sonnet2`):
  1. `ruler.tsx` (margin ruler disimpan di `localStorage`, bukan Liveblocks).
  2. `extensions/line-height.ts` (line-height).
  3. Pola sisip gambar via URL memakai `@tiptap/extension-image` resmi (tanpa file upload karena tanpa object storage).
- Atribusi MIT wajib dicatat di `app/THIRD_PARTY_NOTICES.md` dan header file terkait.

Lanjut: [[04-Koordinasi/00 - Index Koordinasi]] · [[00-Progress]] · [[02-Backlog]] · [[01-Keputusan]]
