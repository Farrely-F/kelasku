"use client";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { changePasswordSettingsAction, changeUsernameAction, updateProfileAction, type SettingsState } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/password-input";

function useToast(s: SettingsState) {
  useEffect(() => { if (s?.ok) toast.success(s.ok); }, [s]);
}
const Card = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <section className="space-y-3 rounded-2xl border-2 border-night bg-card p-4"><div><h2 className="font-display text-lg font-bold">{title}</h2>{hint && <p className="text-sm text-muted-foreground">{hint}</p>}</div>{children}</section>
);
const Err = ({ s }: { s: SettingsState }) => (s?.error ? <p role="alert" className="text-sm font-medium text-destructive">{s.error}</p> : null);

export function AccountForms({ name, username, usernameChanged, identity }: { name: string; username: string; usernameChanged: boolean; identity: string }) {
  const [p, pAction, pPending] = useActionState(updateProfileAction, undefined);
  const [u, uAction, uPending] = useActionState(changeUsernameAction, undefined);
  const [w, wAction, wPending] = useActionState(changePasswordSettingsAction, undefined);
  useToast(p); useToast(u); useToast(w);
  return (
    <>
      <Card title="Profil" hint={identity ? `${identity} (diatur oleh sekolah)` : undefined}>
        <form action={pAction} className="space-y-3">
          <div className="space-y-1.5"><Label htmlFor="name">Nama</Label><Input id="name" name="name" defaultValue={name} required minLength={2} maxLength={80} autoComplete="name" /></div>
          <Err s={p} /><Button disabled={pPending}>Simpan nama</Button>
        </form>
      </Card>
      <Card title="Username" hint={usernameChanged ? "Username sudah pernah diganti dan tidak bisa diganti lagi." : "Dipakai untuk login. Hanya boleh diganti satu kali."}>
        <form action={uAction} className="space-y-3">
          <div className="space-y-1.5"><Label htmlFor="username">Username</Label><Input id="username" name="username" defaultValue={username} disabled={usernameChanged} autoCapitalize="none" autoComplete="username" /></div>
          <Err s={u} />{!usernameChanged && <Button disabled={uPending} variant="outline" className="border-2 border-night">Ganti username (1×)</Button>}
        </form>
      </Card>
      <Card title="Ganti password" hint="Setelah diganti, perangkat lain akan keluar otomatis.">
        <form action={wAction} className="space-y-3">
          {[["current", "Password saat ini", "current-password"], ["next", "Password baru (min. 8 karakter)", "new-password"], ["again", "Ulangi password baru", "new-password"]].map(([n, l, ac]) => (
            <div key={n} className="space-y-1.5"><Label htmlFor={`pw-${n}`}>{l}</Label><PasswordInput id={`pw-${n}`} name={n} autoComplete={ac} required /></div>
          ))}
          <Err s={w} /><Button disabled={wPending}>Ganti password</Button>
        </form>
      </Card>
    </>
  );
}
