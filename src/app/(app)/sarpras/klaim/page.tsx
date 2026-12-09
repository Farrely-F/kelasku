import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { redemptions, storeItems, users } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { fulfillClaimAction } from "@/actions/points";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata = { title: "Klaim alat tulis" };

export default async function Klaim({ searchParams }: { searchParams: Promise<{ kode?: string }> }) {
  const u = await requirePermission("store.fulfill_claim");
  const { kode } = await searchParams;
  const rows = await db.select({ r: redemptions, name: storeItems.name, who: users.name }).from(redemptions)
    .innerJoin(storeItems, eq(storeItems.id, redemptions.storeItemId)).innerJoin(users, eq(users.id, redemptions.userId)).where(and(eq(redemptions.status, "aktif"), eq(redemptions.schoolId, u.schoolId)));
  const hit = kode ? rows.find((r) => r.r.code === kode.toUpperCase()) : undefined;
  return (
    <>
      <div className="flex items-center gap-3"><Link href="/sarpras" className="text-sm underline">← Sarpras</Link><h1 className="font-display text-3xl font-extrabold">Klaim alat tulis</h1></div>
      <form action={fulfillClaimAction} className="flex gap-2">
        <Input name="code" defaultValue={kode} placeholder="Kode 6 karakter" className="h-10 flex-1 uppercase tracking-widest" />
        <Button variant="mint" size="lg">Tandai diambil</Button>
      </form>
      {kode && !hit && <p className="rounded-xl bg-rose-l p-3 font-semibold text-rose-d">Kode {kode} tidak aktif.</p>}
      {rows.map(({ r, name, who }) => <div key={r.id} className={`flex items-center justify-between rounded-xl bg-card p-3 ring-1 ${hit?.r.id === r.id ? "ring-4 ring-sun" : "ring-border"}`}><div><div className="font-semibold">{name} · {who}</div><div className="font-display font-extrabold tracking-widest">{r.code}</div></div><StatusPill status={r.status} /></div>)}
      {rows.length === 0 && <p className="rounded-xl border-2 border-dashed p-4 text-sm text-muted-foreground">Tidak ada klaim aktif.</p>}
    </>
  );
}
