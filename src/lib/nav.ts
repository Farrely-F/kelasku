import { hasPerm, type SessionUser } from "@/lib/session";

export type NavItem = { href: string; label: string; icon: string; dock?: boolean };

export function navFor(u: SessionUser): NavItem[] {
  const n: NavItem[] = [{ href: "/", label: "Beranda", icon: "home", dock: true }];
  if (hasPerm(u, "report.create")) n.push({ href: "/laporan", label: "Laporan", icon: "wrench" });
  if (hasPerm(u, "loan.borrow")) n.push({ href: "/pinjam", label: "Pinjam", icon: "package", dock: true });
  if (hasPerm(u, "store.redeem") || hasPerm(u, "assignment.manage")) n.push({ href: "/misi", label: "Misi", icon: "target", dock: true });
  if (hasPerm(u, "store.redeem")) n.push({ href: "/tukar", label: "Tukar", icon: "gift" });
  if (hasPerm(u, "leaderboard.view")) n.push({ href: "/peringkat", label: "Peringkat", icon: "trophy" });
  if (hasPerm(u, "report.validate") || hasPerm(u, "store.fulfill_claim"))
    n.push({ href: "/sarpras", label: "Sarpras", icon: "clipboard", dock: true });
  else if (hasPerm(u, "loan.approve") || hasPerm(u, "loan.confirm_return")) // mis. guru penanggung jawab lokasi
    n.push({ href: "/sarpras/pinjam", label: "Persetujuan", icon: "clipboard" });
  if (!hasPerm(u, "report.validate") && (hasPerm(u, "inventory.manage") || hasPerm(u, "store.manage")))
    n.push({ href: "/sarpras/stok", label: "Stok", icon: "package" });
  if (hasPerm(u, "class.view_students")) n.push({ href: "/kelas", label: "Kelas", icon: "users" });
  if (hasPerm(u, "assignment.manage")) n.push({ href: "/guru", label: "Panel Guru", icon: "pencil" });
  if (hasPerm(u, "master.manage") || hasPerm(u, "user.manage") || hasPerm(u, "rbac.view") || hasPerm(u, "audit.view") || hasPerm(u, "inventory.manage") || hasPerm(u, "store.manage")) n.push({ href: "/admin", label: "Admin", icon: "settings" });
  n.push({ href: "/profil", label: "Profil", icon: "user", dock: true });
  return n;
}

export type PaletteEntry = { href: string; label: string; group: "Navigasi" | "Aksi cepat"; keywords?: string };

/** Isi command palette: halaman (dari navFor) + aksi cepat sesuai izin. */
export function paletteFor(u: SessionUser): PaletteEntry[] {
  const out: PaletteEntry[] = navFor(u).map((i) => ({ href: i.href, label: i.label, group: "Navigasi" }));
  const a = (perm: string | null, href: string, label: string, keywords = "") => { if (!perm || hasPerm(u, perm)) out.push({ href, label, group: "Aksi cepat", keywords }); };
  a("report.create", "/laporan/baru", "Lapor kerusakan baru", "rusak buat");
  a("report.create", "/scan", "Pindai kode QR", "scan kamera");
  a("loan.borrow", "/pinjam", "Pinjam barang", "pinjam");
  a("loan.borrow", "/pinjam/riwayat", "Riwayat peminjaman saya", "history pinjam");
  if (hasPerm(u, "loan.approve") || hasPerm(u, "loan.confirm_return")) out.push({ href: "/sarpras/pinjam/riwayat", label: "Riwayat peminjaman (semua)", group: "Aksi cepat", keywords: "history pinjam" });
  a("store.redeem", "/tukar", "Tukar poin dengan alat tulis", "poin hadiah");
  a(null, "/notifikasi", "Notifikasi");
  a(null, "/pengaturan", "Pengaturan akun", "profil password ganti kata sandi username");
  a("user.manage", "/admin/pengguna", "Tambah / impor pengguna", "csv siswa guru akun");
  a("master.manage", "/admin/master", "Kelola master data", "kelas lokasi badge kategori poin");
  a("master.manage", "/admin/kalender", "Atur kalender sekolah", "libur kegiatan semester");
  a("master.manage", "/admin/qr", "Cetak / rotasi QR", "qr kode");
  a("rbac.view", "/admin/rbac", "Atur peran & izin", "role permission");
  a("audit.view", "/admin/audit", "Lihat audit log", "riwayat jejak");
  return out;
}
