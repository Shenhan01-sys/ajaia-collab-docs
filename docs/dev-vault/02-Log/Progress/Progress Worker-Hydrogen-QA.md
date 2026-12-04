# Progress Worker-Hydrogen-QA

Back to [[Progress Index]]

## 2026-12-05 02:12 WIB
- Selesai:
  - `B-11` (`TERVERIFIKASI` live): konfirmasi `"You have unsaved changes. Leave anyway?"` menahan keluar saat Cancel pada link `All documents`, logo `Ajaia Docs`, dan SPA `Back`; banner 409 pada build `1893332` menyebut nama pengubah (`"Bob Rivera edited this document while you were typing."`).
  - `T-39` (`TERVERIFIKASI` live `1893332`): klik `File -> Download as Word (.docx)` mengunduh `QA Wave4 Main.docx` (9.714 B), valid OOXML + `mammoth` round-trip 0 warning dengan `<h1>`, `<sub>`, `<sup>`, dan `<ul><li>`.
  - `T-40` (`TERVERIFIKASI` live `1893332`): soft-delete via modal `Move to trash`, tab `Trash`, `Restore`, dan `Delete forever` (konfirmasi modal -> terhapus permanen).
  - `T-41` (`TERVERIFIKASI` live `1893332`): `Superscript`, `Subscript`, `Page break`, `Table of contents` + tombol `Update` (H1 + H2), `Zoom` (`75%`/`125%`/`100%` `--zoom`), bertahan setelah reload.
  - `T-42` (`TERVERIFIKASI` live `1893332`): `"Last edit was just now by Bob Rivera"` tampil untuk Alice, klik membuka `Version history`; Carol viewer hanya melihat waktu tanpa tombol history.
  - `T-49` (`TERVERIFIKASI` live `1893332`): Star/Unstar, tab `Starred (1)` tersaring, bertahan setelah reload.
  - Regresi inti pada live `c60a5ee` / `1893332`: `smoke-api.sh` 57/57, `smoke-collab.sh` 39/39; buat/format/refresh, tolak `.pdf` & `>2 MB` di UI, upload `samples/project-brief.docx` berformat (`h1`, `strong`, `em`, `u`, `ul`, `ol`), share Restricted (`Document unavailable` 404) -> Viewer (`View only`, `contenteditable="false"`, toolbar disabled) -> Editor (edit + reload bertahan).
- Sebagian / menunggu:
  - Menunggu deploy fitur yang masih `DOING` (`B-21` margin tersimpan+cetak, `B-22` upload gambar <= 1 MB, `T-43` balasan komentar, `T-44` full-text search, `T-48` page setup, `T-46`/`T-47` bila flag dinyalakan, `2baaacc` TOC outline focus, `B-25` fokus sesudah menu Page break).
- Keputusan/pertanyaan: tidak ada; seluruh dokumen uji (`QA B11 Test`, `QA Wave4 Main`, `project-brief`) sudah dihapus permanen, 3 dokumen demo tidak disentuh.
- Bukti:
  - `BASE=https://ajaia-collab-docs-six.vercel.app bash app/scripts/smoke-api.sh` -> 57/57 (`c60a5ee`)
  - `BASE=https://ajaia-collab-docs-six.vercel.app bash app/scripts/smoke-collab.sh` -> 39/39 (`c60a5ee`)
  - Browser OpenBot di `https://ajaia-collab-docs-six.vercel.app` (Alice) & `https://ajaia-collab-docs-shenhan01-sys-projects.vercel.app` (Bob/Carol)

## 2026-12-05 02:26 WIB
- Selesai:
  - `T-43` (`TERVERIFIKASI` live `40f506f`/`8f586e6`): thread balasan komentar (`Reply`, `Cancel`, viewer `"Bob viewer reply 1"`, polling Alice tanpa reload, owner reply `"Alice owner reply 2"`, owner delete balasan Bob, viewer tidak melihat tombol hapus pada balasan Alice, viewer self-delete `"Bob self delete reply"`).
  - `T-44` (`TERVERIFIKASI` live `40f506f`/`8f586e6`): pencarian isi dokumen berizin ketat (`zephyr-qa-token-942` -> 0 hasil untuk Bob sebelum share, tampil di `Shared with me` sesudah share Viewer, `<mark class="rounded bg-yellow-200 px-0.5 text-zinc-900">Offsite</mark>` di demo doc, terhapus dari pencarian setelah soft-delete ke Trash).
  - `T-41` lanjutan (`TERVERIFIKASI` live `40f506f`): `2baaacc` TOC border biru hanya saat `.ProseMirror-focused` (`lab(44.06...)` fokus vs `lab(90.69...)` blur); `40f506f` ekspor Markdown `GET /export` 200 memuat `H<sub>2</sub>O` dan `E=mc<sup>2</sup>`.
  - Regresi inti pada live `40f506f`: `smoke-api.sh` 68/68, `smoke-collab.sh` 39/39; unggah `samples/project-brief.docx` (`h1`, `strong`, `em`, `u`, `ul`, `ol`), Carol tanpa akses -> `Document unavailable` (404), Bob Viewer -> `View only` + `contenteditable="false"` + toolbar disabled, upgrade Editor -> edit & reload bertahan. Seluruh dokumen uji (`QA Round2 Test`, `project-brief`, serta sisa `Private smoke test` & `Collaboration smoke test` di Trash) sudah dihapus permanen; 3 dokumen demo tidak disentuh.
  - Bug baru `B-26` dicatat di `Buku-Bug.md` dan dikirim ke Worker-Hydrogen (`smoke-collab.sh` baris 93–94 menghapus tanpa `?permanent=1` sehingga meninggalkan 2 doc di Trash Alice).
