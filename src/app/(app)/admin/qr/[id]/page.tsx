import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { itemTypes, itemUnits, locations, qrCodes } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { qrSvg, qrUrl } from "@/lib/qr";
import { PrintButton } from "@/components/print-button";

// Cetak satu QR (ukuran besar, siap tempel). `?auto=1` membuka dialog cetak otomatis.
export default async function SingleQr({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string }> }) {
  const u = await requirePermission("master.manage");
  const [{ id }, sp, h] = await Promise.all([params, searchParams, headers()]);
  const [q] = await db.select().from(qrCodes).where(and(eq(qrCodes.id, id), eq(qrCodes.schoolId, u.schoolId)));
  if (!q) notFound();
  const name = q.targetType === "location" ? (await db.select().from(locations).where(eq(locations.id, q.targetId)))[0]?.name
    : q.targetType === "item_type" ? (await db.select().from(itemTypes).where(eq(itemTypes.id, q.targetId)))[0]?.name
    : (await db.select().from(itemUnits).where(eq(itemUnits.id, q.targetId)))[0]?.label;
  const url = qrUrl(`${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`, q.code);
  const svg = await qrSvg(url);
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 text-center">
      <div className="flex gap-2 print:hidden"><Link href="/admin/qr" className="text-sm underline">← Semua QR</Link><PrintButton auto={sp.auto === "1"} /></div>
      <div className="w-full space-y-3 rounded-3xl border-4 border-night bg-white p-8">
        <p className="font-hand text-2xl">Pindai dengan kamera HP</p>
        <div className="mx-auto aspect-square w-full max-w-72" dangerouslySetInnerHTML={{ __html: svg }} />
        <h1 className="font-display text-3xl font-extrabold">{name}</h1>
        <p className="font-display text-4xl font-extrabold tracking-[0.3em]">{q.code}</p>
        <p className="text-xs text-muted-foreground">Atau ketik kode di menu Pindai QR · Kelasku</p>
      </div>
      {!q.active && <p className="rounded-xl bg-rose-l p-2 text-sm font-semibold text-rose-d print:hidden">QR ini nonaktif.</p>}
    </div>
  );
}
