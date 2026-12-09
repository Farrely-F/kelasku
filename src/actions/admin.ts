"use server";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import Papa from "papaparse";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/db";
import { accounts, classrooms, holidays, permissions, rolePermissions, itemTypes, itemUnits, locationManagers, locations, qrCodes, reportCategories, roles, storeItems, terms, userRoles, users } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { makeUsername, shortCode, tempPassword } from "@/lib/ids";
import { audit } from "@/lib/audit";
import { bustRef } from "@/lib/ref-data";

export type Cred = { name: string; username: string; password: string; kelas?: string };
export type ImportState = { creds?: Cred[]; errors?: string[] } | undefined;

const norm = (s: unknown) => String(s ?? "").trim();

/** Cegah eskalasi: tanpa `rbac.manage`, aktor hanya boleh menetapkan peran yang seluruh izinnya sudah ia miliki. */
async function canAssignRoles(actor: Awaited<ReturnType<typeof requirePermission>>, roleIds: string[]) {
  if (actor.grants.some((g) => g.slug === "rbac.manage") || !roleIds.length) return true;
  const have = new Set(actor.grants.map((g) => g.slug));
  const rows = await db.select({ slug: permissions.slug }).from(rolePermissions).innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId)).where(inArray(rolePermissions.roleId, roleIds));
  return rows.every((r) => have.has(r.slug));
}

/** Aktor tanpa `rbac.manage` tidak boleh mengubah/mereset akun yang izinnya melebihi izinnya sendiri. */
async function canManageTarget(actor: Awaited<ReturnType<typeof requirePermission>>, targetId: string) {
  if (actor.id === targetId || actor.grants.some((g) => g.slug === "rbac.manage")) return true;
  const have = new Set(actor.grants.map((g) => g.slug));
  const rows = await db.select({ slug: permissions.slug }).from(userRoles).innerJoin(rolePermissions, eq(rolePermissions.roleId, userRoles.roleId)).innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId)).where(eq(userRoles.userId, targetId));
  return rows.every((r) => have.has(r.slug));
}

/** CSV siswa: nama,nis,kelas · CSV staf: nama,nip,peran (siswa|guru|sarpras|admin; boleh "guru;sarpras"). Header wajib. */
export async function importUsersAction(_: ImportState, fd: FormData): Promise<ImportState> {
  const admin = await requirePermission("user.manage");
  const kind = fd.get("kind") === "staf" ? "staf" : "siswa";
  const file = fd.get("file");
  const text = file instanceof File && file.size ? await file.text() : norm(fd.get("csv"));
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim().toLowerCase() });
  const [taken, cls, rl] = await Promise.all([
    db.select({ u: users.username }).from(users), db.select().from(classrooms).where(eq(classrooms.schoolId, admin.schoolId)), db.select().from(roles),
  ]);
  const takenSet = new Set(taken.map((t) => t.u!).filter(Boolean));
  const roleBy = new Map(rl.map((r) => [r.slug, r.id]));
  if (kind === "staf") {
    const wanted = [...new Set(parsed.data.flatMap((r) => norm(r.peran).toLowerCase().split(/[;|,]/).map((s) => s.trim())))].map((s) => roleBy.get(s)).filter(Boolean) as string[];
    if (!(await canAssignRoles(admin, wanted))) return { errors: ["Kamu tidak boleh menetapkan peran dengan izin lebih besar dari izinmu."] };
  }
  const errors: string[] = [], creds: Cred[] = [];
  let line = 1;
  for (const row of parsed.data) {
    line++;
    const name = norm(row.nama);
    if (!name) { errors.push(`Baris ${line}: nama kosong`); continue; }
    let classroomId: string | undefined, roleSlugs = ["siswa"];
    if (kind === "siswa") {
      const c = cls.find((x) => x.name.toLowerCase() === norm(row.kelas).toLowerCase());
      if (!c) { errors.push(`Baris ${line}: kelas "${norm(row.kelas)}" tidak ada`); continue; }
      classroomId = c.id;
    } else {
      roleSlugs = norm(row.peran).toLowerCase().split(/[;|,]/).map((s) => s.trim()).filter(Boolean);
      if (!roleSlugs.length || roleSlugs.some((s) => !roleBy.has(s))) { errors.push(`Baris ${line}: peran tidak valid`); continue; }
    }
    const username = makeUsername(name, takenSet), password = tempPassword(), id = crypto.randomUUID();
    await db.transaction(async (tx) => {
      await tx.insert(users).values({ id, schoolId: admin.schoolId, name, email: `${username}@kelasku.local`, username, displayUsername: username, nis: kind === "siswa" ? norm(row.nis) || null : null, nip: kind === "staf" ? norm(row.nip) || null : null, classroomId, mustChangePassword: true });
      await tx.insert(accounts).values({ userId: id, accountId: id, providerId: "credential", password: await hashPassword(password) });
      await tx.insert(userRoles).values(roleSlugs.map((s) => ({ userId: id, roleId: roleBy.get(s)! })));
    });
    creds.push({ name, username, password, kelas: cls.find((c) => c.id === classroomId)?.name });
  }
  await audit(db, { schoolId: admin.schoolId, actorId: admin.id, action: "user.import", meta: { kind, created: creds.length, errors: errors.length } });
  revalidatePath("/admin/pengguna");
  return { creds, errors };
}

