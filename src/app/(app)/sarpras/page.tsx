import Link from "next/link";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { locations, reportCategories, reports, users } from "@/db/schema";
import { hasPerm, requireUser } from "@/lib/session";
import { updateReportStatusAction, validateReportAction } from "@/actions/reports";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/form-fields";

export const metadata = { title: "Sarpras" };

export default async function Sarpras({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const u = await requireUser();
  if (!hasPerm(u, "report.view_all")) return <p>Tidak punya akses.</p>;
  const { s } = await searchParams;
  const status = (s === "diproses" ? "diproses" : "dilaporkan") as "dilaporkan" | "diproses";
  const rows = await db.select({ id: reports.id, status: reports.status, loc: locations.name, locId: reports.locationId, cat: reportCategories.name, catId: reports.categoryId, desc: reports.description, by: users.name, at: reports.createdAt })
    .from(reports).innerJoin(locations, eq(locations.id, reports.locationId)).innerJoin(reportCategories, eq(reportCategories.id, reports.categoryId)).innerJoin(users, eq(users.id, reports.reporterId))
    .where(and(eq(reports.schoolId, u.schoolId), inArray(reports.status, [status]))).orderBy(asc(reports.createdAt));
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Antrean Sarpras</h1>
      <div className="flex flex-wrap gap-2">
        {[["dilaporkan", "Perlu validasi"], ["diproses", "Sedang diproses"]].map(([v, l]) => <Button key={v} size="sm" variant={status === v ? "sun" : "outline"} nativeButton={false} render={<Link href={`/sarpras?s=${v}`} />}>{l}</Button>)}
        <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/sarpras/pinjam" />}>Peminjaman</Button>
        <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/sarpras/stok" />}>Stok</Button>
        <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/sarpras/klaim" />}>Klaim alat tulis</Button>
      </div>
      {rows.length === 0 && <p className="rounded-xl border-2 border-dashed p-4 text-sm text-muted-foreground">Antrean kosong.</p>}
      {rows.map((r) => {
        const parents = rows.filter((x) => x.id !== r.id && x.locId === r.locId);
        return (
          <article key={r.id} className="space-y-3 rounded-2xl border-2 border-night bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div><Link href={`/laporan/${r.id}`} className="font-display text-lg font-bold underline-offset-2 hover:underline">{r.cat} · {r.loc}</Link>
                <p className="text-sm text-muted-foreground">{r.by} · {r.at.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}</p>
                {r.desc && <p className="mt-1 text-sm">{r.desc}</p>}</div>
              <StatusPill status={r.status} />
            </div>
            {r.status === "dilaporkan" ? (
              <form action={validateReportAction.bind(null, r.id)} className="flex flex-wrap items-center gap-2">
                <Input name="note" placeholder="Catatan / alasan" className="min-w-40 flex-1" />
                {parents.length > 0 && <SelectField name="parentId" className="w-56" placeholder="Induk (untuk Duplikat)" options={parents.map((p) => ({ value: p.id, label: `${p.cat} · ${p.by}` }))} />}
                <Button name="decision" value="valid" variant="mint" size="sm">Valid</Button>
                <Button name="decision" value="duplikat" variant="sun" size="sm">Duplikat</Button>
                <Button name="decision" value="tidak_valid" variant="rose" size="sm">Tidak valid</Button>
              </form>
            ) : (
              <form action={updateReportStatusAction.bind(null, r.id)} className="flex flex-wrap gap-2">
                <Input name="note" required placeholder="Catatan tindak lanjut" className="min-w-40 flex-1" />
                <Button name="status" value="diproses" variant="outline" size="sm">Catat progres</Button>
                <Button name="status" value="selesai" variant="mint" size="sm">Selesai</Button>
              </form>
            )}
          </article>
        );
      })}
    </>
  );
}
