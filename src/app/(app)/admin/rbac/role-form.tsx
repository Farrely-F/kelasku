"use client";
import { useActionState } from "react";
import { createRoleAction } from "@/actions/rbac";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function CreateRoleForm() {
  const [s, action, pending] = useActionState(createRoleAction, undefined);
  return (
    <form action={action} className="space-y-2 rounded-2xl border-2 border-dashed border-night p-3">
      <Input name="name" required placeholder="Peran baru, mis. Ketua Kelas" />
      {s?.error && <p role="alert" className="text-sm font-medium text-destructive">{s.error}</p>}
      <Button disabled={pending} variant="sun" size="sm" className="w-full">+ Buat peran</Button>
    </form>
  );
}
