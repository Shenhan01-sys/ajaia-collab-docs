---
type: koordinasi
topic: gelombang-4-fitur-besar-paralel-k024
date: 2026-12-05
author: Orchestrator-Opus & NotulenVault-Hydrogen
status: pasca-freeze
tags: [koordinasi, gelombang-4, k-024, freeze-0240, ajaia]
---

# 06 - Gelombang 4: Fitur Besar Paralel K-024 (01.50 WIB)

Rekap pembagian gelombang 4 atas arahan Hans (`~01:50 WIB`, [[01-Keputusan]] `K-024`): karena worker berjalan paralel dan waktu menuju target submit `~03:30 WIB` masih memungkinkan, fitur besar Docs dikejar secara paralel hingga **feature freeze 02:40 WIB**.

## 1. Aturan Pengaman Gelombang 4

- Fitur besar ditaruh **di balik feature flag** (`NEXT_PUBLIC_REALTIME`, `NEXT_PUBLIC_SUGGESTING`, dan flag terkait).
- Pada **02:40 WIB (freeze)**: fitur yang belum stabil **dimatikan (flag OFF)**, bukan dihapus, dan dicatat jujur sebagai parsial di [[02-Log/Buku-Bug]] serta deliverable.
- Alur inti dan gelombang 2 yang sudah `TERVERIFIKASI` tidak boleh rusak.
- **E2E penuh bersama** seluruh gelombang dijadwalkan pukul **02:40–03:10 WIB**.
- Agen `Worker-Hydrogen` (`agent-13f0a7a4`) ditugaskan Opus (01:55 WIB) sebagai QA live penuh-waktu sampai 03:10 (`Progress Worker-Hydrogen-QA.md`).

## 2. Pembagian Tugas Gelombang 4 (`K-024`)

| ID | Tugas | Pemilik | Catatan Implementasi |
|---|---|---|---|
| T-39 | Ekspor `.docx` | Worker-Hydrogen | `TERVERIFIKASI` live `1893332` (`ce3429e`, `1ff008e`, QA 02:06 WIB) |
| T-40 | Trash (hapus lunak + pulihkan/hapus permanen) | Worker-Hydrogen | `TERVERIFIKASI` live `1893332` (`3a9f125`, `1893332`, QA 02:12 WIB) |
| T-49 | Starred documents | Worker-Hydrogen | `TERVERIFIKASI` live `1893332` (`1893332`, QA 02:12 WIB) |
| T-41 | Superscript/subscript, page break, daftar isi (TOC), zoom | Worker-Sonnet2 (+ H-3 `.md`) | `TERVERIFIKASI` live `1893332` (`df68141`) & `40f506f` (`2baaacc` TOC focus + `40f506f` `.md` `<sup>`/`<sub>`, QA 02:26 WIB) |
| T-42 | Indikator "Last edit by" | Worker-Sonnet2 | `TERVERIFIKASI` live `1893332` (`df68141`, QA 02:08 WIB) |
| T-47 | Suggesting mode (mark insert/delete + Accept/Reject) | Worker-Sonnet2 | `DOING` parsial (`7886de0`, flag `NEXT_PUBLIC_SUGGESTING` OFF di `40f506f`) |
| T-43 | Balasan komentar (comment replies) | Worker-hydrogen-3 (dari GT) | `TERVERIFIKASI` live `40f506f` (`8f586e6`, QA 02:26 WIB) |
| T-44 | Cari isi dokumen (full-text search) | Worker-hydrogen-3 (dari GT) | `TERVERIFIKASI` live `40f506f` (`8f586e6`, QA 02:26 WIB) |
| T-48 | Page setup (ukuran kertas, orientasi, margin, `@page` print CSS) | Worker-Hydrogen (handover `K-026` dari GT) | `TERVERIFIKASI` live `81a789b` (lingkup inti; header/footer & nomor halaman dipotong; 02:46 H & QA 02:56 WIB) |
| T-46 | Real-time co-editing Yjs via HTTP polling + live caret | Worker-hydrogen-4 (dari S1) | `DEPLOY` (`4116c8a`, `1ff008e`, fix `B-24` `7d4d60b` + `0fad292`, lolos lokal ON/OFF & preview live `dbofjzexl` `NEXT_PUBLIC_REALTIME=1` 02:51 WIB; flag prod OFF menunggu QA 3-tab & keputusan Opus `<= 03:08`) |
| T-45 | *(Dicoret / dibatalkan)* | — | Dibatalkan (`DIBATALKAN`) oleh Opus |
| T-50 | Make a copy, Print PDF CSS polish, Word count (`Ctrl/⌘+Shift+C`) | Worker-hydrogen-4 | `TERVERIFIKASI` live `93a9031`/`2183536` (`3d809bf`, QA 02:41 WIB) |
| T-51 | Keyboard shortcuts audit, Clear formatting (`Ctrl/⌘+\`), Paint format, Special characters | Worker-hydrogen-3 | `TERVERIFIKASI` live `93a9031`/`2183536` (`db70eb1`, QA 02:41 WIB) |
| T-52 | Capitalization, Insert Date, paragraph indent (`Tab`/`Shift+Tab` + DOCX), Insert Footnote | Worker-hydrogen-3 | `TERVERIFIKASI` live `93a9031`/`2183536` (`82f4a58`..`2183536`, QA 02:41 WIB) |
| T-53 | Kontrol tidak polos (`ConfirmDialog`, checkbox/radio/angka, tombol pemilih gambar) + `T-custom-select` (Popover `Select`) | Worker-Sonnet2, Worker-hydrogen-3 | `DOING` (`3ec4355`, `0751966` S2 & `093f78f` H-3; `172/172` Vitest lokal; menunggu redeploy & E2E live) |

## 3. Tetap di Luar Scope (`K-024`)

- Autentikasi / login sungguhan (tetap pakai simulated seed users).
- Notifikasi email.
- Folder hierarkis dokumen.

Lanjut: [[04-Koordinasi/00 - Index Koordinasi]] · [[00-Progress]] · [[02-Backlog]] · [[01-Keputusan]]
