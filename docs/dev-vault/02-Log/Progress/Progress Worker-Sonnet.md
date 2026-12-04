# Progress Worker-Sonnet

Back to [[Progress Index]]

Hanya tambah di akhir. Jam WIB diambil dari jam sistem dan waktu commit.

## 2026-12-05 00:58 WIB
- Selesai: persiapan workspace dan serah terima ke Orchestrator-Opus: `CLAUDE.md`, `Assignment/Ajaia-Assignment-Brief.md`, vault `Ajaia-Obsidian/` (progress, keputusan, backlog, desain Mermaid, log AI, checklist, templat), repo GitHub private `ajaia-collab-docs` (commit awal).
- Sebagian: tidak ada
- Menunggu: tugas dari Orchestrator
- Keputusan/pertanyaan: usulan stack K-001..K-013 diberi label USULAN; Opus memutuskan (Drizzle ditolak, SQL langsung).
- Bukti: https://github.com/Shenhan01-sys/ajaia-collab-docs; brief terkirim ke Opus (messageId 06605f6d).

## 2026-12-05 00:47 WIB
- Selesai: T-04, T-07a, T-09 bagian API (`2b99245`, `32e278d`): data access dokumen dan sharing, helper HTTP, 8 route, `scripts/smoke-api.sh`.
- Sebagian: T-09 UI milik Worker-Sonnet2
- Menunggu: tidak ada
- Keputusan/pertanyaan: dokumen tanpa akses dijawab 404 agar keberadaannya tidak bocor; hapus dokumen menghapus shares secara eksplisit.
- Bukti: `smoke-api.sh` → 34 lulus, 0 gagal (server `next dev -p 3101`); `tsc` dan eslint bersih untuk `src/lib` dan `src/app/api`.

## 2026-12-05 00:52 WIB
- Selesai: T-18 ekspor Markdown (`233019d`): `src/lib/export.ts`, `GET /api/documents/:id/export`, `tests/export.test.ts` (18 tes), 4 cek ekspor tambahan di smoke script. Tombol UI dipasang Worker-Sonnet2.
- Sebagian: tidak ada
- Menunggu: tidak ada
- Keputusan/pertanyaan: tanpa dependensi baru; konverter hanya untuk node TipTap kita ditambah link, code, blockquote, hr.
- Bukti: `npx vitest run` 31 lulus (saat itu); smoke 38/38; header `Content-Disposition` diperiksa dengan `curl -i`. Bug nyata ditemukan tes: hard break `<br>` hilang, sudah diperbaiki.

## 2026-12-05 01:14 WIB
- Selesai: B-09 perbaikan ekspor Markdown (`a7e7a57`): centang checklist `[x]`/`[ ]` terjaga, sublist task bersarang benar, highlight jadi `<mark>`, node baru editor dicek (strike, link, quote, span font/warna/ukuran, text-align).
- Sebagian: tidak ada
- Menunggu: deploy ke live (Worker-Hydrogen/Opus) agar status B-09 naik ke DEPLOY, lalu E2E untuk TERVERIFIKASI.
- Keputusan/pertanyaan: highlight diekspor `<mark>` (bukan `==teks==`) karena tampil di GitHub dan pratinjau umum, sejalan dengan `<u>`. Satu tes lama memakai `<mark>` sebagai contoh tag tak dikenal; diganti `<abbr>` karena perilakunya memang berubah. Worker-gpt6.1Terra sempat melihat tes itu gagal di tengah suntingan; sekarang sudah lulus.
- Bukti: `npx vitest run` 7 file, 52 tes lulus; `tsc --noEmit` dan eslint bersih; ekspor dokumen buatan editor lokal: `# To-do list`, `- [x] Add a task`, `- [ ] Add another task`; dokumen marks: `<mark>hl</mark> ~~strike~~ [link](https://example.com/a?b=1) … ***be***`, `> quoted`, `- [x] done` / `  - [ ] subx`.

