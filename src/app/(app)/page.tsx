import Link from "next/link";
import { and, asc, eq, inArray, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { itemTypes, loans, locations, reports } from "@/db/schema";
import { hasPerm, requireUser } from "@/lib/session";
import { StatusPill } from "@/components/status-pill";

export const metadata = { title: "Beranda" };

export default async function Home() {
  const u = await requireUser();
  const first = u.name.split(" ")[0];
  const isStaff = hasPerm(u, "report.validate") || hasPerm(u, "assignment.manage") || hasPerm(u, "user.manage");

  const [myReports, myLoans] = await Promise.all([db.select({ id: reports.id, status: reports.status, loc: locations.name, createdAt: reports.createdAt })
    .from(reports).innerJoin(locations, eq(locations.id, reports.locationId))
    .where(and(eq(reports.reporterId, u.id), notInArray(reports.status, ["selesai", "ditolak", "digabung"])))
    .orderBy(asc(reports.createdAt)).limit(3),
    db.select({ id: loans.id, status: loans.status, name: itemTypes.name, dueAt: loans.dueAt })
    .from(loans).innerJoin(itemTypes, eq(itemTypes.id, loans.itemTypeId))
    .where(and(eq(loans.userId, u.id), inArray(loans.status, ["dipinjam", "terlambat", "diajukan", "menunggu_cek"]))).limit(3),
  ]);

  return (
    <>
      <section className="pop-in">
        <p className="font-hand text-2xl text-muted-foreground">Halo,</p>
        <h1 className="font-display text-3xl font-extrabold leading-tight">{first}! <span className="rounded-md bg-sun px-1.5">Siap hari ini?</span></h1>
      </section>

      {hasPerm(u, "store.redeem") && (
        <section className="grid grid-cols-3 gap-3">
          <Stat label="Saldo Poin" value={u.balance} tone="bg-sun" />
          <Stat label="XP semester" value={u.xp} tone="bg-mint-l" />
          <Stat label="Streak" value={u.streak} suffix=" hari" tone="bg-rose-l" />
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["/laporan/baru", "Lapor Fasilitas", hasPerm(u, "report.create")],
          ["/pinjam", "Pinjam Barang", hasPerm(u, "loan.borrow")],
          ["/misi", "Misi Poin", hasPerm(u, "store.redeem")],
          ["/tukar", "Tukar Alat Tulis", hasPerm(u, "store.redeem")],
        ].filter((x) => x[2]).map(([href, label]) => (
          <Link key={String(href)} href={String(href)} className="rounded-2xl border-2 border-night bg-card p-4 font-display text-lg font-bold shadow-[3px_3px_0_var(--night)] transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none">{label}</Link>
        ))}
      </section>

      {isStaff && <p className="rounded-xl bg-accent p-3 text-sm">Antrean kerja ada di panel khusus peranmu (menu kiri / dock).</p>}

      <Section title="Laporan aktif">
        {myReports.length === 0 ? <Empty>Tidak ada laporan aktif. Kelasmu aman!</Empty> : myReports.map((r) => (
          <Link key={r.id} href={`/laporan/${r.id}`} className="flex items-center justify-between rounded-xl bg-card p-3 ring-1 ring-border"><span className="font-semibold">{r.loc}</span><StatusPill status={r.status} /></Link>
        ))}
      </Section>
      <Section title="Sedang dipinjam">
        {myLoans.length === 0 ? <Empty>Belum ada barang dipinjam.</Empty> : myLoans.map((l) => (
          <div key={l.id} className="flex items-center justify-between rounded-xl bg-card p-3 ring-1 ring-border">
            <span className="font-semibold">{l.name}</span>
            <span className={l.status === "terlambat" ? "font-bold text-rose-d" : "text-sm text-muted-foreground"}>{l.dueAt ? `tenggat ${l.dueAt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}` : l.status}</span>
          </div>
        ))}
      </Section>
    </>
  );
}

function Stat({ label, value, suffix = "", tone }: { label: string; value: number; suffix?: string; tone: string }) {
  return (
    <div className={`${tone} rounded-2xl border-2 border-night p-3 shadow-[3px_3px_0_var(--night)]`}>
      <div className="font-display text-2xl font-extrabold">{value}{suffix}</div>
      <div className="text-xs font-semibold text-night/70">{label}</div>
    </div>
  );
}
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-2"><h2 className="font-display text-lg font-bold">{title}</h2>{children}</section>
);
const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-xl border-2 border-dashed border-border p-4 text-sm text-muted-foreground">{children}</p>;