export async function resetPasswordAction(_: ImportState, fd: FormData): Promise<ImportState> {
  const admin = await requirePermission("user.manage");
  const id = norm(fd.get("userId"));
  const [u] = await db.select().from(users).where(and(eq(users.id, id), eq(users.schoolId, admin.schoolId)));
  if (!u) return { errors: ["Pengguna tidak ditemukan"] };
  if (!(await canManageTarget(admin, id))) return { errors: ["Tidak diizinkan: akun ini punya izin lebih besar dari izinmu."] };
  const password = tempPassword();
  await db.update(accounts).set({ password: await hashPassword(password) }).where(eq(accounts.userId, id));
  await db.update(users).set({ mustChangePassword: true }).where(eq(users.id, id));
  await audit(db, { schoolId: admin.schoolId, actorId: admin.id, action: "user.reset_password", targetType: "user", targetId: id });
  return { creds: [{ name: u.name, username: u.username ?? "", password }] };
}

export async function setRolesAction(userId: string, fd: FormData): Promise<void> {
  const admin = await requirePermission("user.manage");
  const slugs = fd.getAll("role").map(String);
  const [target] = await db.select({ id: users.id }).from(users).where(and(eq(users.id, userId), eq(users.schoolId, admin.schoolId)));
  if (!target || !(await canManageTarget(admin, userId))) return;
  const rl = await db.select().from(roles).where(inArray(roles.slug, slugs));
  if (!(await canAssignRoles(admin, rl.map((r) => r.id)))) return;
  await db.transaction(async (tx) => {
    await tx.delete(userRoles).where(eq(userRoles.userId, userId));
    if (rl.length) await tx.insert(userRoles).values(rl.map((r) => ({ userId, roleId: r.id })));
    await audit(tx, { schoolId: admin.schoolId, actorId: admin.id, action: "user.set_roles", targetType: "user", targetId: userId, meta: slugs });
  });
  revalidatePath("/admin/pengguna");
}

/** Kenaikan kelas massal: X→XI, XI→XII, XII→alumni (akun dinonaktifkan). Kelas tujuan dicocokkan lewat grade+1 dan akhiran nama. */
export async function promoteClassesAction(): Promise<void> {
  const admin = await requirePermission("user.manage");
  const cls = await db.select().from(classrooms).where(eq(classrooms.schoolId, admin.schoolId));
  await db.transaction(async (tx) => {
    for (const c of [...cls].sort((a, b) => b.grade - a.grade)) {
      if (c.grade >= 12) { await tx.update(users).set({ active: false }).where(eq(users.classroomId, c.id)); continue; }
      const suffix = c.name.replace(/^[XIV]+\s*[-]?\s*/i, "").trim().toLowerCase();
      const next = cls.find((n) => n.grade === c.grade + 1 && n.name.replace(/^[XIV]+\s*[-]?\s*/i, "").trim().toLowerCase() === suffix);
      if (next) await tx.update(users).set({ classroomId: next.id }).where(eq(users.classroomId, c.id));
    }
  });
  revalidatePath("/admin/pengguna");
}

// ───── Master data ─────
const s = (fd: FormData, k: string) => norm(fd.get(k));
const n = (fd: FormData, k: string, d = 0) => (Number.isFinite(Number(fd.get(k))) && fd.get(k) !== "" ? Number(fd.get(k)) : d);

