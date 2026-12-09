"use server";
import { revalidatePath } from "next/cache";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { assignmentCompletions, assignments, classrooms, pointLedger, redemptions, storeItems, users } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { award } from "@/lib/points";
import { shortCode } from "@/lib/ids";
import { claimExpiry } from "@/lib/calendar";
import { getCalendarCfg } from "@/lib/calendar-db";
import { refundClaim } from "@/lib/claims";
import { audit } from "@/lib/audit";
import type { FormState } from "./auth";

class RedeemError extends Error {}
const TEACHER_DAILY = 50, STUDENT_DAILY = 10;
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

export async function createAssignmentAction(fd: FormData): Promise<void> {
  const u = await requirePermission("assignment.manage");
  const title = String(fd.get("title") ?? "").trim(), subject = String(fd.get("subject") ?? "").trim();
  const classroomId = String(fd.get("classroomId") ?? ""), due = String(fd.get("dueAt") ?? "");
  if (!title || !subject || !classroomId || !due) return;
  const [cl] = await db.select({ id: classrooms.id }).from(classrooms).where(and(eq(classrooms.id, classroomId), eq(classrooms.schoolId, u.schoolId)));
  if (!cl) return;
  const dueAt = new Date(due); dueAt.setHours(23, 59, 0, 0);
  await db.insert(assignments).values({ schoolId: u.schoolId, teacherId: u.id, classroomId, title, subject, dueAt });
  revalidatePath("/guru"); revalidatePath("/misi");
}

export async function validateAssignmentAction(assignmentId: string, fd: FormData): Promise<void> {
  const u = await requirePermission("points.award_assignment");
  const ids = fd.getAll("student").map(String);
  if (!ids.length) return;
  await db.transaction(async (tx) => {
    const [a] = await tx.select().from(assignments).where(and(eq(assignments.id, assignmentId), eq(assignments.schoolId, u.schoolId)));
    if (!a) return;
    // hanya siswa kelas penugasan ini
    const valid = new Set((await tx.select({ id: users.id }).from(users).where(and(inArray(users.id, ids), eq(users.classroomId, a.classroomId), eq(users.schoolId, u.schoolId)))).map((x) => x.id));
    for (const userId of ids.filter((x) => valid.has(x))) {
      const ins = await tx.insert(assignmentCompletions).values({ assignmentId, userId }).onConflictDoNothing().returning();
      if (!ins.length) continue;
      const row = await award(tx, { userId, schoolId: a.schoolId, ruleCode: "assignment_on_time", sourceType: "assignment", sourceId: assignmentId, actorId: u.id, reason: a.title });
      await tx.update(assignmentCompletions).set({ ledgerId: row?.id }).where(and(eq(assignmentCompletions.assignmentId, assignmentId), eq(assignmentCompletions.userId, userId)));
      await tx.update(users).set({ streak: sql`${users.streak} + 1` }).where(eq(users.id, userId));
    }
    await audit(tx, { schoolId: a.schoolId, actorId: u.id, action: "points.award_assignment", targetType: "assignment", targetId: assignmentId, meta: { count: ids.length } });
  });
  revalidatePath("/guru");
}

/** Batalkan validasi: entri ledger pembalik (ledger tidak pernah diedit/dihapus). */
export async function undoCompletionAction(assignmentId: string, userId: string): Promise<void> {
  const u = await requirePermission("points.award_assignment");
  await db.transaction(async (tx) => {
    const [own] = await tx.select({ id: assignments.id }).from(assignments).where(and(eq(assignments.id, assignmentId), eq(assignments.schoolId, u.schoolId)));
    if (!own) return;
    const [c] = await tx.select().from(assignmentCompletions).where(and(eq(assignmentCompletions.assignmentId, assignmentId), eq(assignmentCompletions.userId, userId)));
    if (!c?.ledgerId) return;
    const [orig] = await tx.select().from(pointLedger).where(eq(pointLedger.id, c.ledgerId));
    // hanya satu pembatalan yang berlaku (delete…returning), cegah entri pembalik ganda
    const del = await tx.delete(assignmentCompletions).where(and(eq(assignmentCompletions.assignmentId, assignmentId), eq(assignmentCompletions.userId, userId))).returning({ id: assignmentCompletions.userId });
    if (!del.length) return;
    await award(tx, { userId, schoolId: orig.schoolId, balance: -orig.balanceDelta, xp: -orig.xpDelta, sourceType: "reversal", sourceId: assignmentId, actorId: u.id, reversesId: orig.id, reason: "Validasi dibatalkan" });
    await tx.update(users).set({ streak: sql`max(${users.streak} - 1, 0)` }).where(eq(users.id, userId));
  });
  revalidatePath("/guru");
}

