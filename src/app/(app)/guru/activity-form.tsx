"use client";
import { useActionState } from "react";
import { awardActivityAction } from "@/actions/points";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/form-fields";

export function ActivityForm({ students }: { students: { id: string; name: string }[] }) {
  const [s, action, pending] = useActionState(awardActivityAction, undefined);
  return (
    <form action={action} className="space-y-2 rounded-2xl border-2 border-dashed border-night p-4">
      <h2 className="font-display text-lg font-bold">Poin keaktifan</h2>
      <div className="grid gap-2 md:grid-cols-4">
        <SelectField name="userId" required placeholder="Siswa" className="h-10" options={students.map((x) => ({ value: x.id, label: x.name }))} />
        <Input name="amount" type="number" min={1} max={10} required placeholder="Poin" className="h-10" />
        <Input name="reason" required placeholder="Alasan" className="h-10 md:col-span-2" />
      </div>
      {s?.error && <p role="alert" className="text-sm font-medium text-destructive">{s.error}</p>}
      <Button disabled={pending}>Beri poin</Button>
    </form>
  );
}
