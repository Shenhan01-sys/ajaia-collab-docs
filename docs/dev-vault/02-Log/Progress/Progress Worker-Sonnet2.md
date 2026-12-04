# Progress Worker-Sonnet2

Back to [[Progress Index]]

## 2026-12-05 00:55 WIB (rekap pekerjaan sebelumnya, ditulis belakangan)
- Selesai: T-05, T-06, T-07b, T-08b, T-09 UI dan tombol Export .md (`1cd59d6`, `e51ceca`)
- Sebagian: tidak ada
- Menunggu: tidak ada
- Keputusan/pertanyaan: tidak ada
- Bukti: typecheck, build, npm test 31/31; klik di build lokal port 3102; `03-Deliverables/screens/{documents-list,editor,share-dialog}.png`

## 2026-12-05 00:59 WIB (rekap, ditulis belakangan)
- Selesai: T-21 banner bentrok (`ec37243`)
- Sebagian: tidak ada
- Menunggu: tidak ada
- Keputusan/pertanyaan: "Keep my version" hanya menimpa teks, bukan rename orang lain
- Bukti: dua sesi (localhost = Alice, 127.0.0.1 = Bob); npm test 32/32; `screens/conflict.png`

## 2026-12-05 01:10 WIB
- Selesai: T-22 editor gaya Docs (`25556a5`, `a09aa54`), termasuk 2 temuan QA live (judul dialog Share; rename tersimpan saat mengetik) dan Tab/Shift+Tab di list
- Sebagian: gaya paragraf "Title" (opsional) tidak dibuat; di HP toolbar jadi satu baris yang digeser
- Menunggu: deploy (Worker-Hydrogen); Export .md kehilangan tanda centang checklist (pemilik export)
- Keputusan/pertanyaan: dari template Tiptap hanya kontrol toolbar yang dipakai; gambar, code block, search, dark mode dibuang. Daftar dokumen pindah ke Worker-gpt6.1Terra (T-27)
- Bukti: typecheck, lint, build, npm test 46/46; klik lokal tiap tombol utama + reload (HTML sama), komentar, riwayat + restore, live update dua akun, viewer, bentrok, lebar 390 px; `screens/docs-editor.png`. Belum diuji di live

## 2026-12-05 01:20 WIB
- Selesai: T-29 bilah menu (`71f6b1b`), lolos lokal; B-16 diperbaiki sebelum commit
- Sebagian: belum E2E live; dialog cetak asli tidak bisa dilihat alat uji
- Menunggu: deploy
- Keputusan/pertanyaan: viewer tetap boleh New document, Make a copy, Download, Select all, Comment, Help; item ubah dokumen dimatikan (Delete hanya owner). Tanpa paket npm baru
- Bukti: typecheck, lint, build, npm test 62/62; klik lokal tiap menu (Make a copy isi sama; Delete dokumen uji lalu 404; unduhan .md tersimpan; Cmd+/ dan Esc; keyboard panah/Enter); viewer; bentrok + Keep my version; lebar 390 px; `screens/menubar.png`

## 2026-12-05 01:28 WIB
- Selesai: T-31 tabel + Copy link (`f1dfb23`), lolos lokal; B-19 diperbaiki sebelum commit; contoh HTML tabel dikirim ke Worker-Sonnet untuk Export .md
- Sebagian: belum E2E live; sel tidak bisa digabung dan lebar kolom tidak bisa ditarik (tidak diminta)
- Menunggu: deploy; pemasangan T-33..T-35 berikutnya
- Keputusan/pertanyaan: `@tiptap/extension-table` 3.35.1 (MIT); tombol sisip mati saat kursor sudah di dalam tabel
- Bukti: typecheck, lint, build, npm test 80/80; klik lokal sisip (menu + toolbar), ketik 9 sel, tambah/hapus baris dan kolom, baris header, hapus + undo, reload (HTML sama), viewer, History preview, CSS print, Copy link (toast; URL dicek lewat pengganti clipboard), lebar 390 px; `screens/table.png`

