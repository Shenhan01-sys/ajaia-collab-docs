---
type: progress
topic: worker-hydrogen-3
date: 2026-12-05
author: Worker-hydrogen-3
status: aktif
tags: [progress, ajaia]
---

# Progress Worker-hydrogen-3

Back to [[Progress Index]]

## 2026-12-05 02:14 WIB
- Selesai: T-43 & T-44 (`8f586e6` di `origin/main`, lolos `npm run typecheck`, `npx vitest run` 151/151, `eslint` file terkait, `smoke-api.sh` 68/68 lokal, dan klik browser lokal sebagai Alice, Bob, Carol; siap redeploy & E2E live)
- Sebagian: tidak ada
- Menunggu: redeploy Vercel oleh Worker-Hydrogen (`agent-1478ef34`) dan verifikasi E2E live untuk naik ke `TERVERIFIKASI`
- Keputusan/pertanyaan: tidak ada; balasan komentar mengikuti aturan izin komentar yang sudah ada (semua pembaca termasuk viewer dapat membalas, hapus hanya pemilik dokumen atau penulis balasan; pencabutan akses/hapus dokumen membersihkan balasan). Pencarian isi dokumen mengekstrak teks polos dari HTML di server pada dokumen yang boleh diakses user saja (owned + shared + visited link aktif, non-trash) agar tag/atribut HTML dan data gambar base64 tidak bocor atau cocok palsu. Paket baru: tidak ada.
- Bukti:
  - Commit: `8f586e6` di `origin/main`
  - `npm run typecheck`: lolos (`next typegen && tsc --noEmit`)
  - `npx vitest run`: 20 file, 151/151 tes lolos (`tests/comments.test.ts` 2/2, `tests/search.test.ts` 2/2)
  - `npx eslint` pada 11 file yang disentuh: 0 error, 0 warning
  - `smoke-api.sh` lokal (`http://localhost:3109`): 68/68 lolos
  - Uji browser lokal (`http://localhost:3109`): Alice buat `Secret Vault` (`hidden sapphire token inside body`) & `Collab Roadmap` (`Building phoenix protocol for Q4`), share viewer ke Bob, tambah komentar + balasan `"Alice initial reply"`, cari `"sapphire"` menampilkan snippet `Secret Vault`. Bob cari `"sapphire"` tidak melihat `Secret Vault`; cari `"phoenix"` menampilkan `Collab Roadmap` + snippet; Bob tambah balasan `"Bob viewer reply"` dan hanya melihat tombol Delete pada balasannya sendiri. Carol cari `"phoenix"` tidak melihat dokumen. Alice melihat balasan Bob, menghapusnya, reload halaman: balasan Bob terhapus sementara `"Alice initial reply"` bertahan.

## 2026-12-05 02:18 WIB
- Selesai: perbaikan ekspor Markdown `<sup>`/`<sub>` (bagian `T-41`, `40f506f` di `origin/main`) + uji integrasi lokal T-43/T-44 bersama Trash, Starred, dan ekspor `.md`
- Sebagian: tidak ada
- Menunggu: redeploy & E2E live untuk T-41/T-43/T-44
- Keputusan/pertanyaan: tidak ada; Worker-Sonnet sudah diberi pesan info bahwa tugas `<sup>`/`<sub>` diambil alih.
- Bukti:
  - Commit: `40f506f` (`src/lib/export.ts`, `tests/export.test.ts`), tanpa paket baru
  - `npm run typecheck`, `npx vitest run` (20 file, 152/152 tes), `eslint src/lib/export.ts tests/export.test.ts`: 0 error
  - Uji browser lokal (`http://localhost:3109`):
    - Ekspor `.md` dokumen editor asli dengan tombol Superscript & Subscript: `GET /api/documents/:id/export` mengembalikan `"quantum formula x<sup>2</sup> and H<sub>2</sub>O"`
    - Trash + Search + Replies: `Trashed Beta` (berisi balasan komentar `"Reply surviving trash"`) hilang dari hasil pencarian `"quantum"` saat di Trash, kembali muncul saat Restore, dan berhasil dihapus permanen (`Delete forever`) bersama `comment_replies`
    - Starred + Search + Replies: Alice dan Bob (viewer) menandai `Starred Alpha`, memfilter tab `Starred (1)` + cari `"quantum"` menampilkan snippet `"formula"`, dan Bob menambah balasan `"Bob starred reply"`

