---
tags: [desain, arsitektur, ajaia]
updated: 2026-12-05 00:52
---

# Arsitektur dan Alur (DRAF AWAL, Opus memfinalkan)

Semua nilai berlabel USULAN sampai Opus mencatat FINAL di [[01-Keputusan]]. Diagram ini sumber untuk catatan arsitektur dan video.

## 1. Arsitektur (usulan)

```mermaid
flowchart LR
  U[Browser: Next.js UI + TipTap] -->|fetch /api/*| A[Next.js Route Handlers on Vercel]
  A --> P[Permission module: canRead / canEdit / isOwner]
  A --> D[(DB: libSQL/Turso, atau Supabase Postgres)]
  A --> I[Import: txt / md / docx to HTML]
  U -->|cookie session| A
```

## 2. Model data (usulan)

```mermaid
erDiagram
  USER ||--o{ DOCUMENT : owns
  DOCUMENT ||--o{ SHARE : "shared via"
  USER ||--o{ SHARE : "receives"
  USER { string id PK string email string name }
  DOCUMENT { string id PK string ownerId FK string title text contentJson datetime updatedAt }
  SHARE { string documentId FK string userId FK string role "viewer|editor" }
```

## 3a. Kontrak API FINAL (Opus, 00:45) — menggantikan tabel usulan di bawah

Tipe ada di `app/src/lib/types.ts`. Semua error: `{ error: string }`. Semua route butuh login kecuali login/users.

| Metode dan path | Body | Respons 2xx | Izin |
|---|---|---|---|
| `GET /api/users` | | `User[]` (3 seed) | publik |
| `POST /api/session` | `{userId}` | `User`, set cookie | publik; 400 bila id tidak dikenal |
| `DELETE /api/session` | | 204, hapus cookie | publik |
| `GET /api/me` | | `User` | 401 bila belum login |
| `GET /api/documents` | | `DocumentListResponse` (urut updatedAt desc) | login |
| `POST /api/documents` | `{title?}` (default "Untitled document") | 201 `DocumentDetail` | login |
| `GET /api/documents/:id` | | `DocumentDetail` | read; 404 bila tidak ada **atau** tidak punya akses (jangan bocorkan keberadaan) |
| `PATCH /api/documents/:id` | `{title?, content?}` minimal satu | `DocumentDetail` | edit; viewer 403 |
| `DELETE /api/documents/:id` | | 204 | owner; lainnya 403 |
| `POST /api/documents/:id/shares` | `{email, role:"editor"\|"viewer"}` | 200 `ShareEntry[]` (upsert) | owner; 404 email tak dikenal; 400 share ke diri sendiri |
| `DELETE /api/documents/:id/shares/:userId` | | 200 `ShareEntry[]` | owner |
| `POST /api/import` | multipart `file` | 201 `DocumentDetail` (judul = nama file tanpa ekstensi) | login; 400 kosong/rusak, 413 >2 MB, 415 tipe lain |

Halaman: `/` (pilih user bila belum login, lainnya redirect ke `/documents`), `/documents` (daftar Owned by me / Shared with me + New + Upload), `/documents/[id]` (editor; viewer read-only dengan banner; owner punya tombol Share).

## 3. Kontrak API (usulan lama, diarsipkan)

| Metode dan path | Fungsi | Izin |
|---|---|---|
| `POST /api/login` `{userId}` | set cookie sesi (user seed) | publik |
| `GET /api/documents` | `{owned:[], shared:[]}` | login |
| `POST /api/documents` `{title?}` | buat dokumen | login |
| `GET /api/documents/:id` | isi dokumen + peran pemanggil | read |
| `PATCH /api/documents/:id` `{title?, content?}` | ganti nama / simpan | edit (ganti nama: edit) |
| `DELETE /api/documents/:id` | hapus | owner |
| `POST /api/documents/:id/share` `{email, role}` | beri akses | owner |
| `DELETE /api/documents/:id/share/:userId` | cabut akses | owner |
| `POST /api/documents/import` multipart `file` | txt/md/docx menjadi dokumen baru | login |

Kode error: 400 validasi, 401 belum login, 403 tanpa izin, 404 tidak ada, 413 file terlalu besar, 415 tipe tidak didukung.

## 4. Alur pengguna utama (bahan video)

```mermaid
sequenceDiagram
  participant A as Alice
  participant App
  participant B as Bob
  A->>App: pilih user Alice
  A->>App: New document, rename, ketik, format
  App-->>A: Saved (autosave)
  A->>App: Upload .docx menjadi dokumen baru
  A->>App: Share dengan Bob (editor)
  B->>App: pilih user Bob
  App-->>B: "Shared with me" + badge Editor + pemilik Alice
  B->>App: edit, refresh, perubahan tetap ada
```

## 5. Alur kerja tim (4 jam)

```mermaid
flowchart TD
  K[Opus: kontrak dan skema 25 menit] --> P1[Worker: DB+API+izin+tes]
  K --> P2[Worker: UI editor+daftar dokumen]
  K --> P3[Worker: upload+impor]
  K --> P4[Worker: deploy Vercel+seed]
  K --> P5[Worker: dokumen deliverable+script video]
  P1 --> M[Integrasi]
  P2 --> M
  P3 --> M
  M --> E[Uji E2E di URL live]
  P4 --> E
  P5 --> S[Folder Drive + form portal]
  E --> S
  S --> H[Hans: video, Drive, Submit]
```

## 6. Peta requirement ke bukti

| Req soal | Bukti yang harus ada |
|---|---|
| R1 edit dokumen | klik langsung: buat, ganti nama, format, simpan, buka ulang |
| R2 upload | impor `.txt`, `.md`, `.docx` menjadi dokumen; UI dan README menyebut tipe |
| R3 sharing | dua user seed; badge milik sendiri vs dibagikan; viewer tidak bisa edit |
| R4 persistence | refresh dan deploy ulang, data dan format tetap |
| R5 kualitas | README, URL live, validasi, tes lolos, catatan arsitektur |