export async function awardActivityAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requirePermission("points.award_activity");
  const userId = String(fd.get("userId") ?? ""), reason = String(fd.get("reason") ?? "").trim();
  const amount = Math.floor(Number(fd.get("amount")));
  if (!userId || !reason || !(amount > 0)) return { error: "Isi siswa, jumlah, dan alasan" };
  const [target] = await db.select({ id: users.id }).from(users).where(and(eq(users.id, userId), eq(users.schoolId, u.schoolId)));
  if (!target) return { error: "Siswa tidak ditemukan" };
  let err: string | undefined;
  // cek batas + beri poin dalam satu transaksi (diserialkan), supaya kirim ganda tidak melewati batas harian
  await db.transaction(async (tx) => {
    const sum = async (where: ReturnType<typeof and>) => (await tx.select({ s: sql<number>`coalesce(sum(${pointLedger.balanceDelta}),0)` }).from(pointLedger).where(where))[0].s;
    const base = and(eq(pointLedger.ruleCode, "activity"), gte(pointLedger.createdAt, today()));
    if ((await sum(and(base, eq(pointLedger.actorId, u.id)))) + amount > TEACHER_DAILY) { err = `Batas ${TEACHER_DAILY} poin keaktifan/hari tercapai`; return; }
    if ((await sum(and(base, eq(pointLedger.userId, userId)))) + amount > STUDENT_DAILY) { err = `Batas ${STUDENT_DAILY} poin/siswa/hari tercapai`; return; }
    await award(tx, { userId, schoolId: u.schoolId, ruleCode: "activity", balance: amount, xp: amount, sourceType: "manual", actorId: u.id, reason });
    await audit(tx, { schoolId: u.schoolId, actorId: u.id, action: "points.award_activity", targetType: "user", targetId: userId, meta: { amount, reason } });
  });
  if (err) return { error: err };
  revalidatePath("/guru");
  return { error: undefined };
}

export async function redeemAction(storeItemId: string): Promise<FormState> {
  const u = await requirePermission("store.redeem");
  const cfg = await getCalendarCfg(u.schoolId);
  let err: string | undefined;
  try { await db.transaction(async (tx) => {
    const [it] = await tx.select().from(storeItems).where(and(eq(storeItems.id, storeItemId), eq(storeItems.schoolId, u.schoolId)));
    if (!it) { err = "Item tidak ada"; return; }
    if (it.stock - it.reserved <= 0) { err = "Stok habis"; return; }
    const weekAgo = new Date(Date.now() - 7 * 86400_000);
    const used = await tx.select({ id: redemptions.id }).from(redemptions).where(and(eq(redemptions.userId, u.id), eq(redemptions.storeItemId, it.id), gte(redemptions.createdAt, weekAgo), inArray(redemptions.status, ["aktif", "diambil"])));
    if (used.length >= it.weeklyLimit) { err = `Batas ${it.weeklyLimit}× per minggu untuk item ini`; return; }
    const ok = await tx.update(users).set({ balance: sql`${users.balance} - ${it.price}` }).where(and(eq(users.id, u.id), sql`${users.balance} >= ${it.price}`)).returning({ id: users.id });
    if (!ok.length) { err = "Saldo poin kurang"; return; }
    const res = await tx.update(storeItems).set({ reserved: sql`${storeItems.reserved} + 1` }).where(and(eq(storeItems.id, it.id), sql`${storeItems.stock} - ${storeItems.reserved} > 0`)).returning({ id: storeItems.id });
    if (!res.length) throw new RedeemError("Stok habis"); // rollback potongan saldo
    const code = shortCode();
    const [r] = await tx.insert(redemptions).values({ schoolId: u.schoolId, userId: u.id, storeItemId: it.id, price: it.price, code, expiresAt: claimExpiry(new Date(), cfg) }).returning({ id: redemptions.id });
    // ledger: saldo sudah dipotong di atas, catat entri tanpa mengubah cache lagi
    await tx.insert(pointLedger).values({ schoolId: u.schoolId, userId: u.id, balanceDelta: -it.price, xpDelta: 0, sourceType: "redeem", sourceId: r.id, reason: `Tukar ${it.name}` });
  }); } catch (e) { if (e instanceof RedeemError) err = e.message; else throw e; }
  revalidatePath("/tukar");
  return err ? { error: err } : { error: undefined };
}

export async function cancelClaimAction(id: string): Promise<void> {
  const u = await requirePermission("store.redeem");
  const [r] = await db.select().from(redemptions).where(and(eq(redemptions.id, id), eq(redemptions.userId, u.id)));
  if (r) await refundClaim(id, "dibatalkan");
  revalidatePath("/tukar");
}

export async function fulfillClaimAction(fd: FormData): Promise<void> {
  const u = await requirePermission("store.fulfill_claim");
  const code = String(fd.get("code") ?? "").trim().toUpperCase();
  await db.transaction(async (tx) => {
    const r = await tx.update(redemptions).set({ status: "diambil" }).where(and(eq(redemptions.code, code), eq(redemptions.schoolId, u.schoolId), eq(redemptions.status, "aktif"), gte(redemptions.expiresAt, new Date()))).returning();
    if (!r.length) return;
    await tx.update(storeItems).set({ stock: sql`${storeItems.stock} - 1`, reserved: sql`${storeItems.reserved} - 1` }).where(eq(storeItems.id, r[0].storeItemId));
    await audit(tx, { schoolId: u.schoolId, actorId: u.id, action: "store.fulfill_claim", targetType: "redemption", targetId: r[0].id });
  });
  revalidatePath("/sarpras/klaim");
}
