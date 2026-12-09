// Matriks permission seed (PRD §4.3). "scoped" = 🔸 hanya dalam scope (lokasi / kelas perwalian).
export type RoleSlug = "siswa" | "guru" | "sarpras" | "admin";

export const ROLES: { slug: RoleSlug; name: string }[] = [
  { slug: "siswa", name: "Siswa" },
  { slug: "guru", name: "Guru" },
  { slug: "sarpras", name: "Sarpras" },
  { slug: "admin", name: "Admin" },
];

export const PERMISSIONS: Record<string, string> = {
  "report.create": "Membuat laporan fasilitas",
  "report.view_own": "Melihat laporan milik sendiri",
  "report.view_all": "Melihat semua laporan",
  "report.validate": "Validasi laporan (Valid/Duplikat/Tidak Valid)",
  "report.update_status": "Ubah status & catatan laporan",
  "loan.borrow": "Meminjam barang",
  "loan.approve": "Menyetujui peminjaman",
  "loan.confirm_return": "Konfirmasi pengembalian",
  "inventory.manage": "Kelola barang, unit, stok",
  "assignment.manage": "Kelola misi tugas",
  "points.award_assignment": "Validasi tugas & beri poin",
  "points.award_activity": "Beri poin keaktifan",
  "store.redeem": "Menukar poin dengan alat tulis",
  "store.manage": "Kelola katalog alat tulis",
  "store.fulfill_claim": "Memproses kode klaim",
  "leaderboard.view": "Melihat leaderboard",
  "class.view_students": "Melihat data siswa kelas",
  "user.manage": "Impor akun, reset password, atur peran",
  "master.manage": "Kelola master data, QR, aturan poin, badge, kalender",
  "rbac.view": "Melihat matriks peran",
  "rbac.manage": "Membuat peran & mengatur permission",
  "audit.view": "Melihat audit log",
};

type Grant = string | { p: string; scoped: true };
const s = (p: string): Grant => ({ p, scoped: true });

export const ROLE_GRANTS: Record<RoleSlug, Grant[]> = {
  siswa: ["report.create", "report.view_own", "loan.borrow", "store.redeem", "leaderboard.view"],
  guru: [
    "report.create", "report.view_own", "loan.borrow", "assignment.manage",
    "points.award_assignment", "points.award_activity", "leaderboard.view",
    s("loan.approve"), s("loan.confirm_return"), s("class.view_students"),
  ],
  sarpras: [
    "report.create", "report.view_own", "report.view_all", "report.validate", "report.update_status",
    "loan.approve", "loan.confirm_return", "inventory.manage", "store.manage",
    "store.fulfill_claim", "leaderboard.view", "master.manage",
  ],
  admin: [
    "report.view_all", "inventory.manage", "store.manage", "leaderboard.view",
    "class.view_students", "user.manage", "master.manage", "rbac.view", "rbac.manage", "audit.view",
  ],
};

export const normalizeGrants = (role: RoleSlug) =>
  ROLE_GRANTS[role].map((g) => (typeof g === "string" ? { slug: g, scoped: false } : { slug: g.p, scoped: true }));

/** Pure check: given grants of a user's roles, may they do `perm`? scopeOk = relasi lokasi/kelas terpenuhi. */
export function checkGrant(
  grants: { slug: string; scoped: boolean }[],
  perm: string,
  scopeOk = false,
): boolean {
  return grants.some((g) => g.slug === perm && (!g.scoped || scopeOk));
}

/** Permission yang bisa dibatasi scope (lokasi / kelas perwalian). */
export const SCOPABLE = new Set(["loan.approve", "loan.confirm_return", "class.view_students"]);

/** Admin tidak boleh mengunci dirinya sendiri: izin ini wajib tetap ada di peran admin. */
export const ADMIN_LOCKED = ["rbac.manage", "rbac.view", "user.manage"];
