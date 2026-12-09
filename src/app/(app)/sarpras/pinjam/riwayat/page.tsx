import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { itemTypes, itemUnits, loans, users } from "@/db/schema";
import { can, requireUser } from "@/lib/session";
import { DataTable } from "@/components/data-table";
import { historyColumns, historyFilters, historyRow } from "@/lib/loan-history";

export const metadata = { title: "Riwayat peminjaman" };

export default async function RiwayatSarpras() {
  const u = await requireUser();
  const rows = await db.select({ l: loans, name: itemTypes.name, loc: itemTypes.locationId, who: users.name, unit: itemUnits.label }).from(loans)
    .innerJoin(itemTypes, eq(itemTypes.id, loans.itemTypeId)).innerJoin(users, eq(users.id, loans.userId)).leftJoin(itemUnits, eq(itemUnits.id, loans.unitId))
    .where(eq(loans.schoolId, u.schoolId)).orderBy(desc(loans.createdAt)).limit(2000);
  const visible = [];
  for (const r of rows) {
    const scope = { locationId: r.loc ?? undefined };
    if ((await can(u, "loan.approve", scope)) || (await can(u, "loan.confirm_return", scope))) visible.push(r);
  }
  return (
    <>
      <div className="flex items-center gap-3"><Link href="/sarpras/pinjam" className="text-sm underline">← Peminjaman</Link><h1 className="font-display text-3xl font-extrabold">Riwayat peminjaman</h1></div>
      <DataTable searchKeys={["who", "item", "note"]} searchPlaceholder="Cari peminjam atau barang…" defaultSort={{ key: "borrowedAt", dir: "desc" }} empty="Belum ada riwayat."
        columns={historyColumns(true)} filters={historyFilters} rows={visible.map((r) => historyRow(r.l, r.name, r.who, r.unit))} />
    </>
  );
}
