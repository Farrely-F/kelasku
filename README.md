# Kelasku

PWA ekosistem sekolah berbahasa Indonesia: siswa melaporkan kerusakan fasilitas, meminjam barang sekolah, mengumpulkan poin & badge, lalu menukarnya dengan alat tulis. Tampilannya bergaya buku tulis yang playful namun tetap bersih.

| Login | Beranda admin |
|---|---|
| ![Login](docs/screenshots/01-login.png) | ![Beranda admin](docs/screenshots/02-beranda-admin.png) |

## Fitur

- **Laporan fasilitas** — foto + lokasi (via QR), validasi petugas sarpras, poin otomatis.
- **Peminjaman barang** — ajukan, setujui, kembalikan; denda keterlambatan otomatis (cron), pengingat, riwayat per siswa dan per sekolah. Aman dari race condition (update bersyarat + retry SQLITE_BUSY).
- **Gamifikasi** — saldo poin, XP semester, streak, badge, misi/penugasan guru, peringkat, tukar poin dengan alat tulis (klaim berkode).
- **RBAC fleksibel** — peran & izin dapat diatur (dengan scope), audit log, scoping per sekolah.
- **Admin** — master data (kelas, lokasi, kategori, barang, alat tulis, penanggung jawab, badge, aturan poin), impor pengguna CSV + kartu login, kalender libur, QR (cetak & rotasi).
- **UX** — tabel dengan cari/filter/urut/paginasi, select yang bisa dicari, command palette (`Ctrl/⌘ + K`), tour guide per peran (bisa dilewati & diulang), PWA (offline page, push).
- **SEO** — metadata, OG image, favicon, `robots`, `sitemap`, manifest.

## Tangkapan layar

### Admin (desktop)

| Menu admin | Master data |
|---|---|
| ![Menu admin](docs/screenshots/03-admin-menu.png) | ![Master data](docs/screenshots/04-master-data.png) |

| Pengguna | Persetujuan pinjam |
|---|---|
| ![Pengguna](docs/screenshots/05-pengguna.png) | ![Persetujuan pinjam](docs/screenshots/06-persetujuan-pinjam.png) |

| Stok | Peringkat |
|---|---|
| ![Stok](docs/screenshots/07-stok.png) | ![Peringkat](docs/screenshots/08-peringkat.png) |

![Command palette](docs/screenshots/09-palette.png)

### Siswa (mobile)

| Beranda | Misi | Riwayat pinjam | Lapor |
|---|---|---|---|
| <img src="docs/screenshots/m1-beranda-siswa.png" width="200"> | <img src="docs/screenshots/m2-misi.png" width="200"> | <img src="docs/screenshots/m3-riwayat.png" width="200"> | <img src="docs/screenshots/m4-lapor.png" width="200"> |

## Teknologi

Next.js 16 (App Router) · React · Tailwind + shadcn (base-vega) · Drizzle ORM + libSQL/SQLite (Turso di produksi) · Better Auth · S3-compatible storage · Web Push · Vitest.

## Menjalankan

```bash
npm install
cp .env.example .env.local   # isi BETTER_AUTH_SECRET, dsb.
npm run db:push              # buat skema (SQLite lokal: local.db)
npm run db:seed              # data demo
npm run dev                  # http://localhost:3000
```

Akun demo (password `kelasku123`): `admin`, `sari.sarpras`, `budi.guru`, `dewi.lestari`, `raka.pratama`.

### Variabel lingkungan

Lihat [`.env.example`](.env.example): database (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`), auth (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`), `CRON_SECRET`, storage S3, kunci VAPID, dan `NEXT_PUBLIC_SITE_URL`.

### Skrip

| Perintah | Fungsi |
|---|---|
| `npm run dev` / `build` / `start` | Jalankan, bangun, sajikan |
| `npm run typecheck` / `lint` / `test` | Pemeriksaan kualitas |
| `npm run db:push` / `db:seed` | Skema & data demo |
| `npm run db:sync-rbac` | Tambah izin baru ke DB yang sudah ada |

### Seed ke Turso (deploy)

```bash
TURSO_DATABASE_URL=libsql://<db>.turso.io TURSO_AUTH_TOKEN=<token> \
SEED_PASSWORD='<password-kuat>' ./scripts/seed-turso.sh   # --yes, --no-push, --env-file <berkas>
```

Menyelaraskan skema lalu seed; hanya berjalan bila DB masih kosong. `SEED_PASSWORD` wajib (min. 8 karakter).

> Hati-hati: `drizzle-kit push` dapat membuat ulang tabel saat kolom berubah. Backup `local.db` dulu.

### Cron

Jadwalkan `GET /api/cron` tiap ±15 menit dengan header `x-cron-secret: $CRON_SECRET` (pengingat & denda keterlambatan).

## Dokumentasi

- [`docs/PRD.md`](docs/PRD.md) — kebutuhan produk
- [`docs/PROGRESS.md`](docs/PROGRESS.md) — log pengerjaan & keputusan
