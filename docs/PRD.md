# PRD — Kelasku

| | |
|---|---|
| Versi | 0.1 (draft MVP) |
| Tanggal | 2026-12-09 |
| Cakupan | Pilot satu sekolah, satu semester |
| Bahasa | UI & dokumen: Bahasa Indonesia · kode, nama tabel, route, commit: konvensi bahasa Inggris |

---

## 1. Ringkasan

Kelasku adalah web app (PWA) sekolah untuk tiga hal yang saat ini berjalan lewat kertas dan omongan:

1. **Lapor kerusakan fasilitas** ke Sarpras dan memantau progresnya.
2. **Pinjam–kembali inventaris** (alat olahraga, alat lab, proyektor, kabel) dengan jejak yang jelas.
3. **Poin** dari perilaku baik (tugas tepat waktu, laporan valid, pengembalian tepat waktu) yang bisa ditukar alat tulis di koperasi.

Titik masuk utamanya adalah **QR yang ditempel di ruang dan barang**: scan → langsung ke form yang tepat.

### Masalah yang diselesaikan

- Kerusakan kelas (spidol habis, lampu mati, AC rusak) lambat sampai ke Sarpras, dan pelapor tidak tahu tindak lanjutnya.
- Barang pinjaman sering terlambat kembali atau hilang tanpa catatan siapa peminjam terakhir.
- Tidak ada insentif konkret bagi siswa untuk merawat fasilitas dan disiplin waktu.

### Tujuan pilot (1 semester)

| Metrik | Target |
|---|---|
| Siswa aktif bulanan (login ≥1× per bulan) | ≥ 70% |
| Median waktu laporan *Dilaporkan → Selesai* | < 3 hari sekolah |
| Peminjaman yang kembali terlambat | < 10% |
| Siswa yang pernah redeem ≥1× | ≥ 50% |

Target bersifat awal dan direvisi setelah pilot.

---

## 2. Pengguna & Peran

| Peran | Siapa | Perangkat utama |
|---|---|---|
| **Siswa** | Seluruh siswa aktif | HP (PWA) |
| **Guru** | Guru mapel / wali kelas | HP atau desktop |
| **Sarpras** | Staf sarana-prasarana, juga petugas koperasi/meja piket | Desktop + HP untuk scan |
| **Admin** | Operator sekolah (master data, akun, kalender) | Desktop |

Satu user boleh punya lebih dari satu peran (mis. guru yang juga Sarpras).

### Atribut ber-scope (bukan peran)

- **Penanggung jawab lokasi** — user (biasanya guru lab/olahraga) yang ditunjuk untuk satu lokasi; boleh menyetujui peminjaman barang di lokasi itu. Sarpras selalu bisa menyetujui sebagai cadangan.
- **Wali kelas** — guru yang terhubung ke satu kelas; mendapat akses lihat data siswa kelasnya. *(Perlu konfirmasi — lihat §12.)*

---

## 3. Arsitektur & Stack

![Kelasku tech stack](diagrams/stack.png)

> Versi interaktif: [`diagrams/stack.html`](diagrams/stack.html) · versi gelap: [`diagrams/stack-dark.png`](diagrams/stack-dark.png)

| Lapisan | Pilihan | Catatan |
|---|---|---|
| Framework | **Next.js 16** (App Router, Server Actions) + shadcn/ui | Sudah ada di repo. Satu codebase untuk siswa & panel staf. |
| Database | **Turso** (libSQL/SQLite) | Kolom `school_id` di tabel inti agar bisa multi-sekolah nanti. |
| ORM | **Drizzle** (driver libSQL) | Skema + migrasi + seed. |
| Auth | **Better Auth** — username + password | RBAC berbasis tabel di DB (lihat §4). |
| File | **Cloudflare R2** lewat adapter **S3-compatible** | Interface `StorageAdapter` (put/get/delete/presign) sehingga provider bisa diganti (MinIO, S3, Supabase Storage). Upload langsung dari klien via presigned URL. |
| Notifikasi | In-app + **Web Push** (VAPID, service worker) | WhatsApp/email di backlog. |
| Job terjadwal | Scheduler (cron) memanggil route internal | Lihat §9.3. |
| Hosting | **Belum diputuskan** (Vercel atau VPS sekolah) | Syarat: HTTPS (wajib untuk kamera & push), cron, env secrets. |

