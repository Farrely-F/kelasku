import { asc } from "drizzle-orm";
import { db } from "@/db";
import { holidays, terms } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { saveTermAction } from "@/actions/admin";
import { dateKey } from "@/lib/calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckField } from "@/components/form-fields";
import { DatePicker } from "@/components/date-picker";
import { CalendarView } from "./calendar-view";

export const metadata = { title: "Kalender sekolah" };

const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export default async function Kalender() {
  await requirePermission("master.manage");
  const [[t], hs] = await Promise.all([db.select().from(terms).limit(1), db.select().from(holidays).orderBy(asc(holidays.date))]);
  const days = (t?.schoolDays ?? "1,2,3,4,5").split(",");
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Kalender sekolah</h1>
      <CalendarView events={hs.map((h) => ({ id: h.id, date: h.date, endDate: h.endDate, name: h.name, kind: h.kind }))} term={t ? { name: t.name, start: t.startDate, end: t.endDate } : null} schoolDays={days.map(Number)} todayKey={dateKey(new Date())} />
      <form action={saveTermAction} className="space-y-3 rounded-2xl border-2 border-night bg-card p-4">
        <h2 className="font-display text-lg font-bold">Semester & hari sekolah</h2>
        <div className="flex flex-wrap gap-2"><Input name="name" defaultValue={t?.name ?? "Semester"} className="w-44" /><DatePicker name="start" defaultValue={t?.startDate} required placeholder="Mulai semester" className="w-56" /><DatePicker name="end" defaultValue={t?.endDate} required placeholder="Akhir semester" className="w-56" /></div>
        <div className="flex flex-wrap gap-3">{DAYS.map((d, i) => <CheckField key={d} name="day" value={String(i)} defaultChecked={days.includes(String(i))}>{d}</CheckField>)}</div>
        <Button>Simpan semester</Button>
        <p className="text-xs text-muted-foreground">Dipakai untuk masa berlaku kode klaim, tenggat pinjam multi-hari, dan reset XP.</p>
      </form>
    </>
  );
}