const KIND_PERM: Record<string, string> = { barang: "inventory.manage", alat: "store.manage" };

export async function addMasterAction(kind: string, fd: FormData): Promise<void> {
  const u = await requirePermission(KIND_PERM[kind] ?? "master.manage");
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: `master.add.${kind}`, meta: { name: s(fd, "name") } });
  const sid = u.schoolId;
  if (kind === "kelas") await db.insert(classrooms).values({ schoolId: sid, name: s(fd, "name"), grade: n(fd, "grade", 10) });
  else if (kind === "lokasi") await db.insert(locations).values({ schoolId: sid, name: s(fd, "name"), kind: s(fd, "kind") || "ruang" });
  else if (kind === "kategori") await db.insert(reportCategories).values({ schoolId: sid, name: s(fd, "name"), isOther: fd.get("other") === "on" });
  else if (kind === "alat") await db.insert(storeItems).values({ schoolId: sid, name: s(fd, "name"), price: n(fd, "price", 10), stock: n(fd, "stock"), weeklyLimit: n(fd, "weekly", 1) });
  else if (kind === "barang") {
    const mode = fd.get("mode") === "unit" ? "unit" : "bulk";
    const [t] = await db.insert(itemTypes).values({ schoolId: sid, name: s(fd, "name"), mode, locationId: s(fd, "locationId") || null, stock: mode === "bulk" ? n(fd, "stock") : 0, requiresApproval: fd.get("approval") === "on", loanDays: n(fd, "days") }).returning();
    if (mode === "unit") { const c = Math.max(1, n(fd, "stock", 1)); await db.insert(itemUnits).values(Array.from({ length: c }, (_, i) => ({ itemTypeId: t.id, label: `${t.name.slice(0, 3).toUpperCase()}-${String(i + 1).padStart(2, "0")}` }))); }
  }
  revalidatePath("/admin/master");
  bustRef(sid);
}

export async function restockAction(kind: "alat" | "barang", id: string, fd: FormData): Promise<void> {
  const u = await requirePermission(KIND_PERM[kind]);
  const add = n(fd, "add");
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: `stock.add.${kind}`, targetId: id, meta: { add } });
  if (kind === "alat") await db.update(storeItems).set({ stock: sql`${storeItems.stock} + ${add}` }).where(and(eq(storeItems.id, id), eq(storeItems.schoolId, u.schoolId)));
  else await db.update(itemTypes).set({ stock: sql`${itemTypes.stock} + ${add}` }).where(and(eq(itemTypes.id, id), eq(itemTypes.schoolId, u.schoolId)));
  revalidatePath("/admin/master");
}

// ───── Kalender ─────
export async function saveTermAction(fd: FormData): Promise<void> {
  const u = await requirePermission("master.manage");
  const days = fd.getAll("day").map(String).join(",") || "1,2,3,4,5";
  const [t] = await db.select().from(terms).where(eq(terms.schoolId, u.schoolId)).limit(1);
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: "calendar.term.save", meta: { start: s(fd, "start"), end: s(fd, "end"), days } });
  const v = { name: s(fd, "name") || "Semester", startDate: s(fd, "start"), endDate: s(fd, "end"), schoolDays: days };
  if (t) await db.update(terms).set(v).where(eq(terms.id, t.id)); else await db.insert(terms).values({ schoolId: u.schoolId, ...v });
  revalidatePath("/admin/kalender");
}
export async function upsertHolidayAction(input: { id?: string; date: string; endDate?: string; name: string; kind: "libur" | "kegiatan" }): Promise<{ error?: string }> {
  const u = await requirePermission("master.manage");
  const name = input.name.trim(), re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(input.date) || !name) return { error: "Nama dan tanggal wajib diisi" };
  const end = input.endDate && input.endDate !== input.date ? input.endDate : null;
  if (end && (!re.test(end) || end < input.date)) return { error: "Tanggal selesai tidak boleh sebelum mulai" };
  if (end && (new Date(end).getTime() - new Date(input.date).getTime()) / 86400000 > 365) return { error: "Maksimal 1 tahun" };
  const kind = input.kind === "kegiatan" ? "kegiatan" : "libur";
  const v = { date: input.date, endDate: end, name, kind } as const;
  if (input.id) await db.update(holidays).set(v).where(and(eq(holidays.id, input.id), eq(holidays.schoolId, u.schoolId)));
  else await db.insert(holidays).values({ schoolId: u.schoolId, ...v });
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: input.id ? "calendar.event.update" : "calendar.event.add", targetId: input.id, meta: v });
  revalidatePath("/admin/kalender");
  return {};
}
export async function removeHolidayAction(id: string): Promise<void> {
  const u = await requirePermission("master.manage");
  await db.delete(holidays).where(and(eq(holidays.id, id), eq(holidays.schoolId, u.schoolId)));
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: "calendar.holiday.remove", targetId: id });
  revalidatePath("/admin/kalender");
}

