# Kelasku — Rancangan Aplikasi

*Dokumen ringkas untuk sekolah · versi draf 0.1 · Desember 2026*

---

## Apa itu Kelasku?

Kelasku adalah aplikasi sekolah yang dibuka lewat HP atau komputer. Aplikasi ini membantu tiga urusan sehari-hari:

1. **Melapor kerusakan** di kelas atau ruangan, misalnya spidol habis, lampu mati, atau AC rusak.
2. **Meminjam dan mengembalikan barang sekolah** seperti bola, alat lab, proyektor, dan kabel.
3. **Memberi poin** kepada siswa yang disiplin dan peduli. Poin bisa ditukar dengan alat tulis di koperasi.

Cara memakainya mudah. Di setiap ruang kelas, lab, dan lemari alat ditempel **stiker kode QR**. Siswa cukup memotret stiker itu dengan HP, lalu aplikasi langsung membuka halaman yang sesuai dengan tempat atau barang tersebut.

![Gambaran cara kerja Kelasku](diagrams/klien/1-cara-kerja.png)


> Aplikasi ini bisa dipasang di layar utama HP seperti aplikasi biasa, tanpa perlu mengunduh dari Play Store atau App Store.

---

## Masalah yang ingin diselesaikan

| Yang terjadi sekarang | Setelah ada Kelasku |
|---|---|
| Kerusakan di kelas lambat sampai ke bagian Sarpras, dan siswa tidak tahu apakah laporannya sudah ditangani. | Laporan langsung masuk ke Sarpras lengkap dengan foto. Siswa bisa melihat perkembangannya. |
| Barang pinjaman sering terlambat kembali atau hilang, dan tidak jelas siapa peminjam terakhirnya. | Setiap peminjaman tercatat: siapa yang meminjam, kapan, kapan harus kembali, dan bagaimana kondisinya saat dikembalikan. |
| Belum ada penghargaan nyata bagi siswa yang disiplin dan peduli fasilitas. | Siswa mengumpulkan poin dan menukarnya dengan alat tulis. Ada juga lencana dan peringkat antar-kelas. |

---

## Siapa saja yang memakai?

| Pengguna | Yang mereka lakukan |
|---|---|
| **Siswa** | Melapor kerusakan, meminjam barang, mengumpulkan dan menukar poin |
| **Guru** | Memberi poin untuk tugas yang dikumpulkan tepat waktu dan keaktifan di kelas. Guru lab/olahraga juga menyetujui peminjaman alat di ruangannya. |
| **Sarpras** (termasuk petugas koperasi/piket) | Menangani laporan kerusakan, mengurus peminjaman dan pengembalian barang, menyerahkan alat tulis yang ditukar siswa |
| **Admin sekolah** | Menyiapkan akun, data kelas, daftar ruangan, stiker QR, dan kalender sekolah |

Satu orang boleh memegang lebih dari satu tugas, misalnya guru yang juga mengurus Sarpras.

![Siapa melakukan apa](diagrams/klien/7-pengguna.png)


**Cara masuk aplikasi:** setiap pengguna mendapat **nama pengguna dan kata sandi** dari admin sekolah, contohnya `budi.santoso`. Siswa tidak perlu mendaftar sendiri. Saat pertama kali masuk, kata sandi wajib diganti.

---

## Fitur-fitur

### 1. Halaman Utama & Pindai QR

Begitu membuka aplikasi, siswa langsung melihat:

- **Jumlah poin** yang dimiliki
- **Laporan kerusakan** yang sedang diproses
- **Barang yang sedang dipinjam** dan kapan harus dikembalikan
- Empat tombol cepat: **Lapor Fasilitas, Pinjam Barang, Misi Poin, Tukar Alat Tulis**

Saat memindai QR:

- **QR ruangan** menampilkan masalah yang sudah dilaporkan di ruang itu, tombol untuk membuat laporan baru, dan daftar barang yang bisa dipinjam di sana.
- **QR barang** membuka halaman pinjam atau kembalikan barang tersebut.
- Kalau kamera bermasalah, siswa bisa mengetik kode pendek yang tertera di bawah QR.

### 2. Lapor Fasilitas

**Cara melapor:**

