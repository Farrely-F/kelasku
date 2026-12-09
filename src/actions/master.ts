"use server";
import { revalidatePath } from "next/cache";
import { eq, and, count, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { locationManagers, badges, classrooms, itemTypes, loans, locations, pointRules, qrCodes, redemptions, reportCategories, reports, storeItems, users, itemUnits } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { audit } from "@/lib/audit";
import { bustRef } from "@/lib/ref-data";

type Res = { error?: string };
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string, d = 0) => (fd.get(k) !== null && fd.get(k) !== "" && Number.isFinite(Number(fd.get(k))) ? Number(fd.get(k)) : d);
const PERM: Record<string, string> = { barang: "inventory.manage", alat: "store.manage" };
const perm = (kind: string) => PERM[kind] ?? "master.manage";
const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function updateMasterAction(kind: string, id: string, fd: FormData): Promise<Res> {
  const u = await requirePermission(perm(kind));
  const sid = u.schoolId, name = s(fd, "name");
  if (kind !== "aturan" && !name) return { error: "Nama wajib diisi." };
  if (kind === "kelas") {
    const h = s(fd, "homeroom");
    if (h && h !== "none" && !(await db.select({ id: users.id }).from(users).where(and(eq(users.id, h), eq(users.schoolId, sid)))).length) return { error: "Wali kelas tidak valid." };
    await db.update(classrooms).set({ name, grade: n(fd, "grade", 10), ...(fd.has("homeroom") ? { homeroomTeacherId: h && h !== "none" ? h : null } : {}) }).where(and(eq(classrooms.id, id), eq(classrooms.schoolId, sid)));
  }
  else if (kind === "lokasi") await db.update(locations).set({ name, kind: s(fd, "kind") || "ruang" }).where(and(eq(locations.id, id), eq(locations.schoolId, sid)));
  else if (kind === "kategori") await db.update(reportCategories).set({ name, isOther: fd.get("other") === "on" }).where(and(eq(reportCategories.id, id), eq(reportCategories.schoolId, sid)));
  else if (kind === "barang") {
    await db.update(itemTypes).set({ name, locationId: s(fd, "locationId") || null, lowStockAt: n(fd, "lowStockAt", 1), requiresApproval: fd.get("approval") === "on", loanDays: n(fd, "days") }).where(and(eq(itemTypes.id, id), eq(itemTypes.schoolId, sid)));
    const [t] = await db.select().from(itemTypes).where(and(eq(itemTypes.id, id), eq(itemTypes.schoolId, sid)));
    if (t?.mode === "bulk" && fd.get("stock") !== null) await db.update(itemTypes).set({ stock: Math.max(0, n(fd, "stock")) }).where(and(eq(itemTypes.id, id), eq(itemTypes.schoolId, sid)));
  } else if (kind === "alat") await db.update(storeItems).set({ name, price: Math.max(1, n(fd, "price", 10)), stock: Math.max(0, n(fd, "stock")), weeklyLimit: Math.max(1, n(fd, "weekly", 1)), lowStockAt: n(fd, "lowStockAt", 3) }).where(and(eq(storeItems.id, id), eq(storeItems.schoolId, sid)));
  else if (kind === "badge") await db.update(badges).set({ name, description: s(fd, "description"), metric: s(fd, "metric"), threshold: Math.max(1, n(fd, "threshold", 1)) }).where(eq(badges.id, id));
  else if (kind === "aturan") await db.update(pointRules).set({ label: s(fd, "label"), balance: n(fd, "balance"), xp: n(fd, "xp"), maxTotal: fd.get("maxTotal") === "" || fd.get("maxTotal") === null ? null : n(fd, "maxTotal") }).where(eq(pointRules.code, id));
  else return { error: "Jenis data tidak dikenal." };
  await audit(db, { schoolId: sid, actorId: u.id, action: `master.update.${kind}`, targetId: id, meta: { name: name || s(fd, "label") } });
  revalidatePath("/admin/master"); bustRef(u.schoolId);
  return {};
}

export async function addBadgeAction(fd: FormData): Promise<Res> {
  const u = await requirePermission("master.manage");
  const name = s(fd, "name");
  if (!name) return { error: "Nama wajib diisi." };
  const slug = `${slugify(name)}-${Math.random().toString(36).slice(2, 6)}`;
  await db.insert(badges).values({ slug, name, description: s(fd, "description"), metric: s(fd, "metric") || "xp", threshold: Math.max(1, n(fd, "threshold", 1)) });
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: "master.add.badge", meta: { name } });
  revalidatePath("/admin/master"); bustRef(u.schoolId);
  return {};
}

