import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { classrooms, pointLedger, userBadges } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { metricsFor } from "@/lib/badges";
import { Button } from "@/components/ui/button";
import { PushToggle } from "@/components/push-toggle";
import { BadgeGrid } from "@/components/badge-grid";
import { getBadges } from "@/lib/ref-data";

export const metadata = { title: "Profil" };

export default async function Profil() {
  const u = await requireUser();
  const [ledger, all, have, m, cls] = await Promise.all([
    db.select().from(pointLedger).where(eq(pointLedger.userId, u.id)).orderBy(desc(pointLedger.createdAt)).limit(15),
    getBadges(), db.select({ id: userBadges.badgeId }).from(userBadges).where(eq(userBadges.userId, u.id)),
    metricsFor(db, u.id), u.classroomId ? db.select().from(classrooms).where(eq(classrooms.id, u.classroomId)) : Promise.resolve([]),
  ]);
  const owned = new Set(have.map((h) => h.id));
  return (
    <>
      <div className="flex items-center gap-4">
        <div className="grid size-16 place-items-center rounded-full border-2 border-night bg-sun font-display text-2xl font-extrabold">{u.name[0]}</div>
        <div><h1 className="font-display text-2xl font-extrabold">{u.name}</h1><p className="text-sm text-muted-foreground">@{u.username}{cls[0] && ` · ${cls[0].name}`}</p></div>
      </div>
      <div className="grid grid-cols-3 gap-3 text-center">
        {[["Saldo", u.balance, "bg-sun"], ["XP", u.xp, "bg-mint-l"], ["Streak", u.streak, "bg-rose-l"]].map(([l, v, c]) => <div key={String(l)} className={`${c} rounded-2xl border-2 border-night p-3`}><div className="font-display text-2xl font-extrabold">{v}</div><div className="text-xs font-semibold">{l}</div></div>)}
      </div>
      <section className="space-y-2"><h2 className="font-display text-lg font-bold">Badge</h2><BadgeGrid all={all} owned={owned} metrics={m} /></section>
      <section className="space-y-2"><h2 className="font-display text-lg font-bold">Riwayat poin</h2>
        {ledger.length === 0 && <p className="text-sm text-muted-foreground">Belum ada aktivitas.</p>}
        {ledger.map((l) => <div key={l.id} className="flex justify-between rounded-xl bg-card p-3 text-sm ring-1 ring-border"><span>{l.reason || l.sourceType}</span><span className={`font-bold ${l.balanceDelta >= 0 ? "text-mint-d" : "text-rose-d"}`}>{l.balanceDelta > 0 ? "+" : ""}{l.balanceDelta}</span></div>)}</section>
      <Button variant="outline" className="w-full border-2 border-night" nativeButton={false} render={<Link href="/pengaturan" />}>⚙ Pengaturan akun (nama, username, password)</Button>
      <PushToggle vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
      <Link href="/peringkat" className="text-center text-sm underline">Lihat peringkat kelas →</Link>
    </>
  );
}
