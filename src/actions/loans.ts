"use server";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { itemTypes, itemUnits, loans } from "@/db/schema";
import { can, requirePermission, requireUser } from "@/lib/session";
import { getCalendarCfg } from "@/lib/calendar-db";
import { loanDueAt } from "@/lib/calendar";
import { award } from "@/lib/points";
import { notify } from "@/lib/notify";
import { audit } from "@/lib/audit";
import type { FormState } from "./auth";

async function managersOf(tx: Pick<typeof db, "select">, locationId: string | null) {
  const { locationManagers, permissions, rolePermissions, userRoles } = await import("@/db/schema");
  const staff = await tx.select({ id: userRoles.userId }).from(userRoles)
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, userRoles.roleId))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId)).where(eq(permissions.slug, "loan.approve"));
  const pj = locationId ? await tx.select({ id: locationManagers.userId }).from(locationManagers).where(eq(locationManagers.locationId, locationId)) : [];
  return [...staff, ...pj].map((r) => r.id);
}

export async function borrowAction(itemTypeId: string, unitId: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const u = await requirePermission("loan.borrow");
  const qty = Math.min(50, Math.max(1, Math.floor(Number(fd.get("qty") ?? 1)) || 1));
  const cfg = await getCalendarCfg(u.schoolId);
  let err: string | undefined;
  await db.transaction(async (tx) => {
    const [type] = await tx.select().from(itemTypes).where(and(eq(itemTypes.id, itemTypeId), eq(itemTypes.schoolId, u.schoolId)));
    if (!type) { err = "Barang tidak ditemukan"; return; }
    let useUnit: string | null = null, q = 1;
    if (type.mode === "unit") {
      const [unit] = unitId
        ? await tx.select().from(itemUnits).where(and(eq(itemUnits.id, unitId), eq(itemUnits.itemTypeId, itemTypeId), eq(itemUnits.status, "tersedia")))
        : await tx.select().from(itemUnits).where(and(eq(itemUnits.itemTypeId, itemTypeId), eq(itemUnits.status, "tersedia"))).limit(1);
      if (!unit) { err = "Tidak ada unit tersedia"; return; }
      // klaim atomik: hanya satu peminjam yang berhasil mengubah status dari tersedia
      const r = await tx.update(itemUnits).set({ status: "dipinjam" }).where(and(eq(itemUnits.id, unit.id), eq(itemUnits.itemTypeId, itemTypeId), eq(itemUnits.status, "tersedia"))).returning({ id: itemUnits.id });
      if (!r.length) { err = "Unit baru saja dipinjam orang lain"; return; }
      useUnit = unit.id;
    } else {
      q = qty;
      const r = await tx.update(itemTypes).set({ stock: sql`${itemTypes.stock} - ${q}` }).where(and(eq(itemTypes.id, itemTypeId), sql`${itemTypes.stock} >= ${q}`)).returning({ id: itemTypes.id });
      if (!r.length) { err = "Stok tidak cukup"; return; }
    }
    const now = new Date();
    const needs = type.requiresApproval;
    await tx.insert(loans).values({
      schoolId: u.schoolId, userId: u.id, itemTypeId, unitId: useUnit, quantity: q,
      status: needs ? "diajukan" : "dipinjam", borrowedAt: needs ? null : now, dueAt: needs ? null : loanDueAt(now, type.loanDays, cfg),
    });
    if (needs) await notify(tx, await managersOf(tx, type.locationId), { title: "Permintaan pinjam", body: `${u.name} · ${type.name}`, href: "/sarpras/pinjam" });
  });
  if (err) return { error: err };
  revalidatePath("/pinjam");
  return { error: undefined };
}