// ───── QR ─────
export async function createQrAction(fd: FormData): Promise<void> {
  const u = await requirePermission("master.manage");
  const [type, id] = s(fd, "target").split(":");
  if (!["location", "item_unit", "item_type"].includes(type) || !id) return;
  // target harus milik sekolah pelaku
  const own = type === "location" ? await db.select({ id: locations.id }).from(locations).where(and(eq(locations.id, id), eq(locations.schoolId, u.schoolId)))
    : type === "item_type" ? await db.select({ id: itemTypes.id }).from(itemTypes).where(and(eq(itemTypes.id, id), eq(itemTypes.schoolId, u.schoolId)))
    : await db.select({ id: itemUnits.id }).from(itemUnits).innerJoin(itemTypes, eq(itemTypes.id, itemUnits.itemTypeId)).where(and(eq(itemUnits.id, id), eq(itemTypes.schoolId, u.schoolId)));
  if (!own.length) return;
  await db.insert(qrCodes).values({ schoolId: u.schoolId, code: await freshCode(), targetType: type as "location", targetId: id });
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: "qr.create", targetType: type, targetId: id });
  revalidatePath("/admin/qr");
}
export async function toggleQrAction(id: string, active: boolean): Promise<void> {
  const u = await requirePermission("master.manage");
  await db.update(qrCodes).set({ active }).where(and(eq(qrCodes.id, id), eq(qrCodes.schoolId, u.schoolId)));
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: active ? "qr.activate" : "qr.deactivate", targetType: "qr", targetId: id });
  revalidatePath("/admin/qr");
}

async function freshCode() {
  for (;;) {
    const c = shortCode();
    const [hit] = await db.select({ id: qrCodes.id }).from(qrCodes).where(eq(qrCodes.code, c));
    if (!hit) return c;
  }
}

/** Rotasi: kode baru untuk target yang sama; kode lama langsung tidak berlaku (stiker lama perlu diganti). */
export async function rotateQrAction(id: string): Promise<void> {
  const u = await requirePermission("master.manage");
  const [q] = await db.select().from(qrCodes).where(and(eq(qrCodes.id, id), eq(qrCodes.schoolId, u.schoolId)));
  if (!q) return;
  const code = await freshCode();
  await db.update(qrCodes).set({ code, rotatedAt: new Date(), active: true }).where(eq(qrCodes.id, id));
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: "qr.rotate", targetType: "qr", targetId: id, meta: { oldCode: q.code } });
  revalidatePath("/admin/qr");
}

export async function rotateAllQrAction(): Promise<void> {
  const u = await requirePermission("master.manage");
  const all = await db.select().from(qrCodes).where(and(eq(qrCodes.schoolId, u.schoolId), eq(qrCodes.active, true)));
  for (const q of all) await db.update(qrCodes).set({ code: await freshCode(), rotatedAt: new Date() }).where(eq(qrCodes.id, q.id));
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: "qr.rotate_all", meta: { count: all.length } });
  revalidatePath("/admin/qr");
}