## 2026-12-05 02:23 WIB
- Selesai: T-51 (`db70eb1` di `origin/main`, tanpa paket baru): audit `Help > Keyboard shortcuts` (`Ctrl/⌘ + /`) + tambah pintasan `Clear formatting` (`Ctrl/⌘ + \`), wiring `Ctrl/⌘ + \` pada `Format > Clear formatting` dan tooltip toolbar, tombol `Paint format` di `EditorToolbar.tsx` (`formatPainter.ts`), dan `Insert > Special characters` (`SpecialCharactersModal.tsx`) dengan simbol, panah/matematika, dan emoji umum
- Sebagian: tidak ada
- Menunggu: redeploy Vercel & E2E live untuk naik ke `TERVERIFIKASI`
- Keputusan/pertanyaan: tidak ada; pesan info dikirim lebih dulu ke Worker-Sonnet2 (`agent-c87ddd93`) dan Worker-Hydrogen (`agent-52211b03`), dan hanya hunk T-51 yang di-stage pada `EditorMenus.tsx` sehingga perubahan `Tools > Word count` milik Worker-Hydrogen di working tree tidak terganggu.
- Bukti:
  - Commit: `db70eb1` (`EditorMenus.tsx`, `EditorToolbar.tsx`, `formatPainter.ts`, `SpecialCharactersModal.tsx`, `tests/editor-tools.test.ts`)
  - `npm run typecheck`, `npx vitest run` (21 file, 155/155 tes), `eslint` 5 file T-51 (0 error)
  - Uji browser lokal (`http://localhost:3109`): `Help > Keyboard shortcuts` & `Meta+/` membuka dialog berisi `Ctrl/⌘ + \`; `Paint format` arm -> menerapkan bold/italic ke seleksi berikutnya lalu disarm; `Format > Clear formatting` & event `Ctrl+\` membersihkan format; `Insert > Special characters` filter `"arrow"` -> menyisipkan `→` dan `✓`; viewer Bob mendapat `Paint format` dan `Clear formatting` disabled namun tetap bisa membuka `Help > Keyboard shortcuts`.

## 2026-12-05 02:30 WIB
- Selesai: T-52 (`82f4a58`, `a518a9c`, `f881e1b`, `d053316`, `2183536` di `origin/main`, tanpa paket baru):
  1. `Format > Capitalization`: `lowercase`, `UPPERCASE`, dan `Title Case` mempertahankan mark inline seleksi (`textTools.ts`)
  2. `Insert > Date`: tanggal hari ini format locale medium (`formatTodayDate`); `Insert > Horizontal line` dilewati karena sudah ada di `EditorMenus.tsx`
  3. Paragraph indent (`indent.ts` + `extensions.ts` + `EditorToolbar.tsx` + `export-docx.ts`): `Tab`/`Shift+Tab` serta tombol toolbar `Increase/Decrease indent` pada paragraf & heading (`0..8`, 28 px/level, ikut `Clear formatting` & ekspor `.docx` twips); perilaku `sink/lift` pada Bullet/Ordered/Task list dan navigasi sel tabel tetap dipertahankan
  4. `Insert > Footnote`: penanda superskrip `[1]`, `[2]`, … di kursor (mark superskrip otomatis dimatikan setelah disisipkan agar ketikan lanjut normal) + daftar bernomor di bagian `Footnotes` akhir dokumen (menangani paragraf kosong ekor `trailingNode`), kompatibel ekspor `.md` & `.docx`
- Sebagian: tidak ada
- Menunggu: redeploy Vercel & E2E live untuk naik ke `TERVERIFIKASI`
- Keputusan/pertanyaan: tidak ada; pesan info dikirim lebih dulu ke Worker-Sonnet2 dan Worker-Hydrogen (`agent-52211b03`), dan duplikasi import/menu `B-27` (muncul saat `3d809bf` ikut men-commit perubahan working tree sebelum `82f4a58`) sudah tertutup di `f881e1b` + teruji `npm run typecheck` pada salinan bersih `git archive HEAD`.
- Bukti:
  - `npm run typecheck` di repo & di salinan bersih `git archive HEAD`: lolos 0 error
  - `npx vitest run`: 22 file, 163/163 tes lolos (`tests/editor-tools.test.ts` 7/7 termasuk ekspor MD & DOCX indent/footnote)
  - `eslint` seluruh file yang disentuh: 0 error
  - Uji browser lokal (`http://localhost:3109`): `Title Case` / `UPPERCASE` / `lowercase`; `Tab` (`data-indent="1"`), `Increase indent` (`data-indent="2"`), `Decrease indent`, `Shift+Tab`; `Tab` di Bullet List tetap membuat sub-list bersarang `<ul><ul>`; `Insert > Date` (`Dec 5, 2026`), `Insert > Footnote` berurutan (`[1]` dan `[2]` masuk `<ol>` yang sama tanpa mark superskrip tertinggal), serta fetch `/export` `.md` dan `.docx` (`200`, 9.783 B).

## 2026-12-05 02:41 WIB
- Selesai: B-22 & B-21 (`7d4d60b` di `origin/main`, tanpa paket baru):
  1. **B-22 Upload gambar**: `Insert > Image: Upload from computer` + tab upload di `InsertImageButton.tsx` menerima `png/jpg/gif/webp <= 1 MB` sebagai data URL di konten dokumen, menolak `.svg` dan `> 1 MB` di klien DAN server (`findInvalidInlineImageError` di `sanitize.ts` + `contentSchema` di `documents.ts` -> 400), `Image.configure({ allowBase64: true })` di `extensions.ts`, sanitasi mempertahankan `data:image/(png|jpeg|jpg|gif|webp);base64,... <= 1 MB` khusus pada `img[src]` sambil tetap membuang SVG/HTML/`href`/`javascript:`, ekspor `.md` (`![alt]`) dan `.docx` (`ImageRun`) tetap berjalan.
  2. **B-21 Margin per dokumen + print**: kolom JSON `page_settings TEXT` di tabel `documents` (`db.ts`: `ALTER TABLE documents ADD COLUMN IF NOT EXISTS page_settings TEXT` untuk Postgres + cek `PRAGMA table_info` untuk SQLite), kontrak `PageSettings` di `types.ts` (`marginLeft`, `marginRight`, opsional `marginTop`, `marginBottom`, `paperSize`, `orientation`), `PATCH /api/documents/:id` merge `pageSettings` + enforcement izin edit (`403` viewer, `400` margin tidak valid), `Ruler.tsx` + `autosave.ts` + `DocumentEditor.tsx` menyimpan & menyinkronkan ke pembaca (`showServerCopy`), dan `@media print` di `globals.css` menerapkan `--print-margin-left`/`--print-margin-right`.
- Sebagian: tidak ada
- Menunggu: redeploy Vercel & E2E live untuk naik ke `TERVERIFIKASI`
- Keputusan/pertanyaan: tidak ada; kontrak `PageSettings` sudah dikabarkan ke Worker-Hydrogen (`agent-1478ef34`) termasuk balasan konfirmasi commit `7d4d60b` untuk T-48.
- Bukti:
  - Commit: `7d4d60b` (13 file milik B-21/B-22 saja; tidak menyentuh perubahan `B-24` agen lain di working tree)
  - `npm run typecheck`, `npx vitest run` (23 file, 168/168 tes termasuk `tests/line-height-image.test.ts` 5/5 & `tests/page-settings.test.ts` 2/2), `eslint` 12 file (0 error)
  - Uji browser lokal (`http://localhost:3109`): tolak `.svg` & `>1 MB` PNG di dialog; unggah PNG `1x1` bertahan setelah reload (`data:image/png;base64,...`) & ekspor `.md` (`![pixel.png]`) / `.docx` (`200`, 10.103 B); ubah margin `66px`/`76px` bertahan setelah reload (`--print-margin-left: 66px`, `--print-margin-right: 76px`), viewer Bob tidak melihat `Ruler` namun melihat margin tersimpan yang sama.

## 2026-12-05 02:56 WIB
- Selesai: Custom Google Docs-style `Select` primitive (`093f78f` di `origin/main`, tanpa paket baru) menggantikan seluruh 13 `<select>` native di `app/src/`:
  - `src/components/tiptap-ui-primitive/select/{select.tsx,index.tsx}` berbasis `@radix-ui/react-popover`: trigger `variant="toolbar" | "field"`, `role="combobox"`/`"listbox"`/`"option"`, `aria-selected`, centang aktif, `ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter`/`Space`/`Esc`/type-ahead, portal ke `closest("dialog")` bila di dalam `<dialog>.showModal()`, `matches(":disabled")` untuk `<fieldset disabled>`, dan `restoreFocusOnSelect={false}` pada toolbar editor agar fokus ketik tetap di `.ProseMirror`.
  - Dipasang di `DocumentList.tsx` (2), `ShareDialog.tsx` (2), `share/GeneralAccess.tsx` (2), `LineHeightButton.tsx` (1), `EditorToolbar.tsx` (5), dan `PageSetupModal.tsx` (1, pengalihan kepemilikan dari Worker-Hydrogen atas arahan Opus); `rg -n "<select" src/` = 0.
- Sebagian: tidak ada (belum uji viewport 390 px nyata karena browser MCP tidak punya kontrol resize & Playwright tidak terpasang; hanya guard CSS `max-w-[calc(100vw-16px)]` + `collisionPadding={8}`).
- Menunggu: redeploy Vercel & E2E live
- Keputusan/pertanyaan: tidak ada; pesan info + konfirmasi commit `093f78f` dikirim ke Orchestrator-Opus dan Worker-Hydrogen (`PageSetupModal.tsx` ikut ter-commit).
- Bukti:
  - Commit: `093f78f` (`origin/main`, 8 file)
  - `npm run typecheck`, `npx vitest run` (24 file, 172/172 tes), `npx eslint` 8 file (0 error)
  - Uji browser lokal (`http://localhost:3109`): `Owner` (navigasi keyboard `ArrowDown`->`Enter`), `Sort by` (`Escape` mengembalikan fokus), `Text style` `Heading 1` + `Font` `Georgia` + `Font size` `18` + ketik langsung di `.ProseMirror`, `Zoom` `125%`/`100%`, `Line spacing` `1.5`, `Page setup` (`Paper size` `A4` di dalam `<dialog>`), `ShareDialog` (`Role`, `Role for Bob Rivera`, `General access`, `Role for anyone with the link` di dalam `<dialog>`), serta Bob (`viewer`) mendapati 4 select format `:disabled` dan klik tidak membuka menu sementara `Zoom` tetap aktif.
  - Screenshot sesudah: `Ajaia-Obsidian/03-Deliverables/screens/select-after.png` (sebelum: `/Users/Shenhan/OpenBot/Shared/Transfers/8a0fbcde-3bd4-416e-9920-5015899d69d4/image.png`, `image-2.png`, `image-3.png`).