- Sebagian / menunggu:
  - Menunggu redeploy berikutnya untuk commit `db70eb1` (`T-51`), `3d809bf` (`T-50`), `82f4a58`/`a518a9c` (`T-52`), serta item `DOING` (`B-21` margin tersimpan+cetak, `B-22` upload gambar <= 1 MB, `T-48` page setup, `B-24`/`T-46`, `T-47`). Laporan terjadwal ke Orchestrator-Opus pukul ~02:45 WIB dan final ~03:10 WIB.
- Keputusan/pertanyaan: tidak ada.
- Bukti:
  - `BASE=https://ajaia-collab-docs-six.vercel.app bash /Users/Shenhan/HansProject/ApplyKerja-Ajaia/app/scripts/smoke-api.sh` -> `passed: 68 failed: 0`
  - `BASE=https://ajaia-collab-docs-six.vercel.app bash /Users/Shenhan/HansProject/ApplyKerja-Ajaia/app/scripts/smoke-collab.sh` -> `passed: 39 failed: 0 skipped: 0`
  - E2E browser OpenBot dua host (`40f506f`).

## 2026-12-05 02:41 WIB
- Selesai:
  - `T-50` (`TERVERIFIKASI` live `93a9031`/`2183536`): `File > Make a copy` oleh Bob (viewer) membuat `"Copy of QA Round3 T50-T52"` dengan peran `owner` (`shares=[]`, `commentsCount=0`), Carol tanpa akses mendapat `404` pada `POST /api/documents/:id/copy`, `Tools > Word count` + `Meta+Shift+c` (Selection vs Document), `File > Download as PDF (print)` memanggil `window.print()` dengan aturan `@media print` aktif.
  - `T-51` (`TERVERIFIKASI` live `93a9031`/`2183536`): `Help > Keyboard shortcuts` & `Meta+/`, `Insert > Special characters` (filter `"arrow"` -> `→`, `✓`), `Paint format` (menyalin bold pada seleksi mouse lalu disarm), `Format > Clear formatting` / tombol toolbar / event `Meta+\` (menghapus mark + indent), serta kontrol edit disabled untuk viewer Bob.
  - `T-52` (`TERVERIFIKASI` live `93a9031` & `2183536`): `Format > Capitalization` (`UPPERCASE`, `Title Case`, `lowercase` mempertahankan `<strong>`, disabled untuk viewer), `Insert > Date` (`Dec 5, 2026`), paragraph indent (`Tab`/`Shift+Tab`, `Increase/Decrease indent`, serta `Tab` nested `<ul><ul>` di Bullet List tetap utuh), `Insert > Footnote` pada deploy `2183536` (catatan: pada `93a9031` sebelumnya masih duplikat list karena trailing empty paragraph; setelah reload pada `2183536` footnote `[1]` & `[2]` masuk satu `<ol>` `Footnotes` dengan `Superscript` kembali `pressed="false"`), ekspor `.md` (`200`) & `.docx` (`200`, 9.821 B).
  - Regresi pada live `93a9031`/`2183536`: `smoke-api.sh` **68/68**, `smoke-collab.sh` **39/39**, balasan komentar (`T-43`), pencarian Carol terisolasi `{"owned":[],"shared":[]}` (`T-44`), ekspor `.md` `<sup>` (`T-41`). Seluruh dokumen uji (`QA Round3 T50-T52`, `Copy of QA Round3 T50-T52`, `QA Footnote 2183536`, `QA Curl Temp`) dihapus permanen; Trash Alice & Bob `0`; 3 dokumen demo utuh (`T-46` & `T-47` tetap flag OFF).
- Sebagian / menunggu:
  - `B-21` (margin tersimpan per dokumen + cetak) & `B-22` (upload gambar raster <= 1 MB): baru mendarat di `origin/main` (`7d4d60b`, 02:40 WIB), menunggu redeploy Vercel oleh Worker-Hydrogen untuk E2E live; `T-48` belum masuk `main` (GT antre). Laporan ~02:45 WIB dikirim ke Orchestrator-Opus; laporan final menyusul ~03:10 WIB.
- Keputusan/pertanyaan: tidak ada.
- Bukti:
  - `BASE=https://ajaia-collab-docs-six.vercel.app bash /Users/Shenhan/HansProject/ApplyKerja-Ajaia/app/scripts/smoke-api.sh` -> `passed: 68 failed: 0`
  - `BASE=https://ajaia-collab-docs-six.vercel.app bash /Users/Shenhan/HansProject/ApplyKerja-Ajaia/app/scripts/smoke-collab.sh` -> `passed: 39 failed: 0 skipped: 0`
  - Curl Carol isolation -> `copy_carol:404`, `search_carol:{"owned":[],"shared":[]}`, `trash_a:{"documents":[]}`
  - E2E browser OpenBot dua host (`https://ajaia-collab-docs-six.vercel.app` Alice & `https://ajaia-collab-docs-shenhan01-sys-projects.vercel.app` Bob).

