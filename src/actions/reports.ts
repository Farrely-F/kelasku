"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq, gte, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { reportCategories, reportPhotos, reports, reportSupporters, reportUpdates, users } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { award } from "@/lib/points";
import { notify } from "@/lib/notify";
import { audit } from "@/lib/audit";
import type { FormState } from "./auth";

const DAILY_LIMIT = 5;

export async function createReportAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requirePermission("report.create");
  const p = z.object({
    locationId: z.string().min(1, "Pilih lokasi"), categoryId: z.string().min(1, "Pilih kategori"),
    description: z.string().max(1000).default(""), photos: z.string().default("[]"),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  let keys: string[];
  try { keys = z.array(z.string().regex(/^reports\/[0-9a-f-]{36}\.jpg$/)).max(3).parse(JSON.parse(p.data.photos)); }
  catch { return { error: "Foto tidak valid (maks. 3)" }; }
  if (new Set(keys).size !== keys.length) return { error: "Foto duplikat" };
  if (keys.length) {
    const used = await db.select({ k: reportPhotos.storageKey }).from(reportPhotos).where(inArray(reportPhotos.storageKey, keys));
    if (used.length) return { error: "Foto sudah dipakai laporan lain" };
  }
  const [cat] = await db.select().from(reportCategories).where(eq(reportCategories.id, p.data.categoryId));
  if (!cat) return { error: "Kategori tidak valid" };
  if (cat.isOther && p.data.description.trim().length < 5) return { error: "Kategori Lainnya wajib diisi deskripsi" };

  const since = new Date(); since.setHours(0, 0, 0, 0);
  const [{ n }] = await db.select({ n: count() }).from(reports).where(and(eq(reports.reporterId, u.id), gte(reports.createdAt, since)));
  if (n >= DAILY_LIMIT) return { error: `Batas ${DAILY_LIMIT} laporan per hari tercapai` };

  const id = await db.transaction(async (tx) => {
    const [r] = await tx.insert(reports).values({ schoolId: u.schoolId, reporterId: u.id, locationId: p.data.locationId, categoryId: p.data.categoryId, description: p.data.description.trim() }).returning({ id: reports.id });
    await tx.insert(reportUpdates).values({ reportId: r.id, actorId: u.id, status: "dilaporkan", note: "Laporan dibuat" });
    if (keys.length) await tx.insert(reportPhotos).values(keys.map((storageKey) => ({ reportId: r.id, storageKey })));
    const staff = await staffWith(tx, "report.validate");
    await notify(tx, staff, { title: "Laporan baru", body: cat.name, href: "/sarpras" });
    return r.id;
  });
  redirect(`/laporan/${id}`);
}

async function staffWith(tx: Pick<typeof db, "select">, perm: string) {
  const { permissions, rolePermissions, userRoles } = await import("@/db/schema");
  const rows = await tx.select({ id: userRoles.userId }).from(userRoles)
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, userRoles.roleId))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId)).where(eq(permissions.slug, perm));
  return rows.map((r) => r.id);
}

export async function supportReportAction(reportId: string) {
  const u = await requirePermission("report.create");
  await db.insert(reportSupporters).values({ reportId, userId: u.id }).onConflictDoNothing();
  revalidatePath("/lokasi/[id]", "page");
  revalidatePath("/laporan");
}

const involved = async (tx: Pick<typeof db, "select">, reportId: string, schoolId: string) => {
  const [r] = await tx.select().from(reports).where(and(eq(reports.id, reportId), eq(reports.schoolId, schoolId)));
  if (!r) return { r: undefined, people: [] as string[] };
  const sup = await tx.select({ id: reportSupporters.userId }).from(reportSupporters).where(eq(reportSupporters.reportId, reportId));
  return { r, people: [r.reporterId, ...sup.map((s) => s.id)] };
};