Update status "real-time" memakai **polling ringan** (mis. 15–30 dtk saat halaman aktif + refetch saat fokus). Tidak memakai WebSocket/SSE agar tetap jalan di serverless.

---

## 4. Autentikasi & RBAC

### 4.1 Login

- Login dengan **username + password**. NIS/NIP disimpan sebagai data profil, **tidak** dipakai untuk login.
- Tidak ada pendaftaran mandiri. Akun dibuat Admin lewat **impor CSV** (§8.3).
- Username dibuat otomatis: `namadepan.namabelakang`, ditambah angka jika bentrok (`budi.santoso2`). User boleh mengganti username sekali.
- Password sementara dibuat sistem; **wajib ganti** saat login pertama. Admin bisa mereset password.
- Rate-limit percobaan login (mis. 5 gagal → jeda 5 menit).

### 4.2 Model data RBAC

Tabel: `roles`, `permissions`, `role_permissions`, `user_roles`. Di-*seed* dengan 4 peran default.

- Kode **selalu memeriksa permission**, bukan nama peran: `can(user, "report.update_status")`.
- Permission ber-scope (lokasi, kelas) dicek tambahan terhadap relasi penanggung jawab / wali kelas.
- MVP: Admin **menetapkan peran ke user** dan **melihat** matriks permission (read-only). Editor peran/permission lewat UI masuk backlog.

### 4.3 Matriks permission (seed default)

| Permission | Siswa | Guru | Sarpras | Admin |
|---|:-:|:-:|:-:|:-:|
| `report.create` | ✅ | ✅ | ✅ | — |
| `report.view_own` | ✅ | ✅ | ✅ | — |
| `report.view_all` | — | — | ✅ | ✅ |
| `report.validate` (Valid/Duplikat/Tidak Valid) | — | — | ✅ | — |
| `report.update_status` | — | — | ✅ | — |
| `loan.borrow` | ✅ | ✅ | — | — |
| `loan.approve` | — | 🔸 lokasi | ✅ | — |
| `loan.confirm_return` | — | 🔸 lokasi | ✅ | — |
| `inventory.manage` (barang, unit, stok) | — | — | ✅ | ✅ |
| `assignment.manage` (misi tugas) | — | ✅ | — | — |
| `points.award_assignment` | — | ✅ | — | — |
| `points.award_activity` (poin keaktifan) | — | ✅ | — | — |
| `store.redeem` | ✅ | — | — | — |
| `store.manage` (katalog alat tulis, stok) | — | — | ✅ | ✅ |
| `store.fulfill_claim` (scan kode klaim) | — | — | ✅ | — |
| `leaderboard.view` | ✅ | ✅ | ✅ | ✅ |
| `class.view_students` | — | 🔸 wali kelas | — | ✅ |
| `user.manage` (impor, reset, peran) | — | — | — | ✅ |
| `master.manage` (kelas, lokasi, kategori, QR, aturan poin, badge, kalender) | — | — | sebagian¹ | ✅ |
| `rbac.view` | — | — | — | ✅ |

🔸 = hanya dalam scope (lokasi yang menjadi tanggung jawabnya / kelas perwaliannya).
¹ Sarpras mengelola kategori kerusakan, katalog barang, dan katalog alat tulis; Admin mengelola sisanya.

---

## 5. Fitur

Setiap modul berisi user story + kriteria penerimaan (AC).

### 5.1 Beranda & Scan QR

```mermaid
flowchart TD
    A["Scan QR (kamera HP / in-app)"] --> B["Buka https://host/q/KODE"]
    M["Input kode manual"] --> B
    B --> C{"Sudah login?"}
    C -- tidak --> L["Login, lalu kembali ke /q/KODE"] --> D
    C -- ya --> D{"Jenis QR"}
    D -- Lokasi --> E["Halaman lokasi: laporan terbuka di ruang ini"]
    E --> E1["'Saya juga mengalami ini'"]
    E --> E2["Form laporan baru (lokasi terisi)"]
    E --> E3["Barang yang bisa dipinjam di lokasi ini"]
    D -- "Unit barang" --> F{"Status unit"}
    F -- Tersedia --> F1["Form pinjam"]
    F -- "Dipinjam oleh saya" --> F2["Ajukan pengembalian"]
    F -- Lainnya --> F3["Info status + peminjam saat ini (staf)"]
    D -- "Jenis barang (massal)" --> G["Form pinjam: pilih jumlah"]
    D -- "Kode klaim (staf)" --> H["Konfirmasi pengambilan alat tulis"]
```