export async function deleteMasterAction(kind: string, id: string): Promise<Res> {
  const u = await requirePermission(perm(kind));
  const used = async (q: Promise<{ c: number }[]>, msg: string) => ((await q)[0]?.c ?? 0) > 0 ? msg : null;
  let block: string | null = null;
  if (kind === "kelas") block = await used(db.select({ c: count() }).from(users).where(eq(users.classroomId, id)), "Kelas masih punya siswa. Pindahkan siswa dulu.");
  else if (kind === "lokasi") block = (await used(db.select({ c: count() }).from(reports).where(eq(reports.locationId, id)), "Lokasi dipakai laporan.")) ?? (await used(db.select({ c: count() }).from(itemTypes).where(eq(itemTypes.locationId, id)), "Lokasi dipakai barang.")) ?? (await used(db.select({ c: count() }).from(qrCodes).where(and(eq(qrCodes.targetType, "location"), eq(qrCodes.targetId, id))), "Lokasi punya kode QR. Hapus QR dulu."));
  else if (kind === "kategori") block = await used(db.select({ c: count() }).from(reports).where(eq(reports.categoryId, id)), "Kategori dipakai laporan.");
  else if (kind === "barang") block = await used(db.select({ c: count() }).from(loans).where(eq(loans.itemTypeId, id)), "Barang punya riwayat pinjam.");
  else if (kind === "alat") block = await used(db.select({ c: count() }).from(redemptions).where(eq(redemptions.storeItemId, id)), "Alat tulis punya riwayat penukaran.");
  else if (kind !== "badge") return { error: "Tidak bisa dihapus." };
  if (block) return { error: block };
  if (kind === "kelas") await db.delete(classrooms).where(and(eq(classrooms.id, id), eq(classrooms.schoolId, u.schoolId)));
  else if (kind === "lokasi") await db.delete(locations).where(and(eq(locations.id, id), eq(locations.schoolId, u.schoolId)));
  else if (kind === "kategori") await db.delete(reportCategories).where(and(eq(reportCategories.id, id), eq(reportCategories.schoolId, u.schoolId)));
  else if (kind === "barang") { const [own] = await db.select({ id: itemTypes.id }).from(itemTypes).where(and(eq(itemTypes.id, id), eq(itemTypes.schoolId, u.schoolId))); if (!own) return { error: "Data tidak ditemukan." }; await db.delete(itemUnits).where(eq(itemUnits.itemTypeId, id)); await db.delete(itemTypes).where(and(eq(itemTypes.id, id), eq(itemTypes.schoolId, u.schoolId))); }
  else if (kind === "alat") await db.delete(storeItems).where(and(eq(storeItems.id, id), eq(storeItems.schoolId, u.schoolId)));
  else if (kind === "badge") await db.delete(badges).where(eq(badges.id, id));
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: `master.delete.${kind}`, targetId: id });
  revalidatePath("/admin/master"); bustRef(u.schoolId);
  return {};
}

type Bulk = { error?: string; notice?: string };
const ids200 = (ids: string[]) => [...new Set(ids.map(String))].slice(0, 200);

/** Hapus banyak data; yang masih dipakai dilewati dan dilaporkan alasannya. */
export async function bulkDeleteMasterAction(kind: string, ids: string[]): Promise<Bulk> {
  await requirePermission(perm(kind));
  let ok = 0; const why = new Map<string, number>();
  for (const id of ids200(ids)) {
    const r = await deleteMasterAction(kind, id);
    if (r.error) why.set(r.error, (why.get(r.error) ?? 0) + 1); else ok++;
  }
  const failed = [...why.values()].reduce((a, b) => a + b, 0);
  return { notice: ok ? `${ok} data dihapus.` : undefined, error: failed ? `${failed} gagal: ${[...why].map(([m, n]) => `${m} (${n})`).join("; ")}` : undefined };
}

/** Tambah stok banyak barang sekaligus (barang mode jumlah / alat tulis). */
export async function bulkRestockAction(kind: "barang" | "alat", ids: string[], param?: string): Promise<Bulk> {
  const u = await requirePermission(perm(kind));
  const add = Math.floor(Number(param));
  if (!Number.isFinite(add) || add < 1 || add > 100000) return { error: "Jumlah harus 1–100000." };
  const list = ids200(ids);
  if (kind === "alat") await db.update(storeItems).set({ stock: sql`${storeItems.stock} + ${add}` }).where(and(inArray(storeItems.id, list), eq(storeItems.schoolId, u.schoolId)));
  else await db.update(itemTypes).set({ stock: sql`${itemTypes.stock} + ${add}` }).where(and(inArray(itemTypes.id, list), eq(itemTypes.schoolId, u.schoolId), eq(itemTypes.mode, "bulk")));
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: `stock.add.${kind}`, meta: { add, ids: list } });
  revalidatePath("/admin/master"); bustRef(u.schoolId);
  return { notice: `Stok +${add} untuk ${list.length} data${kind === "barang" ? " (barang per-unit dilewati)" : ""}.` };
}

export async function addManagerAction(locationId: string, fd: FormData): Promise<Res> {
  const u = await requirePermission("master.manage");
  const userId = s(fd, "userId");
  if (!userId) return { error: "Pilih pengguna." };
  const [l] = await db.select({ id: locations.id }).from(locations).where(and(eq(locations.id, locationId), eq(locations.schoolId, u.schoolId)));
  const [p] = await db.select({ id: users.id }).from(users).where(and(eq(users.id, userId), eq(users.schoolId, u.schoolId)));
  if (!l || !p) return { error: "Data tidak valid." };
  await db.insert(locationManagers).values({ locationId, userId }).onConflictDoNothing();
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: "location.manager.add", targetId: locationId, meta: { userId } });
  revalidatePath("/admin/master"); bustRef(u.schoolId);
  return {};
}

/** Tetapkan daftar siswa sebuah kelas: yang dipilih masuk, yang dilepas jadi tanpa kelas. */
export async function setClassStudentsAction(classroomId: string, fd: FormData): Promise<Res> {
  const u = await requirePermission("master.manage");
  const [c] = await db.select({ id: classrooms.id }).from(classrooms).where(and(eq(classrooms.id, classroomId), eq(classrooms.schoolId, u.schoolId)));
  if (!c) return { error: "Kelas tidak ditemukan." };
  const ids = fd.getAll("studentId").map(String);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ classroomId: null }).where(and(eq(users.classroomId, classroomId), eq(users.schoolId, u.schoolId)));
    if (ids.length) await tx.update(users).set({ classroomId }).where(and(inArray(users.id, ids), eq(users.schoolId, u.schoolId)));
    await audit(tx, { schoolId: u.schoolId, actorId: u.id, action: "classroom.set_students", targetId: classroomId, meta: { count: ids.length } });
  });
  revalidatePath("/admin/master"); bustRef(u.schoolId); revalidatePath("/admin/pengguna");
  return {};
}
