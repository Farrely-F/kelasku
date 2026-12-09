// Kalender sekolah (PRD §8.4): hari sekolah + libur. Waktu dibaca sebagai waktu lokal server (set TZ=Asia/Jakarta).
export type CalendarCfg = { schoolDays: number[]; holidays: Set<string> };

export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const isSchoolDay = (d: Date, c: CalendarCfg) =>
  c.schoolDays.includes(d.getDay()) && !c.holidays.has(dateKey(d));

export function addSchoolDays(from: Date, n: number, c: CalendarCfg) {
  const d = new Date(from);
  let left = n;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    if (isSchoolDay(d, c)) left--;
  }
  return d;
}

/** Tenggat pinjam: 0 hari = hari yang sama 15:00; N = N hari sekolah berikutnya 15:00. */
export function loanDueAt(now: Date, loanDays: number, c: CalendarCfg) {
  const d = loanDays > 0 ? addSchoolDays(now, loanDays, c) : new Date(now);
  d.setHours(15, 0, 0, 0);
  return d;
}

/** Kode klaim berlaku 3 hari sekolah (sampai akhir hari ke-3). */
export function claimExpiry(now: Date, c: CalendarCfg, days = 3) {
  const d = addSchoolDays(now, days, c);
  d.setHours(23, 59, 59, 0);
  return d;
}