**QR payload:** URL dengan kode pendek acak, `https://<host>/q/<code>` (bukan ID database). Konsekuensinya: kamera bawaan HP juga bisa membuka, dan kode yang sama dipakai untuk input manual.

| ID | Story | AC |
|---|---|---|
| H-1 | Sebagai siswa, saya scan QR di dinding kelas untuk langsung lapor. | Scanner in-app memakai kamera belakang; fallback input kode manual; QR tidak dikenal → pesan jelas. |
| H-2 | Sebagai siswa, saya melihat ringkasan di beranda. | Menampilkan **Saldo Poin**, **XP semester**, jumlah laporan aktif + status terakhir, barang yang sedang dipinjam + tenggat terdekat (merah jika terlambat). |
| H-3 | Sebagai siswa, saya punya tombol pintas. | 4 tombol: Lapor Fasilitas, Pinjam Barang, Misi Poin, Tukar Alat Tulis. |
| H-4 | Sebagai staf, beranda saya sesuai peran. | Sarpras: antrean laporan + permintaan pinjam menunggu persetujuan + klaim hari ini. Guru: misi tugas yang perlu divalidasi. |

### 5.2 Lapor Fasilitas

```mermaid
stateDiagram-v2
    [*] --> Dilaporkan
    Dilaporkan --> Diproses: Sarpras validasi = Valid
    Dilaporkan --> Ditolak: Tidak Valid
    Dilaporkan --> Digabung: Duplikat (merge ke laporan induk)
    Diproses --> Selesai: perbaikan selesai + catatan
    Selesai --> [*]
    Ditolak --> [*]
    Digabung --> [*]
```

| ID | Story | AC |
|---|---|---|
| R-1 | Sebagai siswa, saya mengirim laporan dengan kategori, deskripsi, dan foto. | Lokasi wajib (otomatis dari QR atau dipilih). Kategori dari master data (spidol, proyektor, AC/kipas, kursi/meja, lampu, …, **Lainnya** → deskripsi wajib). Maks **3 foto**, dikompres di klien ±1280px. |
| R-2 | Sebelum membuat laporan, saya melihat laporan yang masih terbuka di ruang itu. | Jika masalah sama sudah ada, tombol **"Saya juga mengalami ini"** menambahkan saya sebagai pendukung (tanpa laporan baru, tanpa poin). |
| R-3 | Sebagai Sarpras, saya memvalidasi laporan. | Pilihan: **Valid** (→ Diproses), **Duplikat** (pilih laporan induk; digabung), **Tidak Valid** (wajib alasan → Ditolak). |
| R-4 | Sebagai Sarpras, saya memperbarui progres. | Ubah status + catatan tindak lanjut (riwayat tersimpan berurutan, ber-timestamp). Pelapor & pendukung mendapat notifikasi setiap perubahan. |
| R-5 | Sebagai siswa, saya melihat riwayat laporan saya dan kondisi kelas saya saat ini. | Daftar laporan milik saya (filter status). Halaman lokasi menampilkan laporan terbuka di ruang itu. |
| R-6 | Poin diberikan otomatis. | Saat divalidasi Valid: +5. Jika pelapor **pertama** untuk masalah itu (induk, bukan duplikat): +10 (menggantikan +5). |
| R-7 | Anti-spam. | Maks **5 laporan per siswa per hari**. Laporan Tidak Valid berulang tercatat di profil (dapat dilihat Sarpras). |

### 5.3 Pinjam & Kembali

Dua jenis barang:

- **Barang per unit** — dilacak satu per satu, punya QR sendiri (proyektor, mikroskop).
- **Barang massal** — per jenis dengan jumlah stok, satu QR per jenis (bola basket ×5, kabel HDMI ×4).

Setiap jenis barang punya flag **`requires_approval`** dan **durasi pinjam**.