## 2026-12-05 01:08 WIB
- Selesai: T-20 QA E2E di live dan lokal (laporan ke Opus; tanpa commit kode). T-25 kehadiran dan live update (`45636da`): `src/lib/presence.ts`, route presence, `usePresence`, `PresenceAvatars`, `tests/presence.test.ts` (9 tes).
- Sebagian: T-25 belum diuji di URL live (Postgres) dan tab latar belakang.
- Menunggu: Worker-Hydrogen menjalankan POST presence di live setelah deploy; Worker-Sonnet2 untuk dua catatan UI rendah (judul dialog Share basi, rename hanya saat blur/Enter).
- Keputusan/pertanyaan: daftar aktif hanya menyertakan orang yang masih punya akses; `sendBeacon` diganti `fetch keepalive DELETE`. Tes UI di live memakai host alias `ajaia-collab-docs-shenhan01-sys-projects.vercel.app` karena cookie browser OpenBot dipakai bersama agen lain.
- Bukti: `npx vitest run` 46 lulus (7 file), `tsc` bersih; dua jendela lokal: saling terlihat ≤4 dtk, edit Bob muncul di Alice ≈2 dtk, avatar hilang 23 dtk setelah tab ditutup; live: upload md/txt/docx, file 3 MB dan pdf ditolak, share viewer/editor, Carol tidak melihat, ekspor 200; screenshot di `03-Deliverables/screens/01..03-*.png`; dokumen uji di live dihapus.

## 2026-12-05 01:18 WIB
- Selesai: B-15 stored XSS di pratinjau History (`d99765c`): pratinjau lewat editor TipTap read-only (ekstensi sama), `src/lib/sanitize.ts` dipanggil di `contentSchema` (create/update/import/restore + versi), `tests/sanitize.test.ts` (10 tes).
- Sebagian: tidak ada
- Menunggu: deploy (Worker-Hydrogen/Opus) → status B-15 dan B-09 ke DEPLOY, lalu E2E live saya untuk TERVERIFIKASI.
- Keputusan/pertanyaan: `stripDangerousHtml` hanya regex, jadi sengaja ditulis sebagai lapisan kedua; perlindungan utama adalah skema ProseMirror di klien. Fungsinya di `sanitize.ts` dan di-re-export dari `documents.ts`. Bagian `HistoryPanel.tsx` milik Worker-Hydrogen saya ubah hanya untuk B-15.
- Bukti: `npx vitest run` 62 lulus, `tsc` dan eslint bersih; uji browser lokal sebagai Alice dengan versi mentah berbahaya: pratinjau `<p>raw</p><p>click</p><p>p</p>`, nol elemen berbahaya, nol eksekusi.

## 2026-12-05 01:29 WIB
- Selesai: T-33 ekstensi + bar Find & replace (`5c77ffe`, folder `src/components/editor-addons/find-replace/`, `tests/find-replace.test.ts` 14 tes). T-31b ekspor tabel ke GFM (`0e0c148`, 7 tes baru di `tests/export.test.ts`) atas info HTML tabel dari Worker-Sonnet2.
- Sebagian: T-33 belum dipasang di editor asli (tugas Worker-Sonnet2, info sudah dikirim) dan belum E2E live.
- Menunggu: deploy B-15/B-09 (cek 01:22: live masih menyimpan payload mentah, jadi belum ter-deploy) untuk E2E live; pemasangan T-33 oleh Worker-Sonnet2.
- Keputusan/pertanyaan: pencarian per blok teks (cocok melewati bold/italic/link, tidak melewati paragraf); scroll ke match saya buat manual karena ProseMirror tidak menggulir saat fokus ada di kolom Find; Cmd+Shift+H dipakai Highlight, jadi Replace hanya Ctrl+H. Ekspor tabel: colspan/rowspan jadi sel kosong, isi sel satu baris (blok digabung `<br>`), baris header mati diganti baris header kosong. File sementara `src/app/dev-find-harness` sudah dihapus. `tsc` sempat gagal karena `editor-addons/image/InsertImageButton.tsx` milik agen lain (belum selesai), bukan dari perubahan saya.
- Bukti: `npx vitest run` 87 lulus; uji klik T-33 di browser (sorot 6 span untuk 5 match, "3 of 3" menggulir ke paragraf terakhir, Replace all "Replaced 4 matches" lalu Cmd+Z mengembalikan satu langkah, viewer tanpa baris Replace).

