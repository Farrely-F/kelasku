import Link from "next/link";
import { CalendarDays, ChevronRight, Database, Package, PencilRuler, QrCode, ScrollText, ShieldCheck, Users } from "lucide-react";
import { hasPerm, requireUser } from "@/lib/session";

export const metadata = { title: "Admin" };

const TONES = {
  cobalt: "bg-primary text-primary-foreground shadow-[0_4px_0_oklch(0.35_0.15_265)]",
  sun: "bg-sun text-night shadow-[0_4px_0_oklch(0.62_0.15_80)]",
  mint: "bg-mint text-night shadow-[0_4px_0_oklch(0.55_0.13_160)]",
  rose: "bg-rose text-white shadow-[0_4px_0_oklch(0.5_0.18_15)]",
  night: "bg-night text-white shadow-[0_4px_0_oklch(0.3_0.05_265)]",
};

type Item = { href: string; label: string; desc: string; perm: string; icon: typeof Users; tone: keyof typeof TONES };

const ITEMS: Item[] = [
  { href: "/admin/pengguna", label: "Pengguna & impor CSV", desc: "Akun, peran, impor massal", perm: "user.manage", icon: Users, tone: "cobalt" },
  { href: "/admin/master", label: "Master data", desc: "Kelas, lokasi, kategori, badge", perm: "master.manage", icon: Database, tone: "mint" },
  { href: "/admin/master", label: "Barang & alat tulis", desc: "Stok & aset sekolah", perm: "inventory.manage", icon: Package, tone: "sun" },
  { href: "/admin/master", label: "Katalog alat tulis", desc: "Harga tukar poin", perm: "store.manage", icon: PencilRuler, tone: "rose" },
  { href: "/admin/kalender", label: "Kalender sekolah", desc: "Libur, kegiatan, semester", perm: "master.manage", icon: CalendarDays, tone: "cobalt" },
  { href: "/admin/qr", label: "QR & cetak", desc: "Kode lokasi, rotasi, cetak", perm: "master.manage", icon: QrCode, tone: "night" },
  { href: "/admin/rbac", label: "Peran & izin", desc: "Atur siapa boleh apa", perm: "rbac.view", icon: ShieldCheck, tone: "mint" },
  { href: "/admin/audit", label: "Audit log", desc: "Jejak semua perubahan", perm: "audit.view", icon: ScrollText, tone: "sun" },
];

export default async function Admin() {
  const u = await requireUser();
  const items = ITEMS.filter((i) => hasPerm(u, i.perm));
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Admin</h1>
      <div className="grid gap-3 md:grid-cols-2">
        {items.map((i) => (
          <Link key={i.label} href={i.href} className="group flex items-center gap-4 rounded-2xl border-2 border-night bg-card p-4 shadow-[3px_3px_0_var(--night)] transition active:translate-y-0.5 active:shadow-none">
            <span className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${TONES[i.tone]}`}>
              <i.icon className="size-6" strokeWidth={2.5} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-bold leading-tight">{i.label}</span>
              <span className="block text-sm text-muted-foreground">{i.desc}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" aria-hidden />
          </Link>
        ))}
      </div>
    </>
  );
}
