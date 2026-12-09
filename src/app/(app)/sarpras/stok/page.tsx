import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { itemTypes, itemUnits, storeItems } from "@/db/schema";
import { DataTable } from "@/components/data-table";
import { hasPerm, requireUser } from "@/lib/session";

export const metadata = { title: "Stok" };

export default async function Stok() {
  const u = await requireUser();
  if (!hasPerm(u, "inventory.manage") && !hasPerm(u, "store.manage")) return <p>Tidak punya akses.</p>;
  const [types, store] = await Promise.all([
    db.select({ t: itemTypes, free: sql<number>`(select count(*) from ${itemUnits} where ${itemUnits.itemTypeId} = ${itemTypes.id} and ${itemUnits.status} = 'tersedia')`, total: sql<number>`(select count(*) from ${itemUnits} where ${itemUnits.itemTypeId} = ${itemTypes.id})` }).from(itemTypes).where(eq(itemTypes.schoolId, u.schoolId)),
    db.select().from(storeItems).where(eq(storeItems.schoolId, u.schoolId)),
  ]);
  const rows = [
    ...types.map(({ t, free, total }) => ({ id: t.id, name: t.name, group: "Inventaris", left: t.mode === "bulk" ? t.stock : free, note: t.mode === "unit" ? `dari ${total} unit` : "stok", low: t.lowStockAt })),
    ...store.map((s) => ({ id: s.id, name: s.name, group: "Alat tulis", left: s.stock - s.reserved, note: `dari ${s.stock} (reservasi ${s.reserved})`, low: s.lowStockAt })),
  ].sort((a, b) => Number(b.left <= b.low) - Number(a.left <= a.low) || a.left - b.left);
  return (
    <>
      <div className="flex items-center gap-3"><Link href="/sarpras" className="text-sm underline">← Sarpras</Link><h1 className="font-display text-3xl font-extrabold">Stok</h1></div>
      <DataTable searchKeys={["name"]} defaultSort={{ key: "status", dir: "asc" }} searchPlaceholder="Cari barang…"
        filters={[{ key: "group", label: "kelompok", options: [{ value: "Inventaris", label: "Inventaris" }, { value: "Alat tulis", label: "Alat tulis" }] }, { key: "status", label: "status", options: [{ value: "0-menipis", label: "Menipis" }, { value: "1-aman", label: "Aman" }] }]}
        columns={[{ key: "name", header: "Nama", sortable: true }, { key: "group", header: "Kelompok", sortable: true }, { key: "left", header: "Tersisa", sortable: true }, { key: "note", header: "Keterangan" }]}
        rows={rows.map((r) => ({ ...r, status: r.left <= r.low ? "0-menipis" : "1-aman", ui: { left: <span className={r.left <= r.low ? "font-extrabold text-rose-d" : "font-bold"}>{r.left}{r.left <= r.low && " ⚠"}</span> } }))} />
      {hasPerm(u, "master.manage") && <Link href="/admin/master" className="text-center text-sm underline">Tambah stok di Master data →</Link>}
    </>
  );
}