// ───── Penanggung jawab lokasi & wali kelas ─────
export async function assignManagerAction(fd: FormData): Promise<void> {
  const u = await requirePermission("master.manage");
  const locationId = s(fd, "locationId"), userId = s(fd, "userId");
  if (!locationId || !userId) return;
  const [l] = await db.select({ id: locations.id }).from(locations).where(and(eq(locations.id, locationId), eq(locations.schoolId, u.schoolId)));
  const [p] = await db.select({ id: users.id }).from(users).where(and(eq(users.id, userId), eq(users.schoolId, u.schoolId)));
  if (!l || !p) return;
  await db.insert(locationManagers).values({ locationId, userId }).onConflictDoNothing();
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: "location.manager.add", targetId: locationId, meta: { userId } });
  revalidatePath("/admin/master");
}
export async function removeManagerAction(locationId: string, userId: string): Promise<void> {
  const u = await requirePermission("master.manage");
  const [l] = await db.select({ id: locations.id }).from(locations).where(and(eq(locations.id, locationId), eq(locations.schoolId, u.schoolId)));
  if (!l) return;
  await db.delete(locationManagers).where(and(eq(locationManagers.locationId, locationId), eq(locationManagers.userId, userId)));
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: "location.manager.remove", targetId: locationId, meta: { userId } });
  revalidatePath("/admin/master");
}
export async function setHomeroomAction(fd: FormData): Promise<void> {
  const u = await requirePermission("master.manage");
  const classroomId = s(fd, "classroomId"), userId = s(fd, "userId");
  if (!classroomId) return;
  if (userId && !(await db.select({ id: users.id }).from(users).where(and(eq(users.id, userId), eq(users.schoolId, u.schoolId)))).length) return;
  await db.update(classrooms).set({ homeroomTeacherId: userId || null }).where(and(eq(classrooms.id, classroomId), eq(classrooms.schoolId, u.schoolId)));
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: "classroom.homeroom.set", targetId: classroomId, meta: { userId } });
  revalidatePath("/admin/master"); bustRef(u.schoolId);
}

/** Ubah data satu pengguna (nama, NIS/NIP, kelas, aktif, peran). Anti-eskalasi + tidak boleh mengunci diri sendiri. */
export async function createUserAction(fd: FormData): Promise<{ error?: string; notice?: string }> {
  const admin = await requirePermission("user.manage");
  const name = norm(fd.get("name"));
  if (!name) return { error: "Nama wajib diisi." };
  const slugs = fd.getAll("role").map(String);
  if (!slugs.length) return { error: "Pilih minimal satu peran." };
  const rl = await db.select().from(roles).where(inArray(roles.slug, slugs));
  if (rl.length !== new Set(slugs).size) return { error: "Peran tidak valid." };
  if (!(await canAssignRoles(admin, rl.map((r) => r.id)))) return { error: "Kamu tidak boleh menetapkan peran dengan izin lebih besar dari izinmu." };
  const cid = norm(fd.get("classroomId"));
  const classroomId = cid && cid !== "none" ? cid : null;
  if (classroomId && !(await db.select({ id: classrooms.id }).from(classrooms).where(and(eq(classrooms.id, classroomId), eq(classrooms.schoolId, admin.schoolId)))).length) return { error: "Kelas tidak valid." };
  const taken = new Set((await db.select({ u: users.username }).from(users)).map((t) => t.u!).filter(Boolean));
  let username = norm(fd.get("username")).toLowerCase();
  if (username) {
    if (!/^[a-z0-9._]{3,30}$/.test(username)) return { error: "Username 3–30 karakter: huruf kecil, angka, titik, garis bawah." };
    if (taken.has(username)) return { error: "Username sudah dipakai." };
  } else username = makeUsername(name, taken);
  const given = String(fd.get("password") ?? "");
  if (given && given.length < 8) return { error: "Password minimal 8 karakter." };
  const password = given || tempPassword(), id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(users).values({ id, schoolId: admin.schoolId, name, email: `${username}@kelasku.local`, username, displayUsername: username, nis: norm(fd.get("nis")) || null, nip: norm(fd.get("nip")) || null, classroomId, mustChangePassword: true });
    await tx.insert(accounts).values({ userId: id, accountId: id, providerId: "credential", password: await hashPassword(password) });
    await tx.insert(userRoles).values(rl.map((r) => ({ userId: id, roleId: r.id })));
    await audit(tx, { schoolId: admin.schoolId, actorId: admin.id, action: "user.create", targetType: "user", targetId: id, meta: { username, roles: slugs } });
  });
  revalidatePath("/admin/pengguna");
  return { notice: given ? `Akun ${username} dibuat.` : `Akun dibuat — username: ${username} · password sementara: ${password} (catat sekarang)` };
}

type BulkRes = { error?: string; notice?: string };

