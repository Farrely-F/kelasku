import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { holidays, terms } from "@/db/schema";
import { dateKey, type CalendarCfg } from "@/lib/calendar";

export async function getCalendarCfg(schoolId: string): Promise<CalendarCfg> {
  const [t] = await db.select().from(terms).where(eq(terms.schoolId, schoolId)).limit(1);
  const hs = await db.select({ d: holidays.date, e: holidays.endDate, kind: holidays.kind }).from(holidays).where(eq(holidays.schoolId, schoolId));
  const set = new Set<string>();
  for (const h of hs) {
    if (h.kind !== "libur") continue;
    const d = new Date(h.d + "T00:00:00"), end = new Date((h.e ?? h.d) + "T00:00:00");
    for (let i = 0; d <= end && i < 400; i++, d.setDate(d.getDate() + 1)) set.add(dateKey(d));
  }
  return { schoolDays: (t?.schoolDays ?? "1,2,3,4,5").split(",").map(Number), holidays: set };
}
