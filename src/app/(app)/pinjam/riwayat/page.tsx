import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { itemTypes, itemUnits, loans } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { DataTable } from "@/components/data-table";
import { historyColumns, historyFilters, historyRow } from "@/lib/loan-history";

export const metadata = { title: "Riwayat pinjam" };

export default async function RiwayatPinjam() {
  const u = await requirePermission("loan.borrow");
  const rows = await db.select({ l: loans, name: itemTypes.name, unit: itemUnits.label }).from(loans)
    .innerJoin(itemTypes, eq(itemTypes.id, loans.itemTypeId)).leftJoin(itemUnits, eq(itemUnits.id, loans.unitId))
    .where(eq(loans.userId, u.id)).orderBy(desc(loans.createdAt));
  return (
    <>
      <div className="flex items-center gap-3"><Link href="/pinjam" className="text-sm underline">← Pinjam</Link><h1 className="font-display text-3xl font-extrabold">Riwayat pinjam</h1></div>
      <DataTable searchKeys={["item", "note"]} searchPlaceholder="Cari barang…" defaultSort={{ key: "borrowedAt", dir: "desc" }} empty="Belum ada riwayat peminjaman."
        columns={historyColumns(false)} filters={historyFilters} rows={rows.map((r) => historyRow(r.l, r.name, undefined, r.unit))} />
    </>
  );
}
