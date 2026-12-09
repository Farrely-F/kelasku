import Link from "next/link";
import { History } from "lucide-react";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { itemTypes, itemUnits, loans, users } from "@/db/schema";
import { can, requireUser } from "@/lib/session";
import { confirmReturnAction, decideLoanAction } from "@/actions/loans";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/form-fields";

export const metadata = { title: "Peminjaman" };

export default async function SarprasLoans({ searchParams }: { searchParams: Promise<{ cek?: string }> }) {
  const u = await requireUser();
  const { cek } = await searchParams;
  const rows = await db.select({ l: loans, name: itemTypes.name, loc: itemTypes.locationId, who: users.name, unit: itemUnits.label })
    .from(loans).innerJoin(itemTypes, eq(itemTypes.id, loans.itemTypeId)).innerJoin(users, eq(users.id, loans.userId)).leftJoin(itemUnits, eq(itemUnits.id, loans.unitId))
    .where(and(eq(loans.schoolId, u.schoolId), inArray(loans.status, ["diajukan", "dipinjam", "terlambat", "menunggu_cek"]))).orderBy(asc(loans.dueAt));
  const visible = [];
  for (const r of rows) {
    const scope = { locationId: r.loc ?? undefined };
    if ((await can(u, "loan.approve", scope)) || (await can(u, "loan.confirm_return", scope))) visible.push(r);
  }
  const order = ["diajukan", "menunggu_cek", "terlambat", "dipinjam"];
  visible.sort((a, b) => order.indexOf(a.l.status) - order.indexOf(b.l.status));
  return (
    <>
      <div className="flex items-center gap-3"><Link href="/sarpras" className="text-sm underline">← Sarpras</Link><h1 className="font-display text-3xl font-extrabold">Peminjaman</h1><Button variant="outline" size="sm" className="ml-auto" nativeButton={false} render={<Link href="/sarpras/pinjam/riwayat" />}><History />Riwayat</Button></div>
      {visible.length === 0 && <p className="rounded-xl border-2 border-dashed p-4 text-sm text-muted-foreground">Tidak ada peminjaman aktif.</p>}
      {visible.map(({ l, name, who, unit }) => (
        <article key={l.id} className={`space-y-3 rounded-2xl border-2 border-night bg-card p-4 ${cek === l.id ? "ring-4 ring-sun" : ""}`}>
          <div className="flex items-start justify-between gap-3">
            <div><div className="font-display text-lg font-bold">{name}{unit && ` · ${unit}`}{l.quantity > 1 && ` ×${l.quantity}`}</div>
              <div className="text-sm text-muted-foreground">{who}{l.dueAt && ` · tenggat ${l.dueAt.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}`}</div></div>
            <StatusPill status={l.status} />
          </div>
          {l.status === "diajukan" ? (
            <form action={decideLoanAction.bind(null, l.id)} className="flex flex-wrap gap-2">
              <Input name="note" placeholder="Alasan (jika ditolak)" className="min-w-40 flex-1" />
              <Button name="decision" value="setuju" variant="mint" size="sm">Setujui</Button>
              <Button name="decision" value="tolak" variant="rose" size="sm">Tolak</Button>
            </form>
          ) : (
            <form action={confirmReturnAction.bind(null, l.id)} className="flex flex-wrap gap-2">
              <SelectField name="condition" defaultValue="baik" className="w-40" options={[{ value: "baik", label: "Baik" }, { value: "rusak_ringan", label: "Rusak ringan" }, { value: "rusak_berat", label: "Rusak berat" }, { value: "hilang", label: "Hilang" }]} />
              <Input name="note" placeholder="Catatan (opsional)" className="min-w-40 flex-1" />
              <Button variant="sun" size="sm">Konfirmasi kembali</Button>
            </form>
          )}
        </article>
      ))}
    </>
  );
}
