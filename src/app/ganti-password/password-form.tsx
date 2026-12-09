"use client";
import { useActionState } from "react";
import { changePasswordAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/password-input";
import { Label } from "@/components/ui/label";

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, undefined);
  return (
    <form action={action} className="space-y-4 rounded-2xl border-2 border-night bg-card p-5 shadow-[4px_4px_0_var(--night)]">
      {[["current", "Password sementara", "current-password"], ["next", "Password baru (min. 8 karakter)", "new-password"], ["again", "Ulangi password baru", "new-password"]].map(([n, l, ac]) => (
        <div key={n} className="space-y-1.5">
          <Label htmlFor={n}>{l}</Label>
          <PasswordInput id={n} name={n} autoComplete={ac} required />
        </div>
      ))}
      {state?.error && <p role="alert" className="text-sm font-medium text-destructive">{state.error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>Simpan & lanjut</Button>
    </form>
  );
}
