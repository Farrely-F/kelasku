import { Suspense } from "react";
import Link from "next/link";
import { Bell, LogOut, Settings } from "lucide-react";
import { and, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireUser, hasPerm } from "@/lib/session";
import { navFor, paletteFor } from "@/lib/nav";
import { signOutAction } from "@/actions/auth";
import { TourGuide } from "@/components/tour-guide";
import { tourFor } from "@/lib/tour";
import { CommandPalette } from "@/components/command-palette";
import { AppNav } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { PollRefresh } from "@/components/poll-refresh";
import { UnreadPill } from "@/components/unread-pill";
import { NavProgress } from "@/components/nav-progress";
import { PwaBits } from "@/components/pwa-bits";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Tidak di-await: dialirkan lewat Suspense agar shell & halaman tidak menunggu query hitung.
  const unread = (async () => {
    const [r] = await db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    return r.n;
  })();
  return (
    <div className="flex flex-1">
      <Suspense fallback={null}><NavProgress /></Suspense>
      <PollRefresh seconds={30} />
      <TourGuide steps={tourFor(user, navFor(user).map((i) => i.href))} autoStart={!user.tourDone} />
      <PwaBits vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
      <AppNav items={navFor(user)} canScan={hasPerm(user, "report.create") || hasPerm(user, "loan.borrow")} unread={unread} />
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-28 pt-4 md:max-w-5xl md:px-8 md:pb-10">
        <header className="mb-4 flex items-center justify-between md:justify-end md:gap-3">
          <Link href="/" className="font-display text-xl font-extrabold md:hidden"><span className="rounded-md bg-sun px-1.5">Kelasku</span></Link>
          <div className="flex items-center gap-2">
            <CommandPalette items={paletteFor(user)} />
            <Link href="/notifikasi" aria-label="Notifikasi" className="relative grid size-10 place-items-center rounded-full border-2 border-night bg-card md:hidden">
              <Bell className="size-4" /><UnreadPill p={unread} className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-rose text-[10px] font-bold" />
            </Link>
            <Button variant="outline" size="icon-lg" className="border-2 border-night" aria-label="Pengaturan akun" nativeButton={false} render={<Link href="/pengaturan" />}><Settings /></Button>
            <form action={signOutAction}><Button aria-label="Keluar" variant="outline" size="icon-lg" className="border-2 border-night"><LogOut /></Button></form>
          </div>
        </header>
        <main className="flex flex-1 flex-col gap-5">{children}</main>
      </div>
    </div>
  );
}