```mermaid
stateDiagram-v2
    [*] --> Diajukan: requires_approval = true
    [*] --> Dipinjam: self-service
    Diajukan --> Dipinjam: disetujui (PJ lokasi / Sarpras)
    Diajukan --> Ditolak: ditolak + alasan
    Dipinjam --> Terlambat: lewat tenggat (job)
    Dipinjam --> MenungguCek: siswa ajukan kembali
    Terlambat --> MenungguCek: siswa ajukan kembali
    MenungguCek --> Selesai: petugas cek kondisi
    Selesai --> [*]
    Ditolak --> [*]
```

| ID | Story | AC |
|---|---|---|
| L-1 | Sebagai siswa, saya melihat katalog barang pinjaman. | Filter kategori/lokasi; status **Tersedia / Dipinjam / Perbaikan / Hilang**; barang massal menampilkan sisa stok. |
| L-2 | Sebagai siswa, saya meminjam lewat scan QR. | Self-service → langsung Dipinjam, waktu pinjam & tenggat tercatat. Perlu persetujuan → status Diajukan, penanggung jawab lokasi & Sarpras dinotifikasi. |
| L-3 | Tenggat default. | **Hari yang sama pukul 15.00**; per jenis barang bisa diatur hingga N hari sekolah (mengikuti kalender §8.4). |
| L-4 | Pengembalian selalu dicek petugas. | Petugas (Sarpras / PJ lokasi) scan QR barang atau pilih dari daftar, lalu pilih kondisi: **Baik / Rusak Ringan / Rusak Berat / Hilang**, + catatan opsional. |
| L-5 | Barang rusak/hilang. | Rusak → unit berstatus **Perbaikan**; Hilang → **Hilang** (keduanya tidak bisa dipinjam). Insiden tercatat dengan peminjam. Penalti saldo sesuai aturan poin. **Ganti rugi uang di luar aplikasi.** |
| L-6 | Pengingat. | Notifikasi **1 jam sebelum tenggat**; saat terlambat, **1× per hari** sampai dikembalikan. |
| L-7 | Poin. | Kembali tepat waktu + kondisi Baik: **+3**. Terlambat: tanpa bonus, saldo **−2/hari, maks −10**. |
| L-8 | Konsistensi stok. | Pengurangan stok barang massal dalam transaksi; dua siswa tidak bisa meminjam unit/stok terakhir yang sama. |

### 5.4 Poin & Koperasi

**Dua angka terpisah:**

| | Saldo Poin | XP |
|---|---|---|
| Bertambah saat | dapat poin | dapat poin (jumlah sama) |
| Berkurang saat | redeem, penalti | **tidak pernah** |
| Dipakai untuk | menukar alat tulis | leaderboard & badge |
| Reset | tidak (dibawa antar semester) | tiap awal semester |
| Batas bawah | 0 (tidak bisa minus) | — |

Semua mutasi dicatat di **ledger poin** (append-only): jenis, jumlah, sumber (laporan/peminjaman/tugas/redeem/manual), pemberi, alasan, waktu.

**Aturan poin (dapat diubah Admin; nilai default):**

| Kode aturan | Kejadian | Saldo | XP |
|---|---|---|---|
| `assignment_on_time` | Tugas dikumpulkan tepat waktu (validasi guru) | +10 | +10 |
| `report_valid` | Laporan divalidasi Valid | +5 | +5 |
| `report_first` | Pelapor pertama (menggantikan `report_valid`) | +10 | +10 |
| `loan_on_time` | Kembali tepat waktu, kondisi Baik | +3 | +3 |
| `loan_late` | Terlambat, per hari (maks −10) | −2 | 0 |
| `loan_damaged` / `loan_lost` | Rusak / hilang | dapat diatur | 0 |
| `activity` | Poin keaktifan ad-hoc dari guru | sesuai input (dengan batas) | sama |

