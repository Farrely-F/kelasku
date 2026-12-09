# PROGRESS — implementasi Kelasku

Berkas ini adalah **sumber kebenaran untuk melanjutkan (resume) pekerjaan**. Dikerjakan inline (tanpa subagent), langkah demi langkah mengikuti [PRD.md](PRD.md) dan mockup [show-me-kelasku-mockup.html](mockup/show-me-kelasku-mockup.html).

## Cara resume

1. Baca berkas ini, cari item `[ ]` pertama (atau `[~]` = sedang dikerjakan).
2. `git status` + `npm run typecheck` untuk memastikan kondisi kode.
3. Selesaikan item, ubah jadi `[x]`, tulis catatan singkat di "Log", lanjut.
4. Gerbang tiap milestone: `npm run typecheck && npm run lint && npm test && npm run build`.

Legenda: `[x]` selesai · `[~]` sebagian · `[ ]` belum.

## Keputusan teknis (selain PRD)

- `cacheComponents` & `partialPrefetching` di `next.config.ts` **dimatikan**: aplikasi ini hampir seluruhnya dinamis per-user (auth + DB); aturan "uncached data harus di dalam Suspense" hanya menambah friksi.
- Next 16: `middleware.ts` bernama **`proxy.ts`** (`node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md`).
- Skema DB di `src/db/schema/*`, Drizzle + libSQL. Lokal: `file:./local.db` (Turso saat produksi lewat `TURSO_DATABASE_URL`).
- Logika bisnis murni (poin, tenggat, kalender) di `src/lib/*` dan diuji dengan Vitest — tanpa DB.
- Mutasi lewat Server Actions di `src/actions/*`, selalu `await requirePermission("slug")`.
- Visual: dunia "buku tulis" dari mockup (token di `globals.css`), komponen primitif dari shadcn (`npx shadcn add`).

## Milestone

### M0 — Fondasi
- [x] Dependensi (drizzle, libsql, better-auth, zod, qrcode, vitest, papaparse, s3, web-push)
- [x] Skrip npm: typecheck, test, db:push, db:seed
- [x] Tema "buku tulis" (token, font, `globals.css`), shell layout (`(app)/layout.tsx`, `components/app-nav.tsx`, `lib/nav.ts`)
- [x] shadcn primitives: button input label card badge textarea select table tabs checkbox dialog sonner (tambah via `npx shadcn add`; jawab `n` bila diminta overwrite button)
- [x] Skema DB lengkap (§7) + migrasi
- [x] Seed: RBAC 4 peran + permission, aturan poin, badge, kategori, demo data
- [x] Better Auth username+password: login, ganti-password wajib, ganti username 1×, logout, proxy.ts, rate-limit 5/5mnt (diverifikasi via curl)
- [x] `can()` / `requirePermission()` + tes
- [x] Impor CSV + username generator + kartu login (cetak)
- [x] Master data CRUD (kelas, lokasi, kategori, barang, alat tulis)
- [x] Kalender sekolah: util + tes + UI admin (`/admin/kalender`)
- [x] QR: `lib/qr.ts`, `/q/[code]`, `/scan`, `/admin/qr` (generate, nonaktifkan, cetak via Ctrl+P)

### M1 — Lapor Fasilitas
- [x] Storage adapter S3 (+ fallback lokal dev), presign upload
- [x] Form laporan (kategori, foto ≤3, kompres klien), limit 5/hari
- [x] Halaman lokasi + "Saya juga mengalami ini"
- [x] Panel Sarpras: antrean, validasi, status, riwayat
- [x] Notifikasi in-app: `lib/notify.ts`, /notifikasi, polling 30 dtk (`PollRefresh`) + push fire-and-forget

### M2 — Pinjam & Kembali
- [x] Katalog, pinjam (self-service / approval), transaksi stok
- [x] Konfirmasi pengembalian + kondisi
- [x] Job: pengingat, terlambat + penalti (route cron aman)

### M3 — Poin & Koperasi
- [x] Ledger append-only + mesin aturan: `lib/points.ts` (`award`), dipakai laporan/pinjam/tugas/refund (tes ledger belum)
- [x] Misi tugas guru + validasi massal
- [x] Katalog alat tulis, redeem transaksional, kode klaim + QR, kedaluwarsa

