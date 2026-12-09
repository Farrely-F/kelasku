import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { locations, reportCategories, reportPhotos, reports, reportSupporters, reportUpdates, users } from "@/db/schema";
import { hasPerm, requireUser } from "@/lib/session";
import { StatusPill } from "@/components/status-pill";

export default async function ReportDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await requireUser();
  const [r] = await db.select({ r: reports, loc: locations.name, cat: reportCategories.name }).from(reports)
    .innerJoin(locations, eq(locations.id, reports.locationId)).innerJoin(reportCategories, eq(reportCategories.id, reports.categoryId)).where(eq(reports.id, id));
  if (!r) notFound();
  const sup = await db.select({ id: reportSupporters.userId }).from(reportSupporters).where(eq(reportSupporters.reportId, id));
  const allowed = r.r.reporterId === u.id || hasPerm(u, "report.view_all") || sup.some((s) => s.id === u.id);
  if (!allowed) notFound();
  const [photos, history] = await Promise.all([
    db.select().from(reportPhotos).where(eq(reportPhotos.reportId, id)),
    db.select({ status: reportUpdates.status, note: reportUpdates.note, at: reportUpdates.createdAt, who: users.name }).from(reportUpdates).leftJoin(users, eq(users.id, reportUpdates.actorId)).where(eq(reportUpdates.reportId, id)).orderBy(asc(reportUpdates.createdAt)),
  ]);
  return (
    <>
      <div className="flex items-start justify-between gap-3"><div><h1 className="font-display text-3xl font-extrabold">{r.cat}</h1><p className="text-muted-foreground">{r.loc} · +{sup.length} pendukung</p></div><StatusPill status={r.r.status} /></div>
      {r.r.description && <p className="rounded-xl bg-card p-3 ring-1 ring-border">{r.r.description}</p>}
      {photos.length > 0 && <div className="flex gap-2 overflow-x-auto">{photos.map((p) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={p.id} src={`/api/photo/${p.storageKey}`} alt="Foto laporan" className="size-28 rounded-lg border-2 border-night object-cover" />)}</div>}
      <section><h2 className="font-display mb-2 text-lg font-bold">Riwayat</h2>
        <ol className="space-y-3 border-l-2 border-night pl-4">
          {history.map((h, i) => <li key={i} className="relative"><span className="absolute -left-[22px] top-1.5 size-3 rounded-full border-2 border-night bg-sun" /><StatusPill status={h.status} /> <span className="text-xs text-muted-foreground">{h.at.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}{h.who ? ` · ${h.who}` : ""}</span>{h.note && <p className="text-sm">{h.note}</p>}</li>)}
        </ol></section>
    </>
  );
}