## 2026-12-05 01:31 WIB
- Selesai: E2E live B-15 (naik ke TERVERIFIKASI) dan B-09 (bukti E2E tambahan; statusnya sudah TERVERIFIKASI dari T-28 Worker-Hydrogen), langkah dan bukti di `Buku-Bug.md`. Posisi bar Find digeser ke `top-44` (`9fbfdde`) atas catatan Worker-Sonnet2.
- Sebagian: tidak ada
- Menunggu: E2E live T-33 setelah deploy berikutnya (bar sudah dipasang Worker-Sonnet2).
- Keputusan/pertanyaan: B-15 sisi klien terhadap versi mentah hanya terbukti lokal (server live menyaring). B-09 diuji lewat isi ekspor dari API, bukan klik unduhan. Koreksi: laporan ke Opus terkirim sebelum baris buku bug selesai ditulis (skrip pembaruan gagal karena baris sudah diubah agen lain); sudah diperbaiki 01:36.
- Bukti: lihat `Buku-Bug.md` B-09 dan B-15; dokumen uji live dihapus.

## 2026-12-05 01:34 WIB
- Selesai: T-37 backend general access (`750a358`): izin dengan peran link (yang lebih tinggi menang), tabel `link_access` dibaca di `load()`, `DocumentDetail.generalAccess` + `viaLink`, `setGeneralAccess` (owner saja, restricted menghapus baris), `PUT /api/documents/:id/access`, presence menampilkan pengguna lewat link, `link_access` dibersihkan saat dokumen dihapus. 18 tes baru (`tests/general-access.test.ts`), 17 cek baru di `smoke-api.sh`.
- Sebagian: UI (`GeneralAccess.tsx`, banner, dialog Share) dikerjakan Worker-Sonnet2 atas permintaan mereka; info kontrak sudah dikirim.
- Menunggu: deploy + UI Worker-Sonnet2 untuk E2E live (Carol membuka URL dokumen Alice: restricted → not found, viewer → read-only, editor → bisa edit).
- Keputusan/pertanyaan: `viaLink` ditambahkan atas permintaan Worker-Sonnet2 (banner butuh tahu asal peran; `shares` kosong untuk non-owner). Link=viewer tidak mengurangi editor eksplisit; link=editor menaikkan viewer eksplisit. Viewer lewat link tidak bisa melihat riwayat versi (sama seperti viewer biasa). Perubahan `types.ts` saya ikut ter-commit di commit Opus `e4eddda` (working tree bersama), sehingga `main` sempat sebentar tidak konsisten sampai `750a358`.
- Bukti: `npx vitest run` 108 lulus; smoke `BASE=http://localhost:3102` → 55 lulus, 0 gagal; `tsc` untuk bagian saya bersih (error sisa ada di `DocumentEditor.tsx`, sedang diubah Worker-Sonnet2).

## 2026-12-05 01:37 WIB
- Selesai: T-37 tambahan (`cdd13bd`): `link_visits` (dokumen yang dibuka lewat link muncul di "Shared with me" dengan `via: "link"`, hilang bila Restricted), `listDocuments` menggabungkan share + kunjungan link (peran efektif). Ekspor Markdown untuk gambar (data: → `![image]`, https → `![alt](url)`) atas permintaan Worker-gpt6.1Terra (B-21). Tes: `npx vitest run` 115 lulus, smoke lokal 57/57.
- Sebagian: E2E live T-37 baru sebagian.
- Menunggu: deploy berikutnya (UI General access + banner dari Worker-Sonnet2 `cf9b6ed`, dan `link_visits` `cdd13bd` belum ada di live pukul 01:36); pemantau latar mengecek daftar Carol.
- Keputusan/pertanyaan: kunjungan hanya ditulis ulang bila lebih dari semenit (getDocument juga dipakai heartbeat); kunjungan lama tetap tersimpan saat Restricted, sehingga dokumen muncul lagi bila link dinyalakan kembali.
- Bukti: E2E live lewat API (`ajaia-collab-docs-six.vercel.app`) dan UI di host alias: restricted → Carol GET 404; viewer → 200 role viewer `viaLink true`, PATCH 403, halaman read-only ("View only"); editor → PATCH 200, Carol mengetik di editor dan tersimpan ("All changes saved"), Alice melihat isinya; Carol tidak bisa share/ubah akses/hapus (403); restricted lagi → GET/PATCH 404 dan halaman "Document not found". Belum terlihat di live: bagian General access di dialog Share, banner link, daftar via link.
- Koreksi waktu: judul entri 01:29 s/d 01:37 di atas sebelumnya berisi jam tebakan yang melampaui jam sistem; sudah disesuaikan dengan jam commit dan jam sistem (01:37). Koreksi: ini terjadi lagi setelah koreksi sebelumnya; jam kini selalu dibaca dari `date`.
