import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { classrooms, users } from "@/db/schema";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Peringkat" };

export default async function Peringkat() {
  const u = await requireUser();
  const classes = await db.select({ id: classrooms.id, name: classrooms.name, xp: sql<number>`coalesce(sum(${users.xp}),0)`, n: sql<number>`count(${users.id})` })
    .from(classrooms).leftJoin(users, and(eq(users.classroomId, classrooms.id), eq(users.active, true))).groupBy(classrooms.id).orderBy(desc(sql`sum(${users.xp})`));
  const top = u.classroomId ? await db.select({ id: users.id, name: users.name, xp: users.xp }).from(users).where(and(eq(users.classroomId, u.classroomId), eq(users.active, true))).orderBy(desc(users.xp)).limit(10) : [];
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Peringkat</h1>
      <section className="space-y-2"><h2 className="font-display text-lg font-bold">Antar kelas (XP semester)</h2>
        {classes.map((c, i) => <div key={c.id} className={`flex items-center gap-3 rounded-xl p-3 ring-1 ring-border ${c.id === u.classroomId ? "bg-sun-l" : "bg-card"}`}><span className="font-display w-6 text-xl font-extrabold">{i + 1}</span><span className="flex-1 font-semibold">{c.name}</span><span className="font-bold">{c.xp} XP</span></div>)}</section>
      {top.length > 0 && <section className="space-y-2"><h2 className="font-display text-lg font-bold">Top 10 kelasmu</h2>
        {top.map((s, i) => <Link key={s.id} href={s.id === u.id ? "/profil" : `/profil/${s.id}`} className={`flex items-center gap-3 rounded-xl p-3 ring-1 ring-border ${s.id === u.id ? "bg-sun-l" : "bg-card"}`}><span className="font-display w-6 text-xl font-extrabold">{i + 1}</span><span className="flex-1 font-semibold">{s.name}</span><span className="font-bold">{s.xp} XP</span></Link>)}</section>}
    </>
  );
}
