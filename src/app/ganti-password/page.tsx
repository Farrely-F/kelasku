import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/session";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Ganti password" };

export default async function Page() {
  const user = await getUser();
  if (!user) redirect("/login");
  return (
    <main className="flex flex-1 items-center justify-center p-5">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="font-display text-2xl font-extrabold">Halo, {user.name.split(" ")[0]}! Buat password barumu</h1>
        <p className="text-sm text-muted-foreground">Password sementara dari kartu login perlu diganti sebelum lanjut.</p>
        <PasswordForm />
      </div>
    </main>
  );
}
