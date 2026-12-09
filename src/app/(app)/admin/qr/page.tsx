import { eq } from "drizzle-orm";
import Link from "next/link";
import { headers } from "next/headers";
import { db } from "@/db";
import { itemTypes, itemUnits, locations, qrCodes } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { qrSvg, qrUrl } from "@/lib/qr";
import { createQrAction, rotateAllQrAction, rotateQrAction, toggleQrAction } from "@/actions/admin";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/form-fields";

export const metadata = { title: "QR & cetak" };

export default async function QrAdmin() {
  const u = await requirePermission("master.manage");
  const [codes, locs, types, units, h] = await Promise.all([db.select().from(qrCodes).where(eq(qrCodes.schoolId, u.schoolId)), db.select().from(locations).where(eq(locations.schoolId, u.schoolId)), db.select().from(itemTypes).where(eq(itemTypes.schoolId, u.schoolId)), db.select({ u: itemUnits }).from(itemUnits).innerJoin(itemTypes, eq(itemTypes.id, itemUnits.itemTypeId)).where(eq(itemTypes.schoolId, u.schoolId)).then((r) => r.map((x) => x.u)), headers()]);
  const host = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const name = (c: typeof codes[number]) => c.targetType === "location" ? `Ruang: ${locs.find((l) => l.id === c.targetId)?.name}` : c.targetType === "item_type" ? `Barang: ${types.find((t) => t.id === c.targetId)?.name}` : `Unit: ${units.find((u) => u.id === c.targetId)?.label}`;
  const svgs = await Promise.all(codes.map((c) => qrSvg(qrUrl(host, c.code))));
  const targets = [...locs.map((l) => [`location:${l.id}`, `Ruang · ${l.name}`]), ...types.filter((t) => t.mode === "bulk").map((t) => [`item_type:${t.id}`, `Barang massal · ${t.name}`]), ...units.map((u) => [`item_unit:${u.id}`, `Unit · ${u.label}`])];
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold print:hidden">QR & cetak</h1>
      <form action={createQrAction} className="flex gap-2 print:hidden"><SelectField name="target" required placeholder="Pilih target QR" className="flex-1" options={targets.map(([value, label]) => ({ value, label }))} /><Button variant="sun">Buat QR</Button></form>
      <div className="print:hidden"><ConfirmAction label="Rotasi semua kode" title="Rotasi semua QR aktif?" description="Semua kode diganti baru. Stiker QR yang sudah ditempel berhenti berfungsi sampai dicetak ulang." action={rotateAllQrAction} confirmLabel="Rotasi semua" /></div>
      <p className="text-xs text-muted-foreground print:hidden">Gunakan Ctrl/Cmd+P untuk mencetak lembar ini. QR nonaktif tidak dicetak.</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 print:grid-cols-3">
        {codes.map((c, i) => (
          <div key={c.id} className={`break-inside-avoid space-y-1 rounded-xl border-2 border-night bg-card p-3 text-center ${c.active ? "" : "opacity-40 print:hidden"}`}>
            <div className="mx-auto size-32 bg-white" dangerouslySetInnerHTML={{ __html: svgs[i] }} />
            <div className="text-sm font-bold">{name(c)}</div><div className="font-display text-xl font-extrabold tracking-widest">{c.code}</div>
            {c.rotatedAt && <div className="text-[10px] text-muted-foreground print:hidden">dirotasi {c.rotatedAt.toLocaleDateString("id-ID")}</div>}
            <div className="flex flex-wrap justify-center gap-1 print:hidden">
              <Button size="xs" variant="sun" nativeButton={false} render={<Link href={`/admin/qr/${c.id}?auto=1`} target="_blank" />}>Cetak</Button>
              <ConfirmAction size="xs" label="Rotasi" title={`Rotasi kode ${c.code}?`} description="Kode baru dibuat untuk target yang sama. Stiker lama berhenti berfungsi." action={rotateQrAction.bind(null, c.id)} confirmLabel="Rotasi" />
              <form action={toggleQrAction.bind(null, c.id, !c.active)}><Button variant="ghost" size="xs">{c.active ? "Nonaktifkan" : "Aktifkan"}</Button></form>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
