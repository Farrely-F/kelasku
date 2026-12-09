import "server-only";
import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { redemptions, storeItems } from "@/db/schema";
import { award } from "@/lib/points";
import { notify } from "@/lib/notify";

/** Kembalikan saldo + stok untuk satu klaim aktif (dibatalkan / kedaluwarsa). Idempoten via guard status. */
export async function refundClaim(redemptionId: string, to: "dibatalkan" | "kedaluwarsa") {
  return db.transaction(async (tx) => {
    const r = await tx.update(redemptions).set({ status: to }).where(and(eq(redemptions.id, redemptionId), eq(redemptions.status, "aktif"))).returning();
    if (!r.length) return false;
    const c = r[0];
    await tx.update(storeItems).set({ reserved: sql`${storeItems.reserved} - 1` }).where(eq(storeItems.id, c.storeItemId));
    await award(tx, { userId: c.userId, schoolId: c.schoolId, balance: c.price, xp: 0, sourceType: "redeem", sourceId: c.id, reason: `Refund klaim ${c.code} (${to})` });
    await notify(tx, [c.userId], { title: to === "kedaluwarsa" ? "Kode klaim kedaluwarsa" : "Klaim dibatalkan", body: "Poinmu dikembalikan.", href: "/tukar" });
    return true;
  });
}

export async function expireClaims() {
  const due = await db.select({ id: redemptions.id }).from(redemptions).where(and(eq(redemptions.status, "aktif"), lt(redemptions.expiresAt, new Date())));
  let n = 0;
  for (const d of due) if (await refundClaim(d.id, "kedaluwarsa")) n++;
  return n;
}
