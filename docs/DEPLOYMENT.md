# Catatan Deployment

Panduan men-deploy Kelasku ke produksi: **Turso** (database), **Cloudflare R2** (foto laporan), host Next.js (mis. Vercel), cron, dan Web Push.

## 1. Ringkasan komponen

| Komponen | Layanan (rekomendasi) | Env terkait |
|---|---|---|
| Aplikasi Next.js 16 | Vercel / Node host mana pun | `BETTER_AUTH_URL`, `NEXT_PUBLIC_SITE_URL` |
| Database | Turso (libSQL) | `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` |
| Foto laporan | Cloudflare R2 (S3-compatible) | `S3_*` |
| Auth | Better Auth (session cookie) | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` |
| Penjadwal | Scheduler eksternal → `/api/cron` | `CRON_SECRET` |
| Push notification | Web Push (VAPID) | `VAPID_*`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY` |

## 2. Variabel lingkungan produksi

```env
TURSO_DATABASE_URL=libsql://<db>-<org>.turso.io
TURSO_AUTH_TOKEN=<token>
BETTER_AUTH_SECRET=<acak 32+ karakter>      # openssl rand -base64 32
BETTER_AUTH_URL=https://kelasku.example.com  # origin publik, tanpa slash akhir
NEXT_PUBLIC_SITE_URL=https://kelasku.example.com
CRON_SECRET=<acak panjang>                   # JANGAN pakai default dev
S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
S3_REGION=auto
S3_BUCKET=kelasku-photos
S3_ACCESS_KEY_ID=<r2 access key>
S3_SECRET_ACCESS_KEY=<r2 secret>
VAPID_PUBLIC_KEY=<...>
VAPID_PRIVATE_KEY=<...>
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<sama dengan VAPID_PUBLIC_KEY>
```

Catatan:
- `NEXT_PUBLIC_*` ditanam saat **build**; ubah nilainya → build ulang.
- Bila `TURSO_DATABASE_URL` kosong, app memakai `file:./local.db` (hanya untuk dev; filesystem host serverless tidak persisten).
- Bila `S3_BUCKET` kosong, foto disimpan lokal di `.uploads/` (hanya dev).
- `CRON_SECRET` kosong → fallback `dev-cron-secret` (tidak aman di produksi).

## 3. Turso

```bash
turso db create kelasku --location <region-terdekat>
turso db show kelasku --url              # → TURSO_DATABASE_URL
turso db tokens create kelasku           # → TURSO_AUTH_TOKEN
```

