import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { assignmentCompletions, assignments, classrooms, users } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { createAssignmentAction, undoCompletionAction, validateAssignmentAction } from "@/actions/points";
import { ActivityForm } from "./activity-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/date-picker";
import { CheckField, SelectField } from "@/components/form-fields";

export const metadata = { title: "Panel guru" };

export default async function Guru() {
  const u = await requirePermission("assignment.manage");
  const [classes, list] = await Promise.all([
    db.select().from(classrooms).where(eq(classrooms.schoolId, u.schoolId)).orderBy(asc(classrooms.name)),
    db.select({ a: assignments, cls: classrooms.name }).from(assignments).innerJoin(classrooms, eq(classrooms.id, assignments.classroomId)).where(eq(assignments.teacherId, u.id)).orderBy(desc(assignments.dueAt)).limit(8),
  ]);
  const students = await db.select({ id: users.id, name: users.name, classroomId: users.classroomId }).from(users).where(and(eq(users.active, true), eq(users.schoolId, u.schoolId))).orderBy(asc(users.name));
  const roster = students.filter((s) => s.classroomId);
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Panel Guru</h1>
      <form action={createAssignmentAction} className="grid gap-2 rounded-2xl border-2 border-night bg-card p-4 md:grid-cols-5">
        <Input name="title" required placeholder="Judul tugas" className="h-10 md:col-span-2" />
        <Input name="subject" required placeholder="Mapel" className="h-10" />
        <SelectField name="classroomId" required placeholder="Kelas" options={classes.map((c) => ({ value: c.id, label: c.name }))} className="h-10" />
        <DatePicker name="dueAt" required placeholder="Tenggat" className="h-10" />
        <Button size="lg" className="md:col-span-5">+ Buat misi tugas</Button>
      </form>
      {await Promise.all(list.map(async ({ a, cls }) => {
        const done = new Set((await db.select({ u: assignmentCompletions.userId }).from(assignmentCompletions).where(eq(assignmentCompletions.assignmentId, a.id))).map((d) => d.u));
        const mine = roster.filter((s) => s.classroomId === a.classroomId);
        return (
          <section key={a.id} className="space-y-2 rounded-2xl border-2 border-night bg-card p-4">
            <h2 className="font-display text-lg font-bold">{a.subject}: {a.title} <span className="text-sm font-normal text-muted-foreground">· {cls} · {a.dueAt.toLocaleDateString("id-ID")}</span></h2>
            <form action={validateAssignmentAction.bind(null, a.id)} className="space-y-2">
              {mine.map((s) => done.has(s.id)
                ? <div key={s.id} className="flex items-center justify-between text-sm"><span>✓ {s.name}</span><Button formAction={undoCompletionAction.bind(null, a.id, s.id)} variant="link" size="xs">batalkan</Button></div>
                : <CheckField key={s.id} name="student" value={s.id}>{s.name}</CheckField>)}
              <Button variant="sun">Beri +10 poin ke siswa terpilih</Button>
            </form>
          </section>
        );
      }))}
      <ActivityForm students={roster.map((s) => ({ id: s.id, name: s.name }))} />
    </>
  );
}
