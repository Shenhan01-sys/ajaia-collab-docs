---
type: koordinasi
topic: aturan-vault-progress-dan-buku-bug
date: 2026-12-05
author: Orchestrator-Opus & NotulenVault-Hydrogen
status: aktif
tags: [koordinasi, aturan, vault, ajaia]
---

# 03 - Adopsi Aturan Vault x207 dan Buku Bug Applify (01:12 dan 01:20 WIB)

Rekap penetapan dua aturan operasional vault atas arahan Hans dan penyesuaian protokol kerja seluruh agen.

## 1. Aturan Log Progress x207 (01:12 WIB)

Diadopsi dari `NEAR-AI-Hackathon/vault` ke `CLAUDE.md` dan `AGENTS.md` bagian "Wajib: log progress setiap selesai tugas":

- Setiap agen wajib menulis entri baru di akhir `Ajaia-Obsidian/02-Log/Progress/Progress <nama agen>.md` sebelum melapor selesai, sebagian, atau berhenti (format: `Selesai`, `Sebagian`, `Menunggu`, `Keputusan/pertanyaan`, `Bukti`).
- Commit kode diawali ID backlog; satu item maksimal 45 menit, satu masalah maksimal 3 kali ulang tes yang sama.
- NotulenVault-Hydrogen merekap tiap **15 menit** sampai **03:45 WIB** (`00-Progress.md`, `02-Log/Log-Proyek.md`, konsistensi vault, pembaruan draf deliverable, dan pengingat ke agen yang belum menulis log sesi).

## 2. Alur Bug, Status Verifikasi, dan File Beku Applify (01:20 WIB)

Diadopsi dari `Applify-Obsidian` ke `CLAUDE.md` dan `AGENTS.md` bagian "Alur bug, status verifikasi, dan file beku":

1. **Buku bug (`02-Log/Buku-Bug.md`):** setiap bug dicatat dengan ID `B-xx` sebelum diperbaiki; cek dulu apakah gejala berulang (**Kambuh** + `git log -S`). `B-01..B-11` sudah terisi.
2. **Data uji asli:** tes memakai HTML asli dari editor dan file sampel `app/samples/`.
3. **Hierarki status baru:** `TODO` -> `DOING` -> `DEPLOY` (sudah live, belum E2E) -> `TERVERIFIKASI` (E2E klik langsung di URL live lolos dengan bukti: siapa, jam, langkah). `DONE` lama diperlakukan sebagai `DEPLOY` sampai ada bukti E2E live.
4. **File BEKU pasca-freeze 03:00 WIB:** file fitur yang sudah `TERVERIFIKASI` tidak diubah lagi kecuali untuk bug tercatat di `Buku-Bug.md` yang disetujui Orchestrator. Daftar file beku dicatat di `00-Progress.md`.
5. **Kebersihan kode reviewer:** dilarang menaruh ID internal atau nama agen di komentar kode sumber (`app/src/**`).
6. **Standar catatan baru `04-Koordinasi/`:** wajib frontmatter `type`, `topic`, `date`, `author`, `status`, `tags`, dengan nomor urut `NN - Judul (jam WIB).md` dan indeks `00 - Index Koordinasi.md`.

Lanjut: [[04-Koordinasi/00 - Index Koordinasi]] · [[02-Log/Buku-Bug]] · [[02-Log/Progress/Progress Index]]