/** Aktifkan/nonaktifkan banyak akun. Lewati diri sendiri dan akun berizin lebih besar. */
export async function bulkSetActiveAction(active: boolean, ids: string[]): Promise<BulkRes> {
  const admin = await requirePermission("user.manage");
  const list = [...new Set(ids.map(String))].slice(0, 500);
  const found = list.length ? await db.select({ id: users.id }).from(users).where(and(inArray(users.id, list), eq(users.schoolId, admin.schoolId))) : [];
  const done: string[] = []; let skipped = 0;
  for (const { id } of found) {
    if ((!active && id === admin.id) || !(await canManageTarget(admin, id))) { skipped++; continue; }
    done.push(id);
  }
  if (done.length) {
    await db.update(users).set({ active }).where(inArray(users.id, done));
    await audit(db, { schoolId: admin.schoolId, actorId: admin.id, action: active ? "user.bulk_activate" : "user.bulk_deactivate", meta: { ids: done } });
    revalidatePath("/admin/pengguna");
  }
  return { notice: done.length ? `${done.length} akun ${active ? "diaktifkan" : "dinonaktifkan"}.` : undefined, error: skipped ? `${skipped} dilewati (akun sendiri / izin lebih besar).` : undefined };
}

/** Pindahkan banyak pengguna ke satu kelas ("none" = tanpa kelas). */
export async function bulkSetClassAction(ids: string[], classroomId?: string): Promise<BulkRes> {
  const admin = await requirePermission("user.manage");
  const cid = classroomId && classroomId !== "none" ? classroomId : null;
  if (cid && !(await db.select({ id: classrooms.id }).from(classrooms).where(and(eq(classrooms.id, cid), eq(classrooms.schoolId, admin.schoolId)))).length) return { error: "Kelas tidak valid." };
  const list = [...new Set(ids.map(String))].slice(0, 500);
  if (!list.length) return { error: "Tidak ada pengguna dipilih." };
  await db.update(users).set({ classroomId: cid }).where(and(inArray(users.id, list), eq(users.schoolId, admin.schoolId)));
  await audit(db, { schoolId: admin.schoolId, actorId: admin.id, action: "user.bulk_set_class", meta: { classroomId: cid, ids: list } });
  revalidatePath("/admin/pengguna");
  return { notice: `${list.length} pengguna dipindahkan.` };
}

export async function updateUserAction(userId: string, fd: FormData): Promise<{ error?: string }> {
  const admin = await requirePermission("user.manage");
  const [target] = await db.select().from(users).where(and(eq(users.id, userId), eq(users.schoolId, admin.schoolId)));
  if (!target) return { error: "Pengguna tidak ditemukan." };
  if (!(await canManageTarget(admin, userId))) return { error: "Tidak diizinkan: akun ini punya izin lebih besar dari izinmu." };
  const name = norm(fd.get("name"));
  if (!name) return { error: "Nama wajib diisi." };
  const active = fd.get("active") === "on";
  if (userId === admin.id && !active) return { error: "Tidak bisa menonaktifkan akun sendiri." };
  const slugs = fd.getAll("role").map(String);
  const rl = slugs.length ? await db.select().from(roles).where(inArray(roles.slug, slugs)) : [];
  if (!(await canAssignRoles(admin, rl.map((r) => r.id)))) return { error: "Kamu tidak boleh menetapkan peran dengan izin lebih besar dari izinmu." };
  const cid = norm(fd.get("classroomId"));
  if (cid && cid !== "none" && !(await db.select({ id: classrooms.id }).from(classrooms).where(and(eq(classrooms.id, cid), eq(classrooms.schoolId, admin.schoolId)))).length) return { error: "Kelas tidak valid." };
  await db.transaction(async (tx) => {
    await tx.update(users).set({ name, nis: norm(fd.get("nis")) || null, nip: norm(fd.get("nip")) || null, classroomId: cid && cid !== "none" ? cid : null, active }).where(eq(users.id, userId));
    await tx.delete(userRoles).where(eq(userRoles.userId, userId));
    if (rl.length) await tx.insert(userRoles).values(rl.map((r) => ({ userId, roleId: r.id })));
    await audit(tx, { schoolId: admin.schoolId, actorId: admin.id, action: "user.update", targetType: "user", targetId: userId, meta: { name, active, roles: slugs } });
  });
  revalidatePath("/admin/pengguna");
  return {};
}