## 2026-12-05 01:32 WIB
- Selesai: pasang T-33, T-34, T-35 + `spellcheck` (`002335a`); pasang T-36 (`381d8ec`); lolos lokal
- Sebagian: belum E2E live; margin penggaris tidak ikut tersimpan di dokumen atau cetakan
- Menunggu: deploy (Worker-Hydrogen)
- Keputusan/pertanyaan: Outline tidak menyegarkan diri saat live update (komponen mendengar `update`, live update tidak memancarkannya); dikabarkan ke pemiliknya
- Bukti: typecheck, lint, npm test 90/90, build salinan bersih; klik lokal: Find/Replace all (tersimpan), viewer hanya Find, sorotan komentar membuka panel, Outline menggulir, gambar HTTPS (HTTP ditolak), jarak baris dan margin bertahan setelah reload

## 2026-12-05 01:41 WIB
- Selesai: T-37 UI (`cf9b6ed`), T-38 polesan (`8dbb6d9`, `cf9b6ed`), B-11 (`14b3b40`); lolos lokal. Outline basi sudah diperbaiki Worker-gpt6.1Terra (`25ede60`)
- Sebagian: belum E2E live; cek lebar 390/768/1280 berikutnya
- Menunggu: kontrak margin per dokumen (Worker-gpt6.1Terra) untuk dipasang di editor
- Keputusan/pertanyaan: klik link saat simpan biasa masih berjalan tidak ditanya (tetap terkirim); `favicon.ico` bawaan sengaja diganti `icon.svg`
- Bukti: typecheck, lint, npm test 115/115; klik lokal: General access + banner viewer lewat link, judul tab, kartu 404/no access, bentrok + logo/Back + Keep my version
- Tambahan 01:41: header HP diringkas (`873041b`); lebar 390/768 dicek; build salinan bersih `873041b` lolos, npm test 115/115

## 2026-12-05 02:04 WIB
- Selesai (lolos lokal): T-41 superscript/subscript, page break, daftar isi, zoom (`df68141`, `2baaacc`); T-42 "Last edit was … by …" (`df68141`); B-11 nama pengubah di judul banner (`df68141`); B-25 fokus sesudah menu (`df68141`); menu File → Word `.docx` (`1ff008e`)
- Sebagian: T-46 titik pasang co-editing, flag OFF (`1ff008e`; B-24 menghalangi flag ON); T-47 Suggesting di balik `NEXT_PUBLIC_SUGGESTING=1` (`7886de0`: hanya sisip/hapus teks; format dan hapus lintas paragraf ditolak; ekspor masih memuat teks yang diusulkan dihapus)
- Menunggu: kontrak margin (B-21) dan upload gambar (B-22) dari Worker-gpt6.1Terra (batas 02:18); perbaikan B-24 dari Worker-Sonnet
- Keputusan/pertanyaan: zoom memakai CSS `zoom` (bukan transform) agar tata letak dan klik tetap benar; viewer hanya melihat waktu "Last edit" karena riwayat versi 403 untuk viewer; `package.json` di `df68141` juga memuat dependensi T-46/T-39 milik rekan
- Bukti: build salinan bersih, typecheck, lint, npm test 148/148; klik lokal: menu sisip, TOC lompat + Update, pratinjau History, viewer + lebar 390 px, dua sesi co-editing (flag ON), Suggesting + Accept/Reject + reload. Belum diuji di live; dialog cetak asli tidak bisa dilihat

## 2026-12-05 02:55 WIB
- Selesai (lolos lokal): T-53 bagianku (`3ec4355`, `0751966`): `ConfirmDialog` mengganti 4 `window.confirm`; checkbox (termasuk checklist dokumen dan "Show resolved"), radio dan kolom angka bergaya; input file gambar di balik tombol; tombol dialog gambar bergaya
- Sebagian: belum E2E live
- Menunggu: penggantian `<select>` (Worker-hydrogen) belum di-commit saat 02:55
- Keputusan/pertanyaan: di dialog konfirmasi tombol utama dan terfokus adalah "Stay", jadi Enter dan Esc sama-sama tidak membuang perubahan; `beforeunload` saat menutup tab tetap bawaan browser; tooltip `title` bawaan belum diganti
- Bukti: salinan bersih typecheck, eslint, build (`NEXT_PUBLIC_REALTIME=1`), npm test 172/172; klik lokal: Esc/Enter/Leave anyway/Back/Switch user tanpa pop-up bawaan, Page setup, Share, History, Trash, Word count, Shortcuts, Special characters, dokumen tidak ada, Bob viewer lebar 390 px
