import { hashPassword } from "better-auth/crypto";
import { db } from "./index";
import * as t from "./schema";
import { normalizeGrants, PERMISSIONS, ROLES } from "../lib/rbac";
import { shortCode } from "../lib/ids";

const DEMO_PASSWORD = "kelasku123";
const id = () => crypto.randomUUID();

async function main() {
  const existing = await db.select().from(t.schools);
  if (existing.length) return console.log("Sudah ada data; seed dilewati. Hapus local.db untuk mengulang.");

  const schoolId = id();
  await db.insert(t.schools).values({ id: schoolId, name: "SMA Contoh Kelasku" });

  // RBAC
  const roleIds: Record<string, string> = {};
  for (const r of ROLES) { roleIds[r.slug] = id(); await db.insert(t.roles).values({ id: roleIds[r.slug], ...r, isSystem: true }); }
  const permIds: Record<string, string> = {};
  for (const [slug, description] of Object.entries(PERMISSIONS)) {
    permIds[slug] = id(); await db.insert(t.permissions).values({ id: permIds[slug], slug, description });
  }
  for (const r of ROLES) for (const g of normalizeGrants(r.slug))
    await db.insert(t.rolePermissions).values({ roleId: roleIds[r.slug], permissionId: permIds[g.slug], scoped: g.scoped });

  // Aturan poin (PRD §5.4)
  await db.insert(t.pointRules).values([
    { code: "assignment_on_time", label: "Tugas tepat waktu", balance: 10, xp: 10 },
    { code: "report_valid", label: "Laporan valid", balance: 5, xp: 5 },
    { code: "report_first", label: "Pelapor pertama", balance: 10, xp: 10 },
    { code: "loan_on_time", label: "Kembali tepat waktu", balance: 3, xp: 3 },
    { code: "loan_late", label: "Terlambat per hari", balance: -2, xp: 0, maxTotal: -10 },
    { code: "loan_damaged", label: "Barang rusak", balance: -5, xp: 0 },
    { code: "loan_lost", label: "Barang hilang", balance: -10, xp: 0 },
    { code: "activity", label: "Poin keaktifan", balance: 0, xp: 0 },
  ]);

  // Badge (PRD §5.5)
  await db.insert(t.badges).values([
    { slug: "pelapor-teliti", name: "Pelapor Teliti", description: "5 laporan Valid", metric: "valid_reports", threshold: 5 },
    { slug: "pelapor-pertama", name: "Pelapor Pertama", description: "3× pelapor pertama", metric: "first_reports", threshold: 3 },
    { slug: "selalu-tepat-waktu", name: "Selalu Tepat Waktu", description: "Streak 10 tugas", metric: "streak", threshold: 10 },
    { slug: "peminjam-tertib", name: "Peminjam Tertib", description: "10 pengembalian baik & tepat waktu", metric: "clean_returns", threshold: 10 },
    ...[100, 250, 500, 1000].map((n) => ({ slug: `xp-${n}`, name: `XP ${n}`, description: `Capai ${n} XP`, metric: "xp", threshold: n })),
    { slug: "bintang-kelas", name: "Bintang Kelas", description: "XP tertinggi di kelas sebulan", metric: "class_star", threshold: 1 },
  ]);

  // Master data
  await db.insert(t.reportCategories).values(
    ["Spidol / papan tulis", "Proyektor", "AC / kipas", "Kursi / meja", "Lampu", "Lainnya"]
      .map((name) => ({ schoolId, name, isOther: name === "Lainnya" })));
  const classIds = { x: id(), xi: id() };
  await db.insert(t.classrooms).values([
    { id: classIds.x, schoolId, name: "X-A", grade: 10 },
    { id: classIds.xi, schoolId, name: "XI IPA 1", grade: 11 },
  ]);
  const locIds = { kelas: id(), lab: id(), lapangan: id() };
  await db.insert(t.locations).values([
    { id: locIds.kelas, schoolId, name: "Kelas X-A", kind: "kelas" },
    { id: locIds.lab, schoolId, name: "Lab Kimia", kind: "lab" },
    { id: locIds.lapangan, schoolId, name: "Lapangan Basket", kind: "olahraga" },
  ]);
  const year = new Date().getFullYear();
  await db.insert(t.terms).values({ schoolId, name: "Semester berjalan", startDate: `${year}-01-01`, endDate: `${year + 1}-06-30` });
  await db.insert(t.storeItems).values([
    { schoolId, name: "Pulpen", price: 30, stock: 40, weeklyLimit: 2 },
    { schoolId, name: "Pensil 2B", price: 20, stock: 50, weeklyLimit: 2 },
    { schoolId, name: "Penghapus", price: 20, stock: 30, weeklyLimit: 1 },
    { schoolId, name: "Stabilo", price: 60, stock: 12, weeklyLimit: 1 },
    { schoolId, name: "Buku tulis", price: 90, stock: 20, weeklyLimit: 1 },
  ]);
  const bola = id(), proyektor = id();
  await db.insert(t.itemTypes).values([
    { id: bola, schoolId, name: "Bola basket", mode: "bulk", locationId: locIds.lapangan, stock: 5, requiresApproval: false },
    { id: proyektor, schoolId, name: "Proyektor", mode: "unit", locationId: locIds.kelas, requiresApproval: true },
  ]);
  const unitId = id();
  await db.insert(t.itemUnits).values({ id: unitId, itemTypeId: proyektor, label: "PRJ-01" });
  await db.insert(t.qrCodes).values([
    { schoolId, code: shortCode(), targetType: "location", targetId: locIds.kelas },
    { schoolId, code: shortCode(), targetType: "location", targetId: locIds.lab },
    { schoolId, code: shortCode(), targetType: "item_type", targetId: bola },
    { schoolId, code: shortCode(), targetType: "item_unit", targetId: unitId },
  ]);

  // Pengguna demo (password sama; wajib ganti saat login pertama untuk akun nyata)
  const hash = await hashPassword(DEMO_PASSWORD);
  const demo = [
    { name: "Admin Sekolah", username: "admin", role: "admin" },
    { name: "Sari Sarpras", username: "sari.sarpras", role: "sarpras" },
    { name: "Guru Budi", username: "budi.guru", role: "guru", nip: "19800101" },
    { name: "Dewi Lestari", username: "dewi.lestari", role: "siswa", nis: "1001", classroomId: classIds.x },
    { name: "Raka Pratama", username: "raka.pratama", role: "siswa", nis: "1002", classroomId: classIds.x },
  ];
  for (const d of demo) {
    const uid = id();
    await db.insert(t.users).values({
      id: uid, schoolId, name: d.name, email: `${d.username}@kelasku.local`, username: d.username,
      displayUsername: d.username, nis: d.nis, nip: d.nip, classroomId: d.classroomId, mustChangePassword: false,
    });
    await db.insert(t.accounts).values({ userId: uid, accountId: uid, providerId: "credential", password: hash });
    await db.insert(t.userRoles).values({ userId: uid, roleId: roleIds[d.role] });
    if (d.username === "budi.guru") await db.update(t.classrooms).set({ homeroomTeacherId: uid }).where(
      (await import("drizzle-orm")).eq(t.classrooms.id, classIds.x));
  }
  console.log(`Seed selesai. Login demo: admin | sari.sarpras | budi.guru | dewi.lestari | raka.pratama — password: ${DEMO_PASSWORD}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
