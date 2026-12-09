import { and, asc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { assignmentCompletions, assignments } from "@/db/schema";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Misi" };

const daysAgo = (n: number) => new Date(Date.now() - n * 86400_000);

export default async function Misi() {
  const u = await requireUser();
  const list = u.classroomId
    ? await db.select().from(assignments).where(and(eq(assignments.classroomId, u.classroomId), gte(assignments.dueAt, daysAgo(7)))).orderBy(asc(assignments.dueAt))
    : [];
  const done = new Set((await db.select({ a: assignmentCompletions.assignmentId }).from(assignmentCompletions).where(eq(assignmentCompletions.userId, u.id))).map((d) => d.a));
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Misi poin</h1>
      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold">Misi tugas kelasmu</h2>
        {list.length === 0 && <p className="rounded-xl border-2 border-dashed p-4 text-sm text-muted-foreground">Belum ada misi tugas.</p>}
        <div className="rounded-2xl border-2 border-night bg-card p-2 [background-image:repeating-linear-gradient(transparent,transparent_39px,#cfd6f5_40px)]">
          {list.map((a) => (
            <div key={a.id} className="flex h-10 items-center gap-3 pl-9 pr-2">
              <span className={`grid size-5 place-items-center rounded border-2 border-night text-xs ${done.has(a.id) ? "bg-mint" : "bg-card"}`}>{done.has(a.id) && "✓"}</span>
              <span className={`flex-1 truncate font-semibold ${done.has(a.id) ? "line-through opacity-60" : ""}`}>{a.subject}: {a.title}</span>
              <span className="text-xs text-muted-foreground">{a.dueAt.toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold">Cara lain dapat poin</h2>
        {[["Laporan valid", "+5 (pelapor pertama +10)"], ["Kembalikan barang tepat waktu", "+3"], ["Tugas tepat waktu", "+10"]].map(([t, p]) => <div key={t} className="flex justify-between rounded-xl bg-card p-3 ring-1 ring-border"><span className="font-semibold">{t}</span><span className="font-bold text-primary">{p}</span></div>)}
      </section>
    </>
  );
}
