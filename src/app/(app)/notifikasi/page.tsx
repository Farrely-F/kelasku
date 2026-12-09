import Link from "next/link";
import { desc, eq, isNull, and } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { PollRefresh } from "@/components/poll-refresh";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Notifikasi" };

export default async function Notifikasi() {
  const u = await requireUser();
  const rows = await db.select().from(notifications).where(eq(notifications.userId, u.id)).orderBy(desc(notifications.createdAt)).limit(40);
  async function markAll() { "use server"; await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, u.id), isNull(notifications.readAt))); }
  return (
    <>
      <PollRefresh seconds={30} />
      <div className="flex items-center justify-between"><h1 className="font-display text-3xl font-extrabold">Notifikasi</h1>
        <form action={markAll}><Button variant="link" size="sm">Tandai dibaca</Button></form></div>
      {rows.length === 0 && <p className="rounded-xl border-2 border-dashed p-4 text-sm text-muted-foreground">Belum ada notifikasi.</p>}
      {rows.map((n) => <Link key={n.id} href={n.href ?? "/"} className={`block rounded-xl p-3 ring-1 ring-border ${n.readAt ? "bg-card" : "bg-sun-l"}`}><div className="font-semibold">{n.title}</div>{n.body && <div className="text-sm text-muted-foreground">{n.body}</div>}<div className="text-xs text-muted-foreground">{n.createdAt.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}</div></Link>)}
    </>
  );
}
