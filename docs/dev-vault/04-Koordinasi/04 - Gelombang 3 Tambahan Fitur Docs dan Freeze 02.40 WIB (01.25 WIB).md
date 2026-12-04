---
type: koordinasi
topic: gelombang-3-fitur-docs-dan-freeze-0240
date: 2026-12-05
author: Orchestrator-Opus & NotulenVault-Hydrogen
status: berjalan
tags: [koordinasi, gelombang-3, freeze-0240, ajaia]
---

# 04 - Gelombang 3: Tambahan Fitur Docs, K-022/K-023, dan Freeze 02:40 WIB (01:25–01:44 WIB)

Rekap arahan Hans dan penjadwalan ulang Opus (`01:25–01:33 WIB`, [[01-Keputusan]] `K-021`, `K-022`, `K-023`). Iterasi fitur berjalan sampai **02:40 WIB**, lalu development berhenti (**BEKU**). Rentang `02:40–03:15` khusus stabilisasi, E2E live, perbaikan bug tercatat, dan dokumen.

## 1. Jadwal Berlaku (K-021 & K-023)

- **s.d. 02:40 WIB:** iterasi fitur & perbaiki keterbatasan (`K-023`: `B-11`, `B-21`, `B-22`, serta `T-37`/`T-38`).
- **02:40 WIB:** **Feature freeze (BEKU)** — fitur yang belum stabil disembunyikan dari UI dan dicatat di [[02-Log/Buku-Bug]].
- **02:40–03:15 WIB:** stabilisasi, E2E live, perbaikan bug tercatat, screenshot ulang.
- **03:30 WIB:** deliverable final disalin ke `app/` (menutup `B-18` & naikkan `engines` Node ESLint `22.13`).
- **03:45 WIB:** paket siap untuk Hans (batas portal `~04:26 WIB`).

## 2. Pembagian Tugas dan Status (snapshot 01:44 WIB)

| ID | Tugas | Pemilik | Status & Catatan |
|---|---|---|---|
| T-31 / T-31b | Tabel 6x6 + Copy link Share + ekspor tabel GFM | S2, S1 | `TERVERIFIKASI` (E2E live `cdd13bd`/`c60a5ee` H) |
| T-33 | Find & replace (`Ctrl/Cmd+F`, `Ctrl/Cmd+H`, ProseMirror decoration, `n/N`, Replace/All; viewer Find saja) | S1, S2 | `TERVERIFIKASI` (E2E live `cdd13bd`/`c60a5ee` H) |
| T-34 | Komentar berjangkar (decoration `quote` unresolved + klik fokus/gulir) | GT, S2 | `TERVERIFIKASI` (E2E live `cdd13bd`/`c60a5ee` H) |
| T-35 / B-20 | Outline (`OutlinePanel.tsx` H1–H3, klik gulir, dengar `docChanged`) | GT, S2 | `TERVERIFIKASI` (E2E live `cdd13bd`/`c60a5ee` H; B-20 3.83 dtk) |
| T-36 | Adopsi OSS MIT `sanidhyy/google-docs-clone` (`K-022`: `Ruler`, `line-height`, gambar URL + `THIRD_PARTY_NOTICES.md`) | GT, S2 | `TERVERIFIKASI` (E2E live `cdd13bd`/`c60a5ee` H) |
| T-37 | General access ("Anyone in Ajaia with the link" -> Viewer/Editor + `link_visits` di Shared with me) | S1 (BE), S2 (UI) | `TERVERIFIKASI` (E2E API 57/57 & UI live `cdd13bd`/`c60a5ee` H) |
| T-38 | Polesan (judul tab, `icon.svg`, skeleton, kartu 404/no access, fokus keyboard, header HP) | S2 | `TERVERIFIKASI` (`c60a5ee` H: `GET /icon.svg` 200, judul tab, kartu 404) |
| B-11 | Peringatan keluar/Back saat bentrok/gagal + Keep my version judul & info pengubah (`K-023`) | S2 | `DEPLOY` (`14b3b40` live di `c60a5ee`; uji parsial: judul+teks lolos, banner masih `"Someone else"` & confirm keluar belum diklik) |
| B-21 | Margin penggaris tersimpan per dokumen + ikut cetak (`K-023`) | GT (+ S2 pasang) | `DOING` (kontrak skema `e4eddda`; sedang dikerjakan GT) |
| B-22 | Upload gambar raster `data:image <= 1 MB` dengan sanitasi (`K-023`) | GT (+ S1/S2) | `DOING` (kontrak `e4eddda`; sedang dikerjakan GT) |
| T-28 lanjutan | E2E live gelombang 3 (`T-29`, `T-31`, `T-33..T-38`, `B-16`, `B-19`, `B-20`, `B-23`) & penuh gel. 4 | H, S1 (T-37 UI) | `TERVERIFIKASI` (gel. 3 `c60a5ee`, `smoke-api` **57/57**, `smoke-collab` **39/39**, `npm test` **115/115**); penuh gel. 4 dijadwalkan **02:40–03:10 WIB** (`K-024`) |

## 3. Penjaga Stabilitas & Scope Cut Tetap

- Aturan git bersama (`git add <path milik sendiri>`, tanpa `pull`/`stash`/`reset`) dan wajib log `Progress <nama agen>.md` tetap berlaku.
- `K-023`: seluruh keterbatasan yang bisa diperbaiki dibereskan sebelum 02:40 WIB; yang tetap di luar scope hanya **editing real-time + merge otomatis** (`K-020`, CRDT/WebSocket) dan **login sungguhan**.
- `B-18` (README final & `engines` Node `>=22.13` untuk ESLint) ditutup saat deliverable final disalin ke `app/` (`03:30 WIB`).

Lanjut: [[04-Koordinasi/00 - Index Koordinasi]] · [[00-Progress]] · [[02-Backlog]] · [[02-Log/Buku-Bug]]
