import { desc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { redemptions, storeItems } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { qrSvg, qrUrl } from "@/lib/qr";
import { cancelClaimAction } from "@/actions/points";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { RedeemButton } from "./redeem-button";

export const metadata = { title: "Tukar poin" };

export default async function Tukar() {
  const u = await requirePermission("store.redeem");
  const [items, mine, h] = await Promise.all([
    db.select().from(storeItems),
    db.select({ r: redemptions, name: storeItems.name }).from(redemptions).innerJoin(storeItems, eq(storeItems.id, redemptions.storeItemId)).where(eq(redemptions.userId, u.id)).orderBy(desc(redemptions.createdAt)).limit(10),
    headers(),
  ]);
  const host = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const active = mine.filter((m) => m.r.status === "aktif");
  const claimQr = await Promise.all(active.map(async (m) => ({ id: m.r.id, svg: await qrSvg(qrUrl(host, m.r.code)) })));
  return (
    <>
      <div className="flex items-end justify-between"><h1 className="font-display text-3xl font-extrabold">Tukar alat tulis</h1><span className="rounded-full bg-sun px-3 py-1 font-display font-extrabold">{u.balance} poin</span></div>
      {active.map(({ r, name }) => (
        <div key={r.id} className="flex gap-4 rounded-2xl border-2 border-dashed border-night bg-sun-l p-4">
          <div className="size-24 shrink-0 rounded-lg bg-white p-1" dangerouslySetInnerHTML={{ __html: claimQr.find((c) => c.id === r.id)!.svg }} />
          <div className="flex-1"><div className="font-display text-lg font-bold">{name}</div><div className="font-display text-3xl font-extrabold tracking-widest">{r.code}</div>
            <div className="text-xs text-muted-foreground">Tunjukkan ke Sarpras · berlaku s.d. {r.expiresAt.toLocaleDateString("id-ID", { dateStyle: "medium" })}</div>
            <form action={cancelClaimAction.bind(null, r.id)}><Button variant="link" size="xs" className="px-0">Batalkan & kembalikan poin</Button></form></div>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {items.map((i) => (
          <div key={i.id} className="flex flex-col gap-2 rounded-2xl border-2 border-night bg-card p-3 shadow-[3px_3px_0_var(--night)]">
            <div className="font-display text-lg font-bold">{i.name}</div>
            <div className="text-xs text-muted-foreground">Sisa {i.stock - i.reserved} · maks {i.weeklyLimit}×/minggu</div>
            <RedeemButton id={i.id} price={i.price} disabled={u.balance < i.price || i.stock - i.reserved <= 0} />
          </div>
        ))}
      </div>
      {mine.some((m) => m.r.status !== "aktif") && <section className="space-y-2"><h2 className="font-display text-lg font-bold">Riwayat</h2>{mine.filter((m) => m.r.status !== "aktif").map(({ r, name }) => <div key={r.id} className="flex justify-between rounded-xl bg-card p-3 ring-1 ring-border"><span>{name} · {r.code}</span><StatusPill status={r.status} /></div>)}</section>}
    </>
  );
}
