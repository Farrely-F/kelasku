import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { itemTypes, locations, reportCategories, reports, reportSupporters } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { supportReportAction } from "@/actions/reports";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";

export default async function LocationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await requireUser();
  const [loc] = await db.select().from(locations).where(eq(locations.id, id));
  if (!loc) notFound();
  const open = await db.select({ id: reports.id, status: reports.status, cat: reportCategories.name, reporterId: reports.reporterId, desc: reports.description })
    .from(reports).innerJoin(reportCategories, eq(reportCategories.id, reports.categoryId))
    .where(and(eq(reports.locationId, id), inArray(reports.status, ["dilaporkan", "diproses"])));
  const mine = new Set((await db.select({ r: reportSupporters.reportId }).from(reportSupporters).where(eq(reportSupporters.userId, u.id))).map((s) => s.r));
  const items = await db.select().from(itemTypes).where(eq(itemTypes.locationId, id));

  return (
    <>
      <div>
        <p className="font-hand text-2xl text-muted-foreground">Kamu ada di</p>
        <h1 className="font-display text-3xl font-extrabold"><span className="rounded-md bg-sun px-1.5">{loc.name}</span></h1>
      </div>
      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold">Laporan terbuka di ruang ini</h2>
        {open.length === 0 && <p className="rounded-xl border-2 border-dashed p-4 text-sm text-muted-foreground">Belum ada laporan. Semua aman!</p>}
        {open.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl bg-card p-3 ring-1 ring-border">
            <div><div className="font-semibold">{r.cat}</div><div className="line-clamp-1 text-sm text-muted-foreground">{r.desc || "—"}</div></div>
            <div className="flex shrink-0 items-center gap-2">
              <StatusPill status={r.status} />
              {r.reporterId !== u.id && !mine.has(r.id) && (
                <form action={supportReportAction.bind(null, r.id)}><Button variant="sun" size="xs">Saya juga</Button></form>
              )}
              {mine.has(r.id) && <span className="text-xs font-bold text-mint-d">Tercatat ✓</span>}
            </div>
          </div>
        ))}
        <Button size="lg" className="w-full" nativeButton={false} render={<Link href={`/laporan/baru?lokasi=${id}`} />}>Buat laporan baru</Button>
      </section>
      {items.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold">Bisa dipinjam di sini</h2>
          {items.map((i) => <Link key={i.id} href={`/pinjam/${i.id}`} className="flex justify-between rounded-xl bg-card p-3 ring-1 ring-border"><span className="font-semibold">{i.name}</span><span className="text-sm text-muted-foreground">{i.mode === "bulk" ? `${i.stock} tersedia` : "per unit"}</span></Link>)}
        </section>
      )}
    </>
  );
}