## 2026-12-05 02:56 WIB
- Selesai:
  - `B-21` (`TERVERIFIKASI` live `81a789b`): Ruler `Left margin` (`Shift+ArrowRight` `96 -> 116`) bertahan setelah reload; di host kedua (`shenhan01-sys-projects`) Bob Editor mengubah `pageSettings` ke `48/48` (`200`) dan live-update muncul di tab Alice (`left: 48`, `right: 48`, `--print-margin-left: 48px`, `--print-margin-right: 48px`); saat diturunkan ke Viewer, Bob tidak melihat `Ruler`, tetap melihat margin/lebar halaman tersimpan, dan `PATCH pageSettings` ditolak `403`.
  - `B-22` (`TERVERIFIKASI` live `81a789b`): `Insert > Image: Upload from computer` menolak `.svg` (`"Only PNG, JPEG, GIF, and WebP images are supported (SVG is not allowed)."`), menolak PNG `> 1 MB` (`"Image must be 1 MB or smaller."`), menerima PNG 1x1 (`data:image/png;base64,...`, `naturalWidth: 1`), bertahan setelah reload & tampil di Bob viewer; ekspor `.md` (`200`, `![qa-pixel.png]`) & `.docx` (`200`, `10.118` B) lolos; server `PATCH` menolak `data:image/svg+xml` dan PNG `> 1 MB` dengan `400`; Carol tanpa akses mendapat `404`.
  - `T-48` (re-verifikasi QA live `81a789b`): `File > Page setup` menolak `Left 4 + Right 3` (`"Left and right margins together cannot exceed 6.5 inches."`), lalu menyimpan `A4 Landscape` (`1123px`) + margin `0.5/0.75/1/1.25` in (`@page { size: A4 landscape; margin: 0.5000in 0 0.7500in 0; }`) bertahan setelah reload dan tersinkron ke Bob.
  - Regresi `81a789b`: `smoke-api.sh` **68/68**, `smoke-collab.sh` **39/39**. Dokumen uji QA (`0798943e` & `2b8e6dc5`) dihapus permanen; Trash Alice/Bob/Carol `0`; 3 dokumen demo utuh.
- Sebagian / menunggu:
  - Menunggu deploy final pasca-`03:05` (`093f78f` `T-custom-select`, `T-53`, dll. baru mendarat di `main`) dan URL preview real-time (`NEXT_PUBLIC_REALTIME=1`) dari `agent-52211b03` sebelum `03:08` untuk uji silang 3 jendela (`B-24`/`T-46`) serta laporan akhir pukul `03:20 WIB`.
- Keputusan/pertanyaan: tidak ada (`B-10` terjadi di browser saat agen lain me-reset sesi di host `six`, ditangani dengan re-login).
- Bukti:
  - `BASE=https://ajaia-collab-docs-six.vercel.app bash /Users/Shenhan/HansProject/ApplyKerja-Ajaia/app/scripts/smoke-api.sh` -> `passed: 68 failed: 0`
  - `BASE=https://ajaia-collab-docs-six.vercel.app bash /Users/Shenhan/HansProject/ApplyKerja-Ajaia/app/scripts/smoke-collab.sh` -> `passed: 39 failed: 0 skipped: 0`
  - E2E browser OpenBot dua host (`81a789b`) + verifikasi curl penolakan server `PATCH 400`, `403`, `404`, dan hapus permanen `200`/`204`.
