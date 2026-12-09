import { NextResponse } from "next/server";
import { and, eq, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { loans, itemTypes } from "@/db/schema";
import { award } from "@/lib/points";
import { notify } from "@/lib/notify";
import { expireClaims } from "@/lib/claims";
import { awardClassStars } from "@/lib/badges";
import { log } from "@/lib/logger";

const l = log("cron");

// Dipanggil scheduler tiap 15 menit dengan header `x-cron-secret`. Semua langkah idempoten.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET || "dev-cron-secret";
  if (req.headers.get("x-cron-secret") !== secret) { l.warn("cron ditolak: secret salah"); return new NextResponse(null, { status: 401 }); }
  const t0 = Date.now();
  const now = new Date();
  const startOfDay = new Date(now); startOfDay.setHours(0, 0, 0, 0);
  const out = { reminded: 0, late: 0, expired: 0 };

  // 1) pengingat 1 jam sebelum tenggat
  const soon = await db.select({ l: loans, name: itemTypes.name }).from(loans).innerJoin(itemTypes, eq(itemTypes.id, loans.itemTypeId))
    .where(and(eq(loans.status, "dipinjam"), isNotNull(loans.dueAt), lt(loans.dueAt, new Date(now.getTime() + 3600_000)), sql`${loans.dueAt} > ${Math.floor(now.getTime() / 1000)}`, sql`${loans.remindedAt} is null`));
  for (const { l, name } of soon) {
    await db.transaction(async (tx) => {
      const done = await tx.update(loans).set({ remindedAt: now }).where(and(eq(loans.id, l.id), eq(loans.status, "dipinjam"), isNull(loans.remindedAt))).returning({ id: loans.id });
      if (done.length) await notify(tx, [l.userId], { title: "Segera kembalikan", body: `${name} jatuh tempo < 1 jam`, href: "/pinjam" });
    });
    out.reminded++;
  }

  // 2) terlambat: tandai, penalti harian (maks −10 = 5 hari × −2), pengingat 1×/hari.
  //    Setiap update memakai pengaman status + compare-and-swap, jadi cron yang tumpang tindih / pengembalian
  //    di sela-sela tidak bisa menimpa status atau menagih penalti dua kali.
  const overdue = await db.select({ l: loans, name: itemTypes.name }).from(loans).innerJoin(itemTypes, eq(itemTypes.id, loans.itemTypeId))
    .where(and(inArray(loans.status, ["dipinjam", "terlambat"]), lt(loans.dueAt, now)));
  for (const { l, name } of overdue) {
    // penalti ke-n jatuh pukul 15:00 pada hari ke-n sejak hari jatuh tempo (hari jatuh tempo = ke-1 bila lewat 15:00)
    const dueDay = new Date(l.dueAt!); dueDay.setHours(0, 0, 0, 0);
    const daysPast = Math.round((startOfDay.getTime() - dueDay.getTime()) / 86400_000);
    const target = Math.min(5, daysPast + (now.getHours() >= 15 ? 1 : 0));
    const charge = l.lateDaysCharged < target;
    const remind = !(l.status === "terlambat" && l.remindedAt && l.remindedAt >= startOfDay);
    if (!charge && !remind && l.status === "terlambat") continue;
    const applied = await db.transaction(async (tx) => {
      const cas = and(eq(loans.id, l.id), inArray(loans.status, ["dipinjam", "terlambat"]), eq(loans.lateDaysCharged, l.lateDaysCharged),
        l.remindedAt ? eq(loans.remindedAt, l.remindedAt) : isNull(loans.remindedAt));
      const done = await tx.update(loans).set({ status: "terlambat", remindedAt: remind ? now : l.remindedAt, lateDaysCharged: charge ? l.lateDaysCharged + 1 : l.lateDaysCharged }).where(cas).returning({ id: loans.id });
      if (!done.length) return false;
      if (charge) await award(tx, { userId: l.userId, schoolId: l.schoolId, ruleCode: "loan_late", sourceType: "loan", sourceId: l.id, reason: `Terlambat: ${name}` });
      if (remind) await notify(tx, [l.userId], { title: "Barang terlambat dikembalikan", body: name, href: "/pinjam" });
      return true;
    });
    if (applied) out.late++;
  }

  out.expired = await expireClaims();
  if (now.getDate() === 1 && now.getHours() < 1) await awardClassStars();
  l.info({ ...out, ms: Date.now() - t0 }, "cron selesai");
  return NextResponse.json(out);
}