Skema & data awal lewat skrip seeder (lihat [README](../README.md#seed-ke-turso-deploy)):

```bash
TURSO_DATABASE_URL=... TURSO_AUTH_TOKEN=... SEED_PASSWORD='<kuat>' ./scripts/seed-turso.sh
```

- `drizzle-kit push --force` dipakai skrip untuk membuat skema. Pada DB yang **sudah berisi data**, gunakan `--no-push` dan migrasi manual (push dapat membuat ulang tabel dan menghapus isinya — pernah terjadi pada tabel `roles`).
- Setelah menambah permission baru di kode: `npm run db:sync-rbac` (dengan env Turso) agar DB produksi ikut.
- Koneksi libSQL melewati wrapper `withBusyRetry` (`src/db/retry.ts`); aman untuk penulis bersamaan. Backup: `turso db shell kelasku .dump > backup.sql` atau fitur point-in-time Turso.
- Ganti semua password akun hasil seed setelah login pertama, atau impor pengguna sebenarnya via **Admin → Pengguna & impor CSV**.

## 4. Cloudflare R2

### 4.1 Bucket & kredensial

1. Dashboard → R2 → **Create bucket** (`kelasku-photos`). Biarkan **privat** (jangan aktifkan public access / `r2.dev`). Foto laporan memuat wajah/lokasi sekolah.
2. R2 → **Manage API tokens** → buat token **Object Read & Write**, batasi ke bucket tersebut. Salin Access Key ID & Secret.
3. Endpoint: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` (Account ID ada di dashboard). Region: `auto`.

### 4.2 Alur akses (penting untuk CORS)

```
Browser ──POST /api/upload──▶ Next.js ──PutObject──▶ R2      (server-side, tanpa CORS)
Browser ──GET /api/photo/<key>──▶ Next.js ──cek izin──▶ 302 presigned URL (300 dtk)
Browser <img> ──────────────────────────────────────────▶ R2  (muat gambar lewat redirect)
```

- Upload dilakukan **lewat server** (bukan presigned PUT dari browser), jadi **tidak perlu CORS untuk upload**.
- Tampilan foto memakai `<img src="/api/photo/...">` yang di-redirect ke presigned URL. Pemuatan `<img>` lintas-origin **tidak memerlukan CORS**.
- Karena itu konfigurasi CORS di bawah **opsional**; terapkan hanya bila nanti Anda memakai `fetch()`/canvas terhadap URL R2, atau beralih ke upload langsung dari browser.

### 4.3 CORS (opsional)

R2 → bucket → **Settings → CORS Policy**:

```json
[
  {
    "AllowedOrigins": ["https://kelasku.example.com"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Bila kelak beralih ke upload langsung (presigned PUT), tambahkan `"PUT"` pada `AllowedMethods`, batasi `AllowedHeaders` ke `["content-type"]`, dan tambahkan origin preview/dev (`http://localhost:3000`) hanya di bucket dev. Jangan gunakan `"*"` pada `AllowedOrigins` di produksi.

### 4.4 Lifecycle & biaya

- Opsional: aturan lifecycle untuk menghapus objek lama (mis. foto laporan > 1 tahun) via R2 → bucket → **Object lifecycle rules**.
- Batas unggahan di app: gambar saja, maks **3 MB** (`src/app/api/upload/route.ts`). Di Vercel, batas body fungsi 4,5 MB sehingga masih aman.
- Egress R2 gratis; biaya hanya penyimpanan & operasi.

### 4.5 Uji cepat

```bash
aws s3 ls s3://kelasku-photos --endpoint-url "$S3_ENDPOINT"   # kredensial benar
```

Lalu buat laporan dengan foto di app dan pastikan foto tampil di detail laporan.

## 5. Host aplikasi (contoh Vercel)

1. Import repo; framework Next.js terdeteksi otomatis. Build: `npm run build`.
2. Isi semua env pada §2 (Production). `BETTER_AUTH_URL` = domain final (tambahkan domain kustom lebih dulu).
3. Setelah deploy, uji: `/login`, buat laporan + foto, `/robots.txt`, `/sitemap.xml`, `/opengraph-image`.
4. Pastikan HTTPS aktif — service worker, Web Push, dan cookie `secure` Better Auth memerlukannya.

Catatan serverless:
- Rate limit login Better Auth tersimpan **di memori** per instance; pada serverless efeknya longgar. Untuk perlindungan brute-force yang ketat, pindahkan ke penyimpanan bersama (DB/`secondaryStorage`) atau pasang rate limit di edge (Cloudflare/WAF).
- Service worker hanya terdaftar bila `NODE_ENV=production`.

## 6. Cron (`/api/cron`)

Endpoint melakukan pengingat jatuh tempo, denda keterlambatan, dan penutupan pinjaman; semua langkah idempoten. Jadwalkan **tiap 15 menit**:

```bash
curl -fsS -H "x-cron-secret: $CRON_SECRET" https://kelasku.example.com/api/cron
```

Penting: Vercel Cron mengirim `Authorization: Bearer <CRON_SECRET>`, **bukan** header `x-cron-secret`, sehingga cron bawaan Vercel akan ditolak (401) tanpa penyesuaian. Gunakan scheduler eksternal yang bisa menyetel header (GitHub Actions `schedule`, cron-job.org, Cloudflare Workers Cron Trigger), atau ubah route agar menerima header Bearer.

Contoh GitHub Actions (`.github/workflows/cron.yml`):

```yaml
on:
  schedule: [{ cron: "*/15 * * * *" }]
jobs:
  tick:
    runs-on: ubuntu-latest
    steps:
      - run: curl -fsS -H "x-cron-secret: ${{ secrets.CRON_SECRET }}" "${{ secrets.APP_URL }}/api/cron"
```

## 7. Web Push (VAPID)

```bash
npx web-push generate-vapid-keys
```

Simpan public key ke `VAPID_PUBLIC_KEY` **dan** `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (build ulang), private key ke `VAPID_PRIVATE_KEY`. Tanpa kunci, push dinonaktifkan dan notifikasi dalam-app tetap jalan. Subject VAPID saat ini `mailto:admin@kelasku.local` di `src/lib/push.ts` — ganti dengan email kontak sebenarnya.

## 8. Checklist go-live

- [ ] Env produksi lengkap; `BETTER_AUTH_SECRET` & `CRON_SECRET` acak dan unik
- [ ] Turso: skema + seed (dengan `SEED_PASSWORD` kuat) / impor pengguna nyata
- [ ] Password akun demo diganti atau akun dihapus
- [ ] R2 bucket privat, token terbatas ke bucket, foto laporan bisa diunggah & tampil
- [ ] Scheduler memanggil `/api/cron` (cek respons 200, bukan 401)
- [ ] Domain HTTPS; `BETTER_AUTH_URL` & `NEXT_PUBLIC_SITE_URL` sesuai domain
- [ ] OG image / robots / sitemap diakses tanpa redirect ke login
- [ ] (Opsional) VAPID untuk push, backup Turso terjadwal