| ID | Story | AC |
|---|---|---|
| P-1 | Sebagai guru, saya membuat **Misi Tugas** untuk satu kelas. | Judul, mapel, kelas, tenggat. Muncul di halaman Misi Poin siswa kelas itu. |
| P-2 | Sebagai guru, saya memvalidasi pengumpulan dengan cepat. | Daftar siswa kelas + centang massal "tepat waktu" → poin masuk sekaligus. Bisa dibatalkan (membuat entri ledger pembalik). |
| P-3 | Sebagai guru, saya memberi poin keaktifan. | Alasan wajib; batas per guru per hari (default 50 poin) dan per siswa per hari. |
| P-4 | Sebagai siswa, saya melihat misi yang tersedia. | Halaman Misi Poin: misi tugas aktif, cara lain mendapat poin (laporan, pengembalian tepat waktu). |
| P-5 | Sebagai siswa, saya menukar poin dengan alat tulis. | Katalog (pulpen, pensil, penghapus, stabilo, buku tulis, penggaris, …) dengan harga poin & stok. Saldo kurang → tombol nonaktif. Batas penukaran **per item per minggu**. |
| P-6 | Kode klaim. | Saat redeem: saldo dipotong, stok **direservasi** dalam satu transaksi, dibuat **kode 6 karakter + QR**, berlaku **3 hari sekolah**. |
| P-7 | Pengambilan. | Petugas scan/ketik kode → tandai Diambil. Kedaluwarsa atau dibatalkan siswa → saldo & stok dikembalikan otomatis. |

```mermaid
stateDiagram-v2
    [*] --> Aktif: redeem (saldo dipotong, stok direservasi)
    Aktif --> Diambil: petugas scan kode
    Aktif --> Dibatalkan: siswa membatalkan
    Aktif --> Kedaluwarsa: lewat 3 hari sekolah (job)
    Dibatalkan --> [*]: refund saldo + stok
    Kedaluwarsa --> [*]: refund saldo + stok
    Diambil --> [*]
```

### 5.5 Profil, Badge & Leaderboard

| ID | Story | AC |
|---|---|---|
| B-1 | Sebagai siswa, saya melihat profil saya. | Saldo, XP, riwayat ledger poin, streak tugas tepat waktu, badge yang dimiliki + progres badge berikutnya. |
| B-2 | Profil siswa lain. | Hanya **nama, kelas, badge**. Riwayat poin tidak terlihat. |
| B-3 | Peringkat antar-kelas. | Total XP semester anggota kelas, terlihat semua user. Opsional: dinormalisasi per jumlah siswa (lihat §12). |
| B-4 | Peringkat dalam kelas. | Siswa hanya melihat **top 10 kelasnya sendiri**. Tidak ada peringkat individu se-sekolah. |

**Badge (seed, kosmetik — tidak memberi poin):**

| Badge | Syarat |
|---|---|
| Pelapor Teliti | 5 laporan Valid |
| Pelapor Pertama | 3× menjadi pelapor pertama |
| Selalu Tepat Waktu | Streak 10 tugas tepat waktu |
| Peminjam Tertib | 10 pengembalian tepat waktu dengan kondisi Baik |
| XP 100 / 250 / 500 / 1000 | Tonggak XP (bertingkat) |
| Bintang Kelas | XP tertinggi di kelasnya dalam satu bulan (dihitung job bulanan) |

Nama dan ambang badge adalah data seed, bisa diganti tanpa mengubah kode.

### 5.6 Panel Sarpras & Guru

| ID | Story | AC |
|---|---|---|
| A-1 | Dashboard Sarpras: antrean laporan. | Tabel laporan dengan filter status/lokasi/kategori, urut tertua dulu; aksi validasi & ubah status langsung dari tabel/detail. |
| A-2 | Dashboard Sarpras: peminjaman. | Permintaan menunggu persetujuan, barang sedang dipinjam, daftar terlambat, konfirmasi pengembalian. |
| A-3 | Dashboard Sarpras: stok. | Stok inventaris (per unit & massal) dan stok alat tulis; peringatan stok menipis (ambang per item). |
| A-4 | Dashboard Sarpras: klaim. | Daftar klaim aktif hari ini + scanner kode klaim. |
| A-5 | Panel validasi guru. | Lihat §5.4 P-1..P-3. Dioptimalkan untuk sedikit klik: pilih kelas → centang → simpan. |

---

## 6. Notifikasi

Kanal: **in-app** (selalu, kanal yang dijamin) + **Web Push** (jika diizinkan).

> Web Push di iOS hanya bekerja setelah PWA di-*install* ke Home Screen. Onboarding perlu mengajak siswa meng-install.

