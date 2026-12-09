"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Tombol dengan dialog konfirmasi sebelum menjalankan server action (rotasi, hapus, dsb). */
export function ConfirmAction({ label, title, description, action, variant = "outline", size = "sm", confirmLabel = "Ya, lanjutkan" }: {
  label: React.ReactNode; title: string; description: string; action: () => Promise<void | { error?: string }>;
  variant?: React.ComponentProps<typeof Button>["variant"]; size?: React.ComponentProps<typeof Button>["size"]; confirmLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={() => setOpen(true)}>{label}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button type="button" variant="rose" disabled={pending} onClick={() => start(async () => { const r = await action(); if (r && r.error) toast.error(r.error); else toast.success("Berhasil"); setOpen(false); })}>{pending ? "Memproses…" : confirmLabel}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
