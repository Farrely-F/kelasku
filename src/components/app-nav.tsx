"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ClipboardList, Gift, Home, Package, Pencil, ScanLine, Settings, SlidersHorizontal, Target, Trophy, User, Users, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { UnreadPill } from "@/components/unread-pill";
import type { NavItem } from "@/lib/nav";

const ICONS = { home: Home, wrench: Wrench, package: Package, target: Target, gift: Gift, trophy: Trophy, clipboard: ClipboardList, pencil: Pencil, settings: Settings, user: User, users: Users, bell: Bell };

const active = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function AppNav({ items, canScan, unread }: { items: NavItem[]; canScan: boolean; unread: Promise<number> }) {
  const path = usePathname();
  // Dengan tombol scan di tengah: maksimal 4 item (2 kiri + 2 kanan) agar simetris; kolom grid sama lebar.
  const dock = items.filter((i) => i.dock).slice(0, canScan ? 4 : 5);
  const mid = Math.floor(dock.length / 2);
  return (
    <>
      {/* Desktop: sisi kiri */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 bg-sidebar p-4 text-sidebar-foreground md:flex">
        <Link href="/" className="font-display mb-4 px-2 text-2xl font-extrabold"><span className="rounded-md bg-sun px-1.5 text-night">Kelasku</span></Link>
        {items.map((i) => {
          const Icon = ICONS[i.icon as keyof typeof ICONS];
          return (
            <Link key={i.href} href={i.href} data-tour={i.href} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-sidebar-accent", active(path, i.href) && "bg-sun text-night hover:bg-sun")}>
              <Icon className="size-4" />{i.label}
            </Link>
          );
        })}
        {canScan && <Link href="/scan" data-tour="scan" className="mt-2 flex items-center gap-3 rounded-xl bg-rose px-3 py-2.5 text-sm font-bold text-night"><ScanLine className="size-4" />Pindai QR</Link>}
        <Link href="/pengaturan" data-tour="/pengaturan" className={cn("mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-sidebar-accent", active(path, "/pengaturan") && "bg-sun text-night hover:bg-sun")}><SlidersHorizontal className="size-4" />Pengaturan</Link>
        <Link href="/notifikasi" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-sidebar-accent"><Bell className="size-4" />Notifikasi<UnreadPill p={unread} className="ml-auto rounded-full bg-rose px-2 text-xs text-night" /></Link>
      </aside>

      {/* Mobile: dock melayang */}
      <nav aria-label="Navigasi utama" style={{ gridTemplateColumns: `repeat(${dock.length + (canScan ? 1 : 0)}, minmax(0, 1fr))` }} className="fixed inset-x-3 bottom-3 z-40 grid items-center justify-items-center rounded-full bg-night px-2 py-2 text-white shadow-[0_8px_24px_rgb(19_26_69/.35)] md:hidden">
        {dock.map((i, idx) => {
          const Icon = ICONS[i.icon as keyof typeof ICONS];
          return (
            <span key={i.href} className="contents">
              {canScan && idx === mid && (
                <Link href="/scan" data-tour="scan" aria-label="Pindai QR" className="-mt-7 grid size-14 place-items-center rounded-full border-4 border-background bg-rose text-night shadow-md transition-transform active:scale-90"><ScanLine className="size-6" /></Link>
              )}
              <Link href={i.href} data-tour={i.href} aria-label={i.label} className={cn("flex min-w-14 flex-col items-center gap-0.5 rounded-full px-2.5 py-1.5 text-[10px] font-semibold transition-colors", active(path, i.href) ? "bg-sun text-night" : "text-white/80")}>
                <Icon className="size-5" />{i.label}
              </Link>
            </span>
          );
        })}
      </nav>
    </>
  );
}