| Kejadian | Penerima |
|---|---|
| Status laporan berubah | Pelapor + pendukung |
| Laporan baru masuk | Sarpras |
| Permintaan pinjam butuh persetujuan | PJ lokasi + Sarpras |
| Permintaan pinjam disetujui/ditolak | Peminjam |
| 1 jam sebelum tenggat / terlambat (1×/hari) | Peminjam |
| Poin masuk / penalti | Siswa |
| Kode klaim akan kedaluwarsa (H-1) / kedaluwarsa | Siswa |
| Badge baru | Siswa |

---

## 7. Model Data Inti

Semua tabel inti memiliki `school_id`.

```mermaid
erDiagram
    SCHOOL ||--o{ USER : has
    SCHOOL ||--o{ CLASSROOM : has
    SCHOOL ||--o{ LOCATION : has
    USER }o--o{ ROLE : "user_roles"
    ROLE }o--o{ PERMISSION : "role_permissions"
    CLASSROOM ||--o{ USER : "siswa anggota"
    CLASSROOM |o--o| USER : "wali kelas"
    LOCATION }o--o{ USER : "penanggung jawab"
    LOCATION ||--o{ REPORT : "lokasi"
    REPORT_CATEGORY ||--o{ REPORT : kategori
    USER ||--o{ REPORT : melapor
    REPORT ||--o{ REPORT : "duplikat dari"
    REPORT ||--o{ REPORT_UPDATE : riwayat
    REPORT ||--o{ REPORT_PHOTO : foto
    REPORT }o--o{ USER : "pendukung"
    ITEM_TYPE ||--o{ ITEM_UNIT : "unit (jika per unit)"
    LOCATION ||--o{ ITEM_TYPE : disimpan
    USER ||--o{ LOAN : meminjam
    ITEM_TYPE ||--o{ LOAN : "jenis"
    ITEM_UNIT |o--o{ LOAN : "unit"
    QR_CODE }o--|| LOCATION : "target"
    ASSIGNMENT }o--|| CLASSROOM : untuk
    ASSIGNMENT ||--o{ ASSIGNMENT_COMPLETION : validasi
    USER ||--o{ POINT_LEDGER : mutasi
    POINT_RULE ||--o{ POINT_LEDGER : aturan
    STORE_ITEM ||--o{ REDEMPTION : ditukar
    USER ||--o{ REDEMPTION : menukar
    BADGE ||--o{ USER_BADGE : dimiliki
    USER ||--o{ USER_BADGE : memiliki
    USER ||--o{ NOTIFICATION : menerima
    USER ||--o{ PUSH_SUBSCRIPTION : perangkat
    SCHOOL ||--o{ TERM : semester
    SCHOOL ||--o{ HOLIDAY : libur
```

Catatan:

- `QR_CODE` polimorfik: target bisa `location`, `item_unit`, atau `item_type` (`target_type` + `target_id`), dengan kolom `code` unik.
- Saldo & XP disimpan sebagai kolom terhitung pada user (cache) **dan** dapat direkonstruksi dari `POINT_LEDGER`.
- XP per semester: ledger memiliki `term_id`.

---

## 8. Admin & Master Data

### 8.1 Master data

Dikelola Admin (dan Sarpras untuk bagian katalog): kelas, lokasi/ruang, kategori kerusakan, jenis & unit barang (flag `requires_approval`, durasi pinjam), katalog alat tulis (harga poin, stok, batas mingguan), aturan poin, badge.

### 8.2 QR

- Admin membuat QR untuk lokasi, unit barang, dan jenis barang massal.
- **Cetak lembar QR** (PDF/print view) berisi QR + nama + kode manual.
- QR bisa dinonaktifkan/diganti (mis. stiker rusak) tanpa mengubah data target.

### 8.3 Onboarding akun & kenaikan kelas

- **Impor CSV** siswa (nama, NIS, kelas) dan guru/staf (nama, NIP, peran). Validasi baris + laporan error per baris.
- **Cetak kartu login per kelas** (username + password sementara).
- **Kenaikan kelas massal** di awal tahun ajaran: X→XI, XI→XII, XII→alumni (akun alumni dinonaktifkan).

### 8.4 Kalender sekolah

- Tanggal mulai/akhir semester (`TERM`).
- Hari sekolah: Senin–Jumat (Sabtu bisa diaktifkan).
- Daftar tanggal libur (manual).
- Dipakai untuk: masa berlaku kode klaim, tenggat pinjam multi-hari, metrik "hari sekolah", reset XP.

---

## 9. Kebutuhan Non-Fungsional