### M4 — Profil & Leaderboard
- [x] Profil, badge engine, leaderboard kelas
- [x] Web Push (VAPID), PWA manifest + service worker offline read-only

## Log

- 2026-12-09 — Berkas dibuat. Scaffold awal: Next 16.5, shadcn (base-vega) + `button`, belum ada DB/auth.
- Dev DB: SQLite lokal `local.db` (`npm run db:push` lalu `npm run db:seed`). Login demo: admin | sari.sarpras | budi.guru | dewi.lestari | raka.pratama, password `kelasku123`.
- Tes sengaja minimal (`src/lib/core.test.ts`) untuk hemat token. `.env*` di-gitignore (kecuali `.env.example`); default dev ada di kode.
- Hook `guard-secrets` memblokir perintah yang menyebut berkas env lokal — jangan membuatnya lewat shell.
- Selesai: schema.ts, db/index.ts, seed.ts, lib/{rbac,auth,auth-client,session,ids,calendar}.ts, api/auth route. Berikutnya: tema + shadcn + halaman login/ganti-password + proxy.ts.
- Tema/shell/login/home siswa selesai & diverifikasi (dev server `npm run dev` port 3000). Tautan nav yang belum ada halamannya: /laporan, /pinjam, /misi, /tukar, /peringkat, /sarpras, /guru, /admin, /profil, /notifikasi, /scan. Berikutnya: QR (`/q/[code]`, `/scan`, cetak), lalu impor CSV, master data.
- M1 selesai (diverifikasi 200 OK via curl): lib/{storage,points,notify,audit}.ts, api/{upload,photo}, actions/reports.ts, halaman lokasi/laporan/laporan-baru/detail/sarpras. Upload foto lewat route server (bukan presigned langsung) — adapter punya `presignGet` utk S3. Catatan zsh: jangan pakai variabel `path` di shell. Berikutnya: M2 pinjam (halaman /pinjam, /pinjam/[id], /sarpras/pinjam, cron), lalu M3, M4, lalu admin (CSV, master data, kalender, cetak QR).
- M2 + M3 selesai (halaman 200 OK): actions/{loans,points}.ts, lib/{claims,calendar-db}.ts, api/cron (header `x-cron-secret`, default dev `dev-cron-secret`; jadwalkan tiap 15 mnt), halaman pinjam, sarpras/pinjam, misi, tukar, sarpras/klaim, guru. Berikutnya: M4 (badge engine, profil, peringkat, notifikasi, push, PWA) lalu admin (CSV impor, master data, kalender, QR cetak, matriks RBAC).
- M4 selesai (belum diverifikasi runtime): lib/{badges,push}.ts, profil, profil/[id], peringkat, notifikasi, manifest.ts, public/{sw.js,offline.html,icons}, api/push. SW hanya didaftarkan saat `NODE_ENV=production`. Push butuh VAPID di env (`npx web-push generate-vapid-keys`). Keputusan terbuka PRD #3 (leaderboard antar-kelas) & #7 (badge per semester): sementara total XP mentah & badge permanen. Berikutnya: admin (CSV impor+kartu login, master data, kalender, cetak QR, matriks RBAC), lalu gerbang build.
- Admin selesai: actions/admin.ts + /admin/{pengguna(impor CSV, kartu login, reset, peran, kenaikan kelas),master,kalender,qr,rbac}. Gerbang lulus: typecheck, lint (0 error), test (3), `npm run build`.
- **Status: semua milestone M0–M4 terimplementasi.** Belum diuji interaktif end-to-end di browser (hanya 200 OK via curl + build). Sisa/ide lanjutan: uji alur UI nyata (lapor→validasi→poin, pinjam→kembali, redeem→klaim), tes ledger/redeem, wali kelas view (`class.view_students` belum ada halaman), dashboard stok menipis (A-3), badge Bintang Kelas diuji, scheduler produksi, keputusan terbuka PRD (#1 hosting, #3, #4, #7).

- Perbaikan keamanan (review otomatis): validasi key foto (regex+unik), scope school_id di reset password/atur peran, open-redirect login, allowlist endpoint push + tidak boleh alihkan endpoint user lain, unit pinjam harus sesuai jenis barang. Catatan: server action lain yang menerima id (mis. validasi laporan) belum difilter school_id — aman untuk MVP satu sekolah, wajib saat multi-sekolah.
- A-3 (`/sarpras/stok`, peringatan stok menipis) dan halaman wali kelas (`/kelas`, scope `class.view_students`) selesai. Sisa: uji UI end-to-end, tes ledger/redeem, keputusan terbuka PRD.
- UI dikonversi ke shadcn: Select (SelectField), Checkbox (CheckField), Input, Textarea, Button (varian sun/mint/rose), Table, Badge. Button default type=submit (Base UI default-nya button). Diverifikasi: select + submit di /admin/qr membuat QR baru.
- Fitur tambahan (permintaan user): cetak QR tunggal (`/admin/qr/[id]`), rotasi kode QR (per-QR & semua, dengan dialog konfirmasi, kode lama langsung mati), kalender gaya Google (`/admin/kalender`, klik tanggal → dialog tambah/ubah/hapus libur), peran & izin editable (`/admin/rbac`: buat peran, centang izin, 🔸 terbatas scope, peran bawaan tak bisa dihapus, izin `rbac.*`/`user.manage` admin terkunci), audit log (`/admin/audit` + `lib/audit.ts`) dan log terstruktur pino (`lib/logger.ts`, JSON, redaksi password/token), template CSV (`/api/template/siswa|staf`), PJ lokasi & wali kelas di `/admin/master`. Izin baru: `rbac.manage`, `audit.view` (`npm run db:sync-rbac` menambah permission baru ke DB yang sudah ada).
- **PERINGATAN skema:** `drizzle-kit push` saat menambah kolom `is_system` membuat ulang tabel `roles` dan MENGHAPUS isi roles (+ yatim di role_permissions/user_roles). Dipulihkan dengan `./node_modules/.bin/tsx src/db/repair-rbac.ts`. Untuk perubahan skema berikutnya: backup `local.db` dulu, atau pakai `drizzle-kit generate` + `migrate`.
- Date picker shadcn (Popover+Calendar, locale id) menggantikan semua <input type=date>: komponen `components/date-picker.tsx`; kalender admin punya jump-picker bulan/tahun. Dibuat juga (belum dipakai di halaman): data-table.tsx, entity-dialog.tsx, password-input.tsx (dipakai), ui/command.tsx terpasang. Sisa dari permintaan sebelumnya: redesign Master data (tabs+edit+badge+aturan poin), tabel pengguna/kelas/stok dengan DataTable, command palette Ctrl+K.

## Batch: master data, tabel, palette, ikon admin (selesai)
- `/admin/master` dirombak: Tabs (Kelas, Lokasi, Kategori, Barang, Alat tulis, Penanggung jawab, Badge, Aturan poin), tiap tab `DataTable` + dialog tambah/ubah (`EntityDialog`) + hapus (dijaga referensi). Actions di `src/actions/master.ts` (`updateMasterAction`, `deleteMasterAction`, `addBadgeAction`, `addManagerAction`).
- `DataTable` (cari/filter/sort/paginasi) dipakai di: pengguna (+ `updateUserAction`), kelas, sarpras/stok, master data. Audit log sudah paginasi server.
- Command palette Ctrl/⌘+K (`components/command-palette.tsx`, `lib/nav.ts#paletteFor`, `/api/search` sadar izin).
- Menu Admin: ikon + deskripsi. Password reveal sudah di semua input password.

## Tour guide
- `lib/tour.ts#tourFor` (langkah sesuai izin/nav), `components/tour-guide.tsx` (spotlight via `data-tour`), `actions/tour.ts`, kolom `users.tour_done` (ALTER manual). Auto-start untuk pengguna baru; skip/selesai menyimpan flag; ulang lewat Pengaturan atau Ctrl+K → "Ulangi panduan" (event `kelasku:tour`).
- Race fix: `db/retry.ts` (retry SQLITE_BUSY + WAL), cron/loan/points memakai update bersyarat.
