"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { redeemAction } from "@/actions/points";

export function RedeemButton({ id, price, disabled }: { id: string; price: number; disabled: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button type="button" disabled={disabled || pending} onClick={() => start(async () => { const r = await redeemAction(id); if (r?.error) toast.error(r.error); else { toast.success("Kode klaim dibuat!"); router.refresh(); } })}
      className="w-full">
      {price} poin
    </Button>
  );
}
