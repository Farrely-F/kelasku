import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { pointLedger, pointRules, terms, users } from "@/db/schema";
import { notify } from "@/lib/notify";
import { checkBadges } from "@/lib/badges";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function currentTermId(schoolId: string, x: Pick<typeof db, "select"> = db) {
  const today = new Date().toISOString().slice(0, 10);
  const [t] = await x.select({ id: terms.id }).from(terms)
    .where(and(eq(terms.schoolId, schoolId), sql`${terms.startDate} <= ${today}`, sql`${terms.endDate} >= ${today}`)).limit(1);
  return t?.id ?? null;
}

export type AwardInput = {
  userId: string; schoolId: string; ruleCode?: string; balance?: number; xp?: number;
  sourceType: string; sourceId?: string; actorId?: string; reason?: string; reversesId?: string;
};

/** Mutasi poin = satu entri ledger append-only + cache saldo/XP. Saldo tak pernah < 0; XP tak pernah turun (kecuali pembalikan). */
export async function award(tx: Tx, i: AwardInput) {
  let bal = i.balance ?? 0, xp = i.xp ?? 0;
  if (i.ruleCode) {
    const [r] = await tx.select().from(pointRules).where(eq(pointRules.code, i.ruleCode));
    if (r) { bal = i.balance ?? r.balance; xp = i.xp ?? r.xp; }
  }
  const [u] = await tx.select({ balance: users.balance, xp: users.xp }).from(users).where(eq(users.id, i.userId));
  if (!u) return null;
  if (!i.reversesId) xp = Math.max(0, xp);
  bal = Math.max(bal, -u.balance);           // tidak boleh minus
  xp = Math.max(xp, -u.xp);
  if (bal === 0 && xp === 0) return null;
  const termId = await currentTermId(i.schoolId, tx);
  const [row] = await tx.insert(pointLedger).values({
    schoolId: i.schoolId, userId: i.userId, termId, ruleCode: i.ruleCode, balanceDelta: bal, xpDelta: xp,
    sourceType: i.sourceType, sourceId: i.sourceId, actorId: i.actorId, reason: i.reason ?? "", reversesId: i.reversesId,
  }).returning();
  await tx.update(users).set({ balance: sql`${users.balance} + ${bal}`, xp: sql`${users.xp} + ${xp}` }).where(eq(users.id, i.userId));
  await notify(tx, [i.userId], {
    title: bal >= 0 ? `+${bal} poin` : `${bal} poin`,
    body: i.reason || (i.ruleCode ?? ""), href: "/profil",
  });
  await checkBadges(tx, i.userId);
  return row;
}
