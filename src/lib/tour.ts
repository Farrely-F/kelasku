import { hasPerm, type SessionUser } from "@/lib/session";

export type TourStep = { target?: string; title: string; body: string };

/** Langkah panduan sesuai kapabilitas pengguna. `target` = nilai atribut data-tour di navigasi. */
export function tourFor(u: SessionUser, navHrefs: string[]): TourStep[] {
  const has = (h: string) => navHrefs.includes(h);
  const p = (s: string) => hasPerm(u, s);
  const s: TourStep[] = [{ title: `Halo, ${u.name.split(" ")[0]}! 👋`, body: "Ini panduan singkat Kelasku sesuai peranmu. Bisa dilewati kapan saja dan diulang dari Pengaturan." }];
  const add = (target: string | undefined, title: string, body: string, cond = true) => { if (cond) s.push({ target, title, body }); };

  add("/", "Beranda", "Ringkasan poin, level, dan hal yang perlu kamu lakukan hari ini.", has("/"));
  add("/laporan", "Lapor kerusakan", "Temukan fasilitas rusak? Laporkan dengan foto. Laporan pertama yang valid dapat poin lebih banyak.", has("/laporan"));
  add("scan", "Pindai QR", "Scan kode QR di ruangan atau barang untuk langsung melapor atau meminjam.", p("report.create") || p("loan.borrow"));
  add("/pinjam", "Pinjam barang", "Lihat barang yang tersedia, ajukan pinjaman, dan ajukan pengembalian. Kembalikan tepat waktu agar dapat poin.", has("/pinjam"));
  add("/misi", p("assignment.manage") && !p("store.redeem") ? "Tugas kelas" : "Misi & tugas", p("store.redeem") ? "Selesaikan tugas dan misi untuk mengumpulkan poin dan XP." : "Lihat tugas kelas dan penyelesaiannya.", has("/misi"));
  add("/tukar", "Tukar poin", "Tukar poinmu dengan alat tulis. Tunjukkan kode klaim ke petugas sebelum kedaluwarsa.", has("/tukar"));
  add("/peringkat", "Peringkat", "Lihat posisimu dan kelasmu di papan peringkat.", has("/peringkat"));
  add("/sarpras", "Sarpras", "Validasi laporan masuk, tandai duplikat, dan proses klaim alat tulis.", has("/sarpras"));
  add("/sarpras/pinjam", "Persetujuan pinjam", "Setujui atau tolak permintaan pinjam, dan konfirmasi pengembalian barang.", has("/sarpras/pinjam"));
  add("/sarpras/stok", "Stok", "Pantau stok inventaris dan alat tulis; yang menipis ditandai.", has("/sarpras/stok"));
  add("/kelas", "Kelas perwalian", "Lihat daftar siswa kelasmu beserta poin dan XP mereka.", has("/kelas"));
  add("/guru", "Panel guru", "Buat tugas, validasi penyelesaian siswa, dan beri poin keaktifan.", has("/guru"));
  add("/admin", "Admin", "Kelola pengguna, master data, kalender, QR, peran & izin, dan audit log.", has("/admin"));
  add("search", "Pencarian cepat", "Tekan Ctrl+K (atau ketuk tombol ini) untuk melompat ke halaman, aksi, atau mencari data.");
  add("/pengaturan", "Pengaturan akun", "Ubah nama, username, kata sandi, dan aktifkan notifikasi HP. Panduan ini bisa diulang dari sini.", has("/profil") || true);
  s.push({ title: "Selesai! 🎉", body: "Kamu siap memakai Kelasku. Ulangi panduan lewat Pengaturan atau Ctrl+K → “Ulangi panduan”." });
  return s;
}