export async function validateReportAction(reportId: string, fd: FormData): Promise<void> {
  const actor = await requirePermission("report.validate");
  const decision = String(fd.get("decision"));
  const note = String(fd.get("note") ?? "").trim();
  const parentId = String(fd.get("parentId") ?? "");
  await db.transaction(async (tx) => {
    const { r, people } = await involved(tx, reportId, actor.schoolId);
    if (!r || r.status !== "dilaporkan") return;
    if (decision === "valid") {
      const [open] = await tx.select({ n: count() }).from(reports).where(and(eq(reports.locationId, r.locationId), eq(reports.categoryId, r.categoryId), inArray(reports.status, ["diproses"]), ne(reports.id, r.id)));
      const first = open.n === 0;
      await tx.update(reports).set({ status: "diproses", isFirstReporter: first, updatedAt: new Date() }).where(eq(reports.id, r.id));
      await tx.insert(reportUpdates).values({ reportId, actorId: actor.id, status: "diproses", note: note || "Laporan divalidasi" });
      await award(tx, { userId: r.reporterId, schoolId: r.schoolId, ruleCode: first ? "report_first" : "report_valid", sourceType: "report", sourceId: r.id, actorId: actor.id, reason: first ? "Pelapor pertama" : "Laporan valid" });
      await notify(tx, people, { title: "Laporanmu diproses", body: note, href: `/laporan/${reportId}` });
    } else if (decision === "duplikat" && parentId && parentId !== reportId && (await tx.select({ id: reports.id }).from(reports).where(and(eq(reports.id, parentId), eq(reports.schoolId, actor.schoolId)))).length) {
      await tx.update(reports).set({ status: "digabung", duplicateOfId: parentId, updatedAt: new Date() }).where(eq(reports.id, r.id));
      await tx.insert(reportSupporters).values(people.map((userId) => ({ reportId: parentId, userId }))).onConflictDoNothing();
      await tx.insert(reportUpdates).values({ reportId, actorId: actor.id, status: "digabung", note: note || "Digabung ke laporan lain" });
      await notify(tx, people, { title: "Laporanmu digabung", body: "Masalah yang sama sudah dilaporkan.", href: `/laporan/${parentId}` });
    } else if (decision === "tidak_valid" && note) {
      await tx.update(reports).set({ status: "ditolak", updatedAt: new Date() }).where(eq(reports.id, r.id));
      await tx.update(users).set({ invalidReports: (await tx.select({ v: users.invalidReports }).from(users).where(eq(users.id, r.reporterId)))[0].v + 1 }).where(eq(users.id, r.reporterId));
      await tx.insert(reportUpdates).values({ reportId, actorId: actor.id, status: "ditolak", note });
      await notify(tx, [r.reporterId], { title: "Laporanmu tidak valid", body: note, href: `/laporan/${reportId}` });
    } else return;
    await audit(tx, { schoolId: actor.schoolId, actorId: actor.id, action: "report.validate", targetType: "report", targetId: reportId, meta: { decision } });
  });
  revalidatePath("/sarpras");
}

export async function updateReportStatusAction(reportId: string, fd: FormData): Promise<void> {
  const actor = await requirePermission("report.update_status");
  const status = String(fd.get("status")) as "diproses" | "selesai";
  const note = String(fd.get("note") ?? "").trim();
  if (!["diproses", "selesai"].includes(status) || !note) return;
  await db.transaction(async (tx) => {
    const { r, people } = await involved(tx, reportId, actor.schoolId);
    if (!r || !["diproses"].includes(r.status)) return;
    await tx.update(reports).set({ status, updatedAt: new Date() }).where(eq(reports.id, reportId));
    await tx.insert(reportUpdates).values({ reportId, actorId: actor.id, status, note });
    await notify(tx, people, { title: status === "selesai" ? "Laporan selesai" : "Laporan diperbarui", body: note, href: `/laporan/${reportId}` });
    await audit(tx, { schoolId: actor.schoolId, actorId: actor.id, action: "report.update_status", targetType: "report", targetId: reportId, meta: { status } });
  });
  revalidatePath("/sarpras");
}
