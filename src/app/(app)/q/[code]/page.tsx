import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { itemTypes, itemUnits, loans, qrCodes, redemptions, users } from "@/db/schema";
import { hasPerm, requireUser } from "@/lib/session";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";

export default async function QrRouter({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = raw.toUpperCase();
  const u = await requireUser();

  const [qr] = await db.select().from(qrCodes).where(and(eq(qrCodes.code, code), eq(qrCodes.active, true)));
  if (qr?.targetType === "location") redirect(`/lokasi/${qr.targetId}`);
  if (qr?.targetType === "item_type") redirect(`/pinjam/${qr.targetId}`);

  if (qr?.targetType === "item_unit") {
    const [unit] = await db.select().from(itemUnits).where(eq(itemUnits.id, qr.targetId));
    if (!unit) return <NotFound code={code} />;
    const [active] = await db.select({ id: loans.id, userId: loans.userId, status: loans.status, borrower: users.name })
      .from(loans).innerJoin(users, eq(users.id, loans.userId))
      .where(and(eq(loans.unitId, unit.id), eq(loans.status, "dipinjam")));
    if (unit.status === "tersedia") redirect(`/pinjam/${unit.itemTypeId}?unit=${unit.id}`);
    if (active?.userId === u.id) redirect(`/pinjam?kembali=${active.id}`);
    const [type] = await db.select().from(itemTypes).where(eq(itemTypes.id, unit.itemTypeId));
    return (
      <div className="space-y-3 rounded-2xl border-2 border-night bg-card p-5">
        <h1 className="font-display text-2xl font-extrabold">{type?.name} · {unit.label}</h1>
        <StatusPill status={unit.status} />
        {hasPerm(u, "loan.confirm_return") && active && <p className="text-sm">Dipinjam oleh <b>{active.borrower}</b>. <Link className="underline" href={`/sarpras/pinjam?cek=${active.id}`}>Cek pengembalian</Link></p>}
      </div>
    );
  }

  // Kode klaim alat tulis (6 karakter) — hanya petugas
  const [claim] = await db.select({ id: redemptions.id }).from(redemptions).where(eq(redemptions.code, code));
  if (claim && hasPerm(u, "store.fulfill_claim")) redirect(`/sarpras/klaim?kode=${code}`);
  return <NotFound code={code} />;
}

function NotFound({ code }: { code: string }) {
  return (
    <div className="space-y-3 rounded-2xl border-2 border-dashed border-night p-6 text-center">
      <h1 className="font-display text-2xl font-extrabold">QR tidak dikenal</h1>
      <p className="text-muted-foreground">Kode <b>{code}</b> tidak ada atau sudah dinonaktifkan. Coba pindai ulang atau ketik kode lain.</p>
      <Button variant="sun" nativeButton={false} render={<Link href="/scan" />}>Kembali ke scan</Button>
    </div>
  );
}