### 9.1 PWA & offline

- Installable (manifest, ikon, service worker).
- Offline: **app shell + data terakhir di-cache (read-only)** + banner "Sedang offline". Aksi tulis dinonaktifkan saat offline.

### 9.2 Keamanan & privasi (pengguna di bawah umur)

- Semua aksi server memeriksa permission (§4).
- Foto disimpan privat di R2; ditampilkan via URL bertanda tangan berumur pendek.
- Tidak menampilkan riwayat poin/aktivitas siswa ke siswa lain.
- Audit log untuk aksi staf: ubah status laporan, validasi, beri poin, konfirmasi pengembalian, reset password.
- Kamera hanya diakses di halaman scanner, atas izin pengguna.

### 9.3 Job terjadwal

Karena hosting belum diputuskan, ini adalah **syarat**: platform harus bisa menjalankan cron yang memanggil route internal yang diamankan dengan secret.

| Job | Frekuensi |
|---|---|
| Pengingat tenggat pinjam (1 jam sebelum) | tiap 15 menit |
| Tandai terlambat + penalti harian + pengingat | harian (setelah jam sekolah) |
| Kedaluwarsa kode klaim + refund | harian |
| Badge "Bintang Kelas" | bulanan |
| Reset XP / tutup semester | sesuai `TERM` |

### 9.4 Konsistensi data

- Redeem (potong saldo + reservasi stok + buat kode) dan peminjaman barang massal berjalan dalam **satu transaksi**.
- Ledger poin append-only; koreksi dengan entri pembalik, tidak menghapus/mengedit.

### 9.5 Performa & perangkat

- Target HP Android kelas menengah ke bawah; halaman siswa ringan, gambar dikompres.
- Panel staf dioptimalkan untuk desktop, tetap bisa dipakai di HP untuk scan.

---

## 10. Rencana Rilis (usulan)

| Tahap | Isi |
|---|---|
| **M0 — Fondasi** | Skema DB + seed RBAC, auth username, impor CSV, master data, kalender, generator & cetak QR |
| **M1 — Lapor Fasilitas** | Scan QR lokasi, form laporan + foto (R2), validasi & status Sarpras, notifikasi in-app |
| **M2 — Pinjam & Kembali** | Katalog, pinjam self-service/approval, konfirmasi pengembalian + kondisi, pengingat & cron |
| **M3 — Poin & Koperasi** | Ledger, aturan poin, misi tugas & validasi guru, katalog alat tulis, kode klaim |
| **M4 — Profil & Leaderboard** | Profil, badge, leaderboard kelas, Web Push, PWA offline read-only |

---

## 11. Di Luar Cakupan MVP (Backlog)

- Login Google (Workspace for Education)
- Notifikasi WhatsApp / email
- Integrasi Google Classroom / LMS untuk verifikasi tugas otomatis
- Editor peran & permission lewat UI
- Antrean aksi offline (laporan tersimpan lalu terkirim saat online)
- Multi-sekolah (SaaS) — data model sudah disiapkan dengan `school_id`
- Ganti rugi/denda uang di dalam aplikasi
- Aplikasi native Android/iOS

---

## 12. Pertanyaan Terbuka & Asumsi

| # | Hal | Status |
|---|---|---|
| 1 | **Hosting**: Vercel atau VPS sekolah. Menentukan mekanisme cron & biaya. | Belum diputuskan |
| 2 | **Wali kelas** sebagai atribut ber-scope dengan akses lihat data siswa kelasnya. | Asumsi — perlu konfirmasi |
| 3 | Leaderboard antar-kelas: total XP mentah atau rata-rata per siswa (adil untuk kelas kecil)? | Perlu keputusan sebelum M4 |
| 4 | Nilai penalti `loan_damaged` / `loan_lost`. | Perlu angka dari sekolah |
| 5 | Batas poin keaktifan per guru/hari & per siswa/hari (default usulan: 50 / 10). | Asumsi |
| 6 | Batas penukaran mingguan per item alat tulis. | Ditentukan per item oleh Sarpras |
| 7 | Badge XP 100–1000 & streak "Selalu Tepat Waktu" dihitung per semester (ikut reset XP) atau seumur sekolah? Badge yang sudah didapat tetap dimiliki? | Perlu keputusan sebelum M4 |
