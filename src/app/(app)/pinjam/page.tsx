import Link from "next/link";
import { History } from "lucide-react";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { itemTypes, itemUnits, loans, locations } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { requestReturnAction } from "@/actions/loans";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Pinjam barang" };

export default async function Pinjam() {
  const u = await requirePermission("loan.borrow");
  const types = await db.select({ t: itemTypes, loc: locations.name, free: sql<number>`(select count(*) from ${itemUnits} where ${itemUnits.itemTypeId} = ${itemTypes.id} and ${itemUnits.status} = 'tersedia')` })
    .from(itemTypes).leftJoin(locations, eq(locations.id, itemTypes.locationId)).where(eq(itemTypes.schoolId, u.schoolId));
  const mine = await db.select({ l: loans, name: itemTypes.name }).from(loans).innerJoin(itemTypes, eq(itemTypes.id, loans.itemTypeId))
    .where(and(eq(loans.userId, u.id), inArray(loans.status, ["diajukan", "dipinjam", "terlambat", "menunggu_cek"]))).orderBy(desc(loans.createdAt));
  const past = await db.select({ l: loans, name: itemTypes.name }).from(loans).innerJoin(itemTypes, eq(itemTypes.id, loans.itemTypeId))
    .where(and(eq(loans.userId, u.id), inArray(loans.status, ["selesai", "ditolak"]))).orderBy(desc(loans.createdAt)).limit(3);
  return (
    <>
      <div className="flex items-center justify-between gap-3"><h1 className="font-display text-3xl font-extrabold">Pinjam barang</h1><Button variant="outline" size="sm" nativeButton={false} render={<Link href="/pinjam/riwayat" />}><History />Riwayat pinjam</Button></div>
      {mine.length > 0 && (
        <section className="space-y-2"><h2 className="font-display text-lg font-bold">Pinjamanku</h2>
          {mine.map(({ l, name }) => (
            <div key={l.id} className="flex items-center justify-between gap-3 rounded-xl border-2 border-night bg-card p-3">
              <div><div className="font-semibold">{name}{l.quantity > 1 && ` ×${l.quantity}`}</div>
                <div className={l.status === "terlambat" ? "text-sm font-bold text-rose-d" : "text-sm text-muted-foreground"}>{l.dueAt ? `Tenggat ${l.dueAt.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}` : "Menunggu persetujuan"}</div></div>
              <div className="flex items-center gap-2"><StatusPill status={l.status} />
                {(l.status === "dipinjam" || l.status === "terlambat") && <form action={requestReturnAction.bind(null, l.id)}><Button variant="sun" size="sm">Kembalikan</Button></form>}</div>
            </div>
          ))}</section>
      )}
      {past.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between"><h2 className="font-display text-lg font-bold">Riwayat terakhir</h2><Link href="/pinjam/riwayat" className="text-sm font-semibold underline">Lihat semua →</Link></div>
          {past.map(({ l, name }) => (
            <div key={l.id} className="flex items-center justify-between gap-3 rounded-xl bg-card p-3 ring-1 ring-border">
              <div><div className="font-semibold">{name}{l.quantity > 1 && ` ×${l.quantity}`}</div>
                <div className="text-sm text-muted-foreground">{(l.returnedAt ?? l.borrowedAt ?? l.createdAt).toLocaleDateString("id-ID", { dateStyle: "medium" })}{l.condition && l.condition !== "baik" ? ` · ${l.condition.replace("_", " ")}` : ""}</div></div>
              <StatusPill status={l.status} />
            </div>
          ))}
        </section>
      )}
      <section className="space-y-2"><h2 className="font-display text-lg font-bold">Katalog</h2>
        {types.map(({ t, loc, free }) => (
          <Link key={t.id} href={`/pinjam/${t.id}`} className="flex items-center justify-between rounded-xl bg-card p-3 ring-1 ring-border">
            <div><div className="font-semibold">{t.name}</div><div className="text-sm text-muted-foreground">{loc ?? "—"}{t.requiresApproval ? " · perlu persetujuan" : ""}</div></div>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${(t.mode === "bulk" ? t.stock : free) > 0 ? "bg-mint-l text-mint-d" : "bg-rose-l text-rose-d"}`}>{t.mode === "bulk" ? `${t.stock} tersedia` : free > 0 ? "Tersedia" : "Dipinjam"}</span>
          </Link>
        ))}</section>
    </>
  );
}
