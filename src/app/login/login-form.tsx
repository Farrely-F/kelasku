"use client";
import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/password-input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next") || "/";
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError("");
    start(async () => {
      const { error } = await authClient.signIn.username({
        username: String(fd.get("username")).trim().toLowerCase(),
        password: String(fd.get("password")),
      });
      if (error) {
        setError(error.status === 429 ? "Terlalu banyak percobaan. Coba lagi 5 menit." : "Username atau password salah.");
        return;
      }
      router.replace(next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border-2 border-night bg-card p-5 shadow-[4px_4px_0_var(--night)]">
      <div className="space-y-1.5">
        <Label htmlFor="username">Username</Label>
        <Input id="username" name="username" autoComplete="username" autoCapitalize="none" required placeholder="nama.belakang" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <PasswordInput id="password" name="password" autoComplete="current-password" required />
      </div>
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Memeriksa…" : "Masuk"}</Button>
      <p className="text-center text-xs text-muted-foreground">Belum punya akun? Ambil kartu login dari sekolah.</p>
    </form>
  );
}
