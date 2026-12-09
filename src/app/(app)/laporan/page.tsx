import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { locations, reportCategories, reports } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Laporan" };

export default async function MyReports({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const u = await requireUser();
  const { s } = await searchParams;
  const rows = (await db.select({ id: reports.id, status: reports.status, loc: locations.name, cat: reportCategories.name, at: reports.createdAt })
    .from(reports).innerJoin(locations, eq(locations.id, reports.locationId)).innerJoin(reportCategories, eq(reportCategories.id, reports.categoryId))
    .where(eq(reports.reporterId, u.id)).orderBy(desc(reports.createdAt))).filter((r) => !s || r.status === s);
  const tabs = [["", "Semua"], ["dilaporkan", "Dilaporkan"], ["diproses", "Diproses"], ["selesai", "Selesai"]];
  return (
    <>
      <div className="flex items-center justify-between"><h1 className="font-display text-3xl font-extrabold">Laporanku</h1>
        <Button nativeButton={false} render={<Link href="/laporan/baru" />}>+ Baru</Button></div>
      <div className="flex gap-2 overflow-x-auto">{tabs.map(([v, l]) => <Button key={v} size="sm" variant={(s ?? "") === v ? "sun" : "outline"} nativeButton={false} render={<Link href={v ? `/laporan?s=${v}` : "/laporan"} />}>{l}</Button>)}</div>
      {rows.length === 0 && <p className="rounded-xl border-2 border-dashed p-4 text-sm text-muted-foreground">Belum ada laporan.</p>}
      {rows.map((r) => <Link key={r.id} href={`/laporan/${r.id}`} className="flex items-center justify-between rounded-xl bg-card p-3 ring-1 ring-border"><div><div className="font-semibold">{r.cat}</div><div className="text-sm text-muted-foreground">{r.loc} · {r.at.toLocaleDateString("id-ID")}</div></div><StatusPill status={r.status} /></Link>)}
    </>
  );
}
