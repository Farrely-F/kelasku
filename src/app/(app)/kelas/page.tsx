import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { can, requireUser } from "@/lib/session";
import { DataTable } from "@/components/data-table";
import { getClassrooms } from "@/lib/ref-data";

export const metadata = { title: "Kelas" };

// Wali kelas: akses lihat data siswa kelas perwaliannya (permission ber-scope `class.view_students`).
export default async function Kelas() {
  const u = await requireUser();
  const all = await getClassrooms(u.schoolId);
  const mine = [];
  for (const c of all) if (await can(u, "class.view_students", { classroomId: c.id })) mine.push(c);
  if (!mine.length) return <p className="rounded-xl border-2 border-dashed p-4 text-sm text-muted-foreground">Kamu belum menjadi wali kelas.</p>;
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Kelas</h1>
      {await Promise.all(mine.map(async (c) => {
        const ss = await db.select().from(users).where(and(eq(users.classroomId, c.id), eq(users.active, true))).orderBy(asc(users.name));
        return (
          <section key={c.id} className="space-y-2"><h2 className="font-display text-lg font-bold">{c.name} · {ss.length} siswa</h2>
            <DataTable searchKeys={["name", "nis"]} defaultSort={{ key: "name", dir: "asc" }} searchPlaceholder="Cari siswa…" rows={ss.map((s) => ({ id: s.id, name: s.name, nis: s.nis ?? "—", balance: s.balance, xp: s.xp, streak: s.streak }))}
              columns={[{ key: "name", header: "Nama", sortable: true }, { key: "nis", header: "NIS", sortable: true }, { key: "balance", header: "Saldo", sortable: true }, { key: "xp", header: "XP", sortable: true }, { key: "streak", header: "Streak", sortable: true }]} /></section>
        );
      }))}
    </>
  );
}