export async function decideLoanAction(loanId: string, fd: FormData): Promise<void> {
  const approve = fd.get("decision") === "setuju";
  const note = String(fd.get("note") ?? "").trim();
  const actor = await requireUser();
  await db.transaction(async (tx) => {
    const [l] = await tx.select().from(loans).where(and(eq(loans.id, loanId), eq(loans.schoolId, actor.schoolId)));
    if (!l || l.status !== "diajukan") return;
    const [type] = await tx.select().from(itemTypes).where(eq(itemTypes.id, l.itemTypeId));
    if (!(await can(actor, "loan.approve", { locationId: type.locationId ?? undefined }))) throw new Error("Tidak punya izin");
    // pengaman status: hanya satu keputusan yang berlaku untuk satu pengajuan
    const guard = and(eq(loans.id, l.id), eq(loans.status, "diajukan"));
    if (approve) {
      const now = new Date();
      const done = await tx.update(loans).set({ status: "dipinjam", borrowedAt: now, dueAt: loanDueAt(now, type.loanDays, await getCalendarCfg(l.schoolId)), handledBy: actor.id }).where(guard).returning({ id: loans.id });
      if (!done.length) return;
    } else {
      const done = await tx.update(loans).set({ status: "ditolak", note, handledBy: actor.id }).where(guard).returning({ id: loans.id });
      if (!done.length) return;
      if (l.unitId) await tx.update(itemUnits).set({ status: "tersedia" }).where(eq(itemUnits.id, l.unitId));
      else await tx.update(itemTypes).set({ stock: sql`${itemTypes.stock} + ${l.quantity}` }).where(eq(itemTypes.id, l.itemTypeId));
    }
    await notify(tx, [l.userId], { title: approve ? "Pinjaman disetujui" : "Pinjaman ditolak", body: `${type.name}${note ? " · " + note : ""}`, href: "/pinjam" });
    await audit(tx, { schoolId: l.schoolId, actorId: actor.id, action: approve ? "loan.approve" : "loan.reject", targetType: "loan", targetId: l.id });
  });
  revalidatePath("/sarpras/pinjam");
}

export async function requestReturnAction(loanId: string): Promise<void> {
  const u = await requirePermission("loan.borrow");
  await db.update(loans).set({ status: "menunggu_cek", returnRequestedAt: new Date() })
    .where(and(eq(loans.id, loanId), eq(loans.userId, u.id), sql`${loans.status} in ('dipinjam','terlambat')`));
  revalidatePath("/pinjam");
}

const BAD = { rusak_ringan: "perbaikan", rusak_berat: "perbaikan", hilang: "hilang" } as const;

export async function confirmReturnAction(loanId: string, fd: FormData): Promise<void> {
  const actor = await requireUser();
  const condition = String(fd.get("condition")) as "baik" | "rusak_ringan" | "rusak_berat" | "hilang";
  const note = String(fd.get("note") ?? "").trim();
  if (!["baik", "rusak_ringan", "rusak_berat", "hilang"].includes(condition)) return;
  await db.transaction(async (tx) => {
    const [l] = await tx.select().from(loans).where(and(eq(loans.id, loanId), eq(loans.schoolId, actor.schoolId)));
    if (!l || !["menunggu_cek", "dipinjam", "terlambat"].includes(l.status)) return;
    const [type] = await tx.select().from(itemTypes).where(eq(itemTypes.id, l.itemTypeId));
    if (!(await can(actor, "loan.confirm_return", { locationId: type.locationId ?? undefined }))) throw new Error("Tidak punya izin");
    const now = new Date();
    const late = !!l.dueAt && now > l.dueAt && l.status !== "menunggu_cek" ? true : !!l.dueAt && !!l.returnRequestedAt && l.returnRequestedAt > l.dueAt;
    // pengaman status: pengembalian hanya bisa dikonfirmasi sekali (stok & poin tidak ganda)
    const done = await tx.update(loans).set({ status: "selesai", returnedAt: now, condition, note, handledBy: actor.id })
      .where(and(eq(loans.id, l.id), inArray(loans.status, ["menunggu_cek", "dipinjam", "terlambat"]))).returning({ id: loans.id });
    if (!done.length) return;
    if (condition === "baik") {
      if (l.unitId) await tx.update(itemUnits).set({ status: "tersedia" }).where(eq(itemUnits.id, l.unitId));
      else await tx.update(itemTypes).set({ stock: sql`${itemTypes.stock} + ${l.quantity}` }).where(eq(itemTypes.id, type.id));
    } else if (l.unitId) await tx.update(itemUnits).set({ status: BAD[condition] }).where(eq(itemUnits.id, l.unitId));
    // poin
    const rule = condition === "baik" ? (late ? null : "loan_on_time") : condition === "hilang" ? "loan_lost" : "loan_damaged";
    if (rule) await award(tx, { userId: l.userId, schoolId: l.schoolId, ruleCode: rule, sourceType: "loan", sourceId: l.id, actorId: actor.id, reason: type.name });
    await notify(tx, [l.userId], { title: "Pengembalian dicek", body: `${type.name} · ${condition.replace("_", " ")}`, href: "/pinjam" });
    await audit(tx, { schoolId: l.schoolId, actorId: actor.id, action: "loan.confirm_return", targetType: "loan", targetId: l.id, meta: { condition } });
  });
  revalidatePath("/sarpras/pinjam");
}