1. Pindai QR ruangan, atau pilih ruangannya.
2. Pilih jenis kerusakan, misalnya spidol habis, proyektor, AC/kipas, kursi/meja, lampu, atau lainnya.
3. Tulis keterangan singkat dan tambahkan foto (maksimal 3).
4. Kirim. Laporan langsung masuk ke Sarpras.

**Kalau masalahnya sudah pernah dilaporkan,** siswa cukup menekan **"Saya juga mengalami ini"** supaya tidak ada laporan ganda.

**Perjalanan sebuah laporan:**

> **Dilaporkan** → **Diproses Sarpras** → **Selesai**

![Perjalanan sebuah laporan](diagrams/klien/2-laporan.png)

Setiap kali statusnya berubah, pelapor mendapat pemberitahuan beserta catatan dari Sarpras, misalnya "Teknisi datang hari Kamis".

Sarpras memeriksa setiap laporan. Laporan yang benar mendapat poin, sedangkan laporan yang tidak benar atau iseng ditolak beserta alasannya. Agar tidak disalahgunakan, satu siswa bisa mengirim maksimal **5 laporan per hari**.

### 3. Pinjam & Kembali Barang

**Daftar barang** menampilkan semua barang yang bisa dipinjam beserta statusnya: **Tersedia, Dipinjam, Sedang Diperbaiki, atau Hilang**.

**Dua jenis peminjaman:**

| Jenis barang | Contoh | Cara pinjam |
|---|---|---|
| Barang biasa | Bola, kabel, raket | Pindai QR, barang langsung tercatat dipinjam |
| Barang berharga | Proyektor, mikroskop, alat lab | Pindai QR, tunggu **persetujuan** guru penanggung jawab ruangan atau Sarpras |

**Batas waktu:** secara umum barang **dikembalikan di hari yang sama sebelum pukul 15.00**. Untuk barang tertentu, sekolah bisa mengatur waktu pinjam lebih lama.

**Pengingat:** siswa mendapat pemberitahuan **1 jam sebelum batas waktu**, lalu setiap hari selama barang belum dikembalikan.

**Pengembalian selalu diperiksa petugas.** Petugas melihat kondisi barang dan mencatatnya sebagai **Baik, Rusak Ringan, Rusak Berat, atau Hilang**. Barang yang rusak atau hilang otomatis tidak bisa dipinjam lagi sampai ditangani. Soal ganti rugi uang tetap diurus langsung oleh sekolah, di luar aplikasi.

![Alur pinjam dan kembali barang](diagrams/klien/3-pinjam.png)


### 4. Poin & Tukar Alat Tulis

**Cara mendapatkan poin:**

| Kegiatan | Poin |
|---|---|
| Mengumpulkan tugas tepat waktu (dicentang guru) | +10 |
| Laporan kerusakan yang benar | +5 |
| Orang pertama yang melaporkan suatu kerusakan | +10 |
| Mengembalikan barang tepat waktu dalam kondisi baik | +3 |
| Keaktifan di kelas (diberikan guru, disertai alasan) | sesuai pemberian guru |
| Terlambat mengembalikan barang | −2 per hari (maksimal −10) |

*Semua angka di atas bisa diubah oleh sekolah.*

**Siswa punya dua jenis angka poin:**

- **Saldo Poin** adalah "uang jajan" siswa di aplikasi. Saldo berkurang saat ditukar dengan alat tulis atau terkena potongan.
- **Poin Prestasi** adalah catatan total prestasi selama satu semester. Angka ini **tidak pernah berkurang** dan dipakai untuk peringkat serta lencana.

Dengan begitu, siswa tidak perlu takut menukar poin karena peringkatnya tidak akan turun.

![Alur poin: dari mendapatkan sampai menukar](diagrams/klien/4-poin.png)


**Menukar alat tulis:**

1. Siswa memilih barang di katalog, misalnya pulpen, pensil, penghapus, stabilo, buku tulis, atau penggaris.
2. Saldo poin langsung terpotong, lalu siswa mendapat **kode pengambilan** (6 huruf/angka beserta QR).
3. Saat jam istirahat, siswa menunjukkan kode itu ke koperasi, meja piket, atau Sarpras untuk mengambil barangnya.
4. Kode berlaku **3 hari sekolah**. Kalau tidak diambil, poin otomatis dikembalikan.

