import { db } from "@/db";
import { locations, reportCategories } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { ReportForm } from "./report-form";

export const metadata = { title: "Laporan baru" };

export default async function NewReport({ searchParams }: { searchParams: Promise<{ lokasi?: string }> }) {
  await requirePermission("report.create");
  const [locs, cats, sp] = await Promise.all([db.select().from(locations), db.select().from(reportCategories), searchParams]);
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Lapor fasilitas</h1>
      <ReportForm locations={locs.map((l) => ({ id: l.id, name: l.name }))} categories={cats.map((c) => ({ id: c.id, name: c.name, other: c.isOther }))} defaultLocation={sp.lokasi} />
    </>
  );
}
