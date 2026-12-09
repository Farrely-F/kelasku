import "server-only";
import { and, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { badges, loans, reports, userBadges, users } from "@/db/schema";
import { notify } from "@/lib/notify";

type Tx = Pick<typeof db, "select" | "insert">;

export async function metricsFor(tx: Tx, userId: string) {
  const [u] = await tx.select({ xp: users.xp, streak: users.streak }).from(users).where(eq(users.id, userId));
  const [v] = await tx.select({ n: count() }).from(reports).where(and(eq(reports.reporterId, userId), inArray(reports.status, ["diproses", "selesai"])));
  const [f] = await tx.select({ n: count() }).from(reports).where(and(eq(reports.reporterId, userId), eq(reports.isFirstReporter, true)));
  const [c] = await tx.select({ n: count() }).from(loans).where(and(eq(loans.userId, userId), eq(loans.status, "selesai"), eq(loans.condition, "baik"), sql`${loans.returnedAt} <= ${loans.dueAt}`));
  return { xp: u?.xp ?? 0, streak: u?.streak ?? 0, valid_reports: v.n, first_reports: f.n, clean_returns: c.n } as Record<string, number>;
}

/** Beri badge yang syaratnya terpenuhi (idempoten; badge yang didapat tetap dimiliki). */
export async function checkBadges(tx: Tx, userId: string) {
  const [all, have, m] = await Promise.all([
    tx.select().from(badges), tx.select({ id: userBadges.badgeId }).from(userBadges).where(eq(userBadges.userId, userId)), metricsFor(tx, userId),
  ]);
  const owned = new Set(have.map((h) => h.id));
  for (const b of all) {
    if (owned.has(b.id) || b.metric === "class_star" || (m[b.metric] ?? 0) < b.threshold) continue;
    await tx.insert(userBadges).values({ userId, badgeId: b.id }).onConflictDoNothing();
    await notify(tx, [userId], { title: `Badge baru: ${b.name}`, body: b.description, href: "/profil" });
  }
}

/** Job bulanan: XP bulan lalu tertinggi di tiap kelas → Bintang Kelas. */
export async function awardClassStars() {
  const [star] = await db.select().from(badges).where(eq(badges.metric, "class_star"));
  if (!star) return 0;
  const since = new Date(); since.setMonth(since.getMonth() - 1); since.setDate(1); since.setHours(0, 0, 0, 0);
  const { pointLedger } = await import("@/db/schema");
  const rows = await db.select({ userId: pointLedger.userId, cls: users.classroomId, xp: sql<number>`sum(${pointLedger.xpDelta})` }).from(pointLedger)
    .innerJoin(users, eq(users.id, pointLedger.userId)).where(gte(pointLedger.createdAt, since)).groupBy(pointLedger.userId).orderBy(desc(sql`sum(${pointLedger.xpDelta})`));
  const seen = new Set<string>(); let n = 0;
  for (const r of rows) {
    if (!r.cls || seen.has(r.cls) || r.xp <= 0) continue;
    seen.add(r.cls);
    await db.insert(userBadges).values({ userId: r.userId, badgeId: star.id }).onConflictDoNothing(); n++;
  }
  return n;
}
