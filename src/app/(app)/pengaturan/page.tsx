import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { PushToggle } from "@/components/push-toggle";
import { ReplayTour } from "@/components/replay-tour";
import { AccountForms } from "./forms";

export const metadata: Metadata = { title: "Pengaturan akun" };

export default async function Pengaturan() {
  const u = await requireUser();
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Pengaturan akun</h1>
      <AccountForms name={u.name} username={u.username ?? ""} usernameChanged={u.usernameChanged} identity={u.nis ? `NIS ${u.nis}` : u.nip ? `NIP ${u.nip}` : ""} />
      <section className="space-y-2 rounded-2xl border-2 border-night bg-card p-4">
        <h2 className="font-display text-lg font-bold">Notifikasi HP</h2>
        <p className="text-sm text-muted-foreground">Di iPhone, pasang Kelasku ke Home Screen dulu agar notifikasi bisa aktif.</p>
        <PushToggle vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
      </section>
      <section className="space-y-2 rounded-2xl border-2 border-night bg-card p-4">
        <h2 className="font-display text-lg font-bold">Panduan penggunaan</h2>
        <p className="text-sm text-muted-foreground">Lihat lagi tur singkat fitur sesuai perananmu.</p>
        <ReplayTour />
      </section>
    </>
  );
}