Setiap barang punya batas penukaran per minggu supaya stok tidak habis diambil segelintir siswa.

**Misi tugas dari guru:** guru membuat daftar tugas untuk satu kelas beserta batas waktunya. Setelah tenggat, guru tinggal mencentang siswa yang mengumpulkan tepat waktu, dan poin langsung masuk ke semua siswa tersebut sekaligus.

### 5. Profil, Lencana & Peringkat

**Profil siswa** menampilkan riwayat poin, rekor tugas tepat waktu berturut-turut, dan lencana yang sudah didapat.

**Lencana:**

| Lencana | Cara mendapatkan |
|---|---|
| Pelapor Teliti | 5 laporan kerusakan yang benar |
| Pelapor Pertama | 3 kali menjadi orang pertama yang melapor |
| Selalu Tepat Waktu | 10 tugas berturut-turut dikumpulkan tepat waktu |
| Peminjam Tertib | 10 kali mengembalikan barang tepat waktu dalam kondisi baik |
| Poin Prestasi 100 / 250 / 500 / 1000 | Mencapai jumlah poin prestasi tersebut |
| Bintang Kelas | Poin prestasi tertinggi di kelasnya dalam satu bulan |

**Peringkat:**

- **Peringkat antar-kelas** bisa dilihat semua orang. Tujuannya mendorong kekompakan kelas dalam merawat fasilitas.
- **Peringkat di dalam kelas** hanya menampilkan 10 besar, dan hanya bisa dilihat oleh teman sekelas.
- **Tidak ada** peringkat perorangan se-sekolah, supaya tidak menimbulkan tekanan berlebihan pada siswa.

### 6. Panel untuk Sarpras & Guru

**Sarpras** punya satu halaman kerja yang berisi:

- Daftar laporan kerusakan yang masuk, dengan laporan terlama di urutan teratas
- Permintaan pinjam yang menunggu persetujuan, barang yang sedang dipinjam, dan daftar yang terlambat
- Stok barang inventaris dan alat tulis, dengan peringatan kalau stok menipis
- Daftar alat tulis yang akan diambil siswa hari ini, serta pemindai kode pengambilan

**Guru** punya halaman singkat untuk memilih kelas, mencentang siswa, lalu menyimpan. Pemberian poin bisa selesai dalam hitungan detik.

---

## Contoh sehari-hari

![Satu hari bersama Kelasku](diagrams/klien/5-contoh.png)


> **Pagi, 07.15** — Rina masuk kelas XI IPA 2 dan melihat lampu di belakang mati. Ia memindai QR di dinding kelas, memotret lampunya, lalu mengirim laporan.
>
> **07.40** — Pak Joko dari Sarpras menerima laporan itu, memeriksanya, lalu menandainya sebagai "Diproses". Rina mendapat **+10 poin** karena menjadi orang pertama yang melapor.
>
> **Istirahat, 10.00** — Dimas meminjam bola basket dengan memindai QR di lemari olahraga. Batas pengembaliannya pukul 15.00.
>
> **14.00** — HP Dimas menampilkan pengingat: "Bola basket harus dikembalikan 1 jam lagi." Ia mengembalikannya ke petugas, kondisinya dicatat **Baik**, dan Dimas mendapat **+3 poin**.
>
> **Esok harinya** — Lampu sudah diganti. Laporan Rina berubah menjadi "Selesai" dengan catatan "Lampu diganti baru". Rina lalu menukar 30 poin dengan sebuah stabilo dan mengambilnya di koperasi saat istirahat.

---

## Privasi & keamanan

- Setiap orang hanya bisa melihat dan melakukan hal yang sesuai tugasnya. Misalnya, siswa tidak bisa mengubah status laporan atau memberi poin.
- Siswa lain hanya bisa melihat **nama, kelas, dan lencana** temannya. Riwayat poin tetap pribadi.
- Foto laporan hanya bisa dilihat oleh pihak yang berwenang.
- Setiap tindakan penting dari staf tercatat (siapa, kapan, dan apa yang dilakukan), sehingga bisa diperiksa bila ada masalah.
- Kamera HP hanya dipakai saat memindai QR, dan hanya dengan izin pengguna.

