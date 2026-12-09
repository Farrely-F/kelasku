import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { itemTypes, itemUnits } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { BorrowForm } from "./borrow-form";

export default async function BorrowPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ unit?: string }> }) {
  const u = await requirePermission("loan.borrow");
  const [{ id }, { unit }] = await Promise.all([params, searchParams]);
  const [t] = await db.select().from(itemTypes).where(and(eq(itemTypes.id, id), eq(itemTypes.schoolId, u.schoolId)));
  if (!t) notFound();
  const units = await db.select().from(itemUnits).where(eq(itemUnits.itemTypeId, id));
  const free = t.mode === "bulk" ? t.stock : units.filter((x) => x.status === "tersedia").length;
  return (
    <>
      <div><p className="font-hand text-2xl text-muted-foreground">Pinjam</p><h1 className="font-display text-3xl font-extrabold"><span className="rounded-md bg-sun px-1.5">{t.name}</span></h1></div>
      <p className="text-sm text-muted-foreground">{t.requiresApproval ? "Perlu persetujuan penanggung jawab." : "Langsung dipinjam setelah konfirmasi."} Tenggat: {t.loanDays ? `${t.loanDays} hari sekolah, jam 15.00` : "hari ini jam 15.00"}.</p>
      {free > 0 ? <BorrowForm itemTypeId={id} unitId={unit ?? null} bulk={t.mode === "bulk"} max={t.stock} approval={t.requiresApproval} /> : <p className="rounded-xl bg-rose-l p-4 font-semibold text-rose-d">Saat ini tidak tersedia.</p>}
    </>
  );
}
