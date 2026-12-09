"use client";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { borrowAction } from "@/actions/loans";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function BorrowForm({ itemTypeId, unitId, bulk, max, approval }: { itemTypeId: string; unitId: string | null; bulk: boolean; max: number; approval: boolean }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(async (p: { error?: string } | undefined, fd: FormData) => {
    const r = await borrowAction(itemTypeId, unitId, p, fd);
    if (!r?.error) { toast.success(approval ? "Permintaan terkirim" : "Berhasil dipinjam!"); router.push("/pinjam"); }
    return r;
  }, undefined);
  return (
    <form action={action} className="space-y-4">
      {bulk && <div className="space-y-1.5"><label htmlFor="qty" className="text-sm font-medium">Jumlah</label><Input id="qty" name="qty" type="number" min={1} max={max} defaultValue={1} /></div>}
      {state?.error && <p role="alert" className="text-sm font-medium text-destructive">{state.error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{approval ? "Ajukan pinjam" : "Pinjam sekarang"}</Button>
    </form>
  );
}