---

## Pemberitahuan

Pemberitahuan muncul **di dalam aplikasi** dan, bila diizinkan, **langsung di layar HP** seperti notifikasi aplikasi lain.

> Untuk pengguna iPhone, notifikasi di layar HP baru berfungsi setelah aplikasi dipasang di layar utama.

Contoh pemberitahuan: status laporan berubah, peminjaman disetujui, pengingat mengembalikan barang, poin masuk, kode pengambilan hampir kedaluwarsa, dan lencana baru.

---

## Yang perlu disiapkan sekolah

1. **Data siswa dan guru** dalam format tabel (Excel/CSV): nama, NIS/NIP, dan kelas.
2. **Daftar ruangan dan barang** yang bisa dipinjam, beserta jumlahnya.
3. **Daftar alat tulis** untuk ditukar, beserta stok dan "harga" poinnya.
4. **Kalender sekolah**: awal dan akhir semester serta tanggal libur.
5. **Mencetak dan menempel stiker QR.** Lembar QR siap cetak dibuat langsung dari aplikasi.
6. **Penanggung jawab**: siapa petugas Sarpras/koperasi, dan siapa guru yang bertanggung jawab atas tiap lab atau ruangan.

Admin juga bisa mencetak **kartu login per kelas** (berisi nama pengguna dan kata sandi awal) untuk dibagikan wali kelas. Di awal tahun ajaran, kenaikan kelas bisa diproses sekaligus untuk semua siswa.

---

## Tahapan pengerjaan

![Tahapan pengerjaan](diagrams/klien/6-tahapan.png)


| Tahap | Hasil yang bisa dicoba |
|---|---|
| **1. Persiapan** | Akun pengguna, data kelas dan ruangan, stiker QR, kalender sekolah |
| **2. Lapor Fasilitas** | Siswa bisa melapor, Sarpras bisa menangani laporan |
| **3. Pinjam & Kembali** | Peminjaman, persetujuan, pengembalian, dan pengingat |
| **4. Poin & Koperasi** | Poin tugas dari guru, katalog alat tulis, kode pengambilan |
| **5. Profil & Peringkat** | Profil, lencana, peringkat kelas, dan notifikasi di layar HP |

Setiap tahap bisa dicoba langsung oleh sekolah sebelum lanjut ke tahap berikutnya.

---

## Belum termasuk di versi pertama

Fitur-fitur berikut bisa ditambahkan setelah uji coba:

- Masuk menggunakan akun Google sekolah
- Pemberitahuan lewat WhatsApp atau email
- Tersambung otomatis dengan Google Classroom
- Pengaturan hak akses yang lebih rinci langsung dari aplikasi
- Mengirim laporan saat tidak ada sinyal (versi pertama hanya bisa *melihat* data terakhir saat offline)
- Dipakai banyak sekolah sekaligus
- Pembayaran ganti rugi melalui aplikasi

---

## Ukuran keberhasilan (uji coba 1 semester)

| Target | Angka |
|---|---|
| Siswa yang memakai aplikasi setiap bulan | minimal 70% |
| Waktu rata-rata sampai kerusakan selesai ditangani | kurang dari 3 hari sekolah |
| Barang pinjaman yang terlambat dikembalikan | kurang dari 10% |
| Siswa yang pernah menukar poin | minimal 50% |

---

## Perlu kita putuskan bersama

1. **Tempat aplikasi dijalankan**: memakai layanan internet berbayar bulanan, atau server milik sekolah. Pilihan ini memengaruhi biaya.
2. **Akses wali kelas**: apakah wali kelas boleh melihat poin dan aktivitas seluruh siswa di kelasnya?
3. **Cara menghitung peringkat antar-kelas**: total poin seluruh kelas, atau rata-rata per siswa (lebih adil untuk kelas yang siswanya sedikit)?
4. **Potongan poin untuk barang rusak atau hilang**: berapa besarnya?
5. **Batas pemberian poin keaktifan oleh guru**: usulan kami maksimal 50 poin per guru per hari dan 10 poin per siswa per hari.
6. **Lencana poin prestasi dan rekor tugas**: dihitung ulang setiap semester, atau berlaku selama siswa bersekolah?
