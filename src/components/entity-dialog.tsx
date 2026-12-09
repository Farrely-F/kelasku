"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckField, SelectField } from "@/components/form-fields";
import { MultiSearch } from "@/components/search-select";
import { DatePicker } from "@/components/date-picker";

export type Field =
  | { type: "text" | "number" | "date"; name: string; label: string; value?: string | number; required?: boolean; min?: number; max?: number; hint?: string }
  | { type: "select"; name: string; label: string; value?: string; options: { value: string; label: string }[]; required?: boolean; placeholder?: string; hint?: string }
  | { type: "check"; name: string; label: string; value?: boolean; hint?: string }
  | { type: "multi"; name: string; label: string; options: { value: string; label: string }[]; values?: string[]; placeholder?: string; hint?: string }
  | { type: "checks"; name: string; label: string; options: { value: string; label: string }[]; values?: string[]; hint?: string };

type Result = { error?: string; notice?: string } | void;

/** Dialog form generik untuk tambah / ubah data. `action` = server action yang sudah di-bind (menerima FormData). */
export function EntityDialog({ trigger, title, description, fields, action, submitLabel = "Simpan", success = "Tersimpan", variant = "outline", size = "xs" }: {
  trigger: React.ReactNode; title: string; description?: string; fields: Field[]; action: (fd: FormData) => Promise<Result>;
  submitLabel?: string; success?: string; variant?: React.ComponentProps<typeof Button>["variant"]; size?: React.ComponentProps<typeof Button>["size"];
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={() => { setError(""); setOpen(true); }}>{trigger}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>{title}</DialogTitle>{description && <DialogDescription>{description}</DialogDescription>}</DialogHeader>
          <form className="space-y-4" action={(fd) => start(async () => {
            const r = await action(fd);
            if (r && r.error) { setError(r.error); return; }
            if (r && r.notice) toast.success(r.notice, { duration: 60000 }); else toast.success(success);
            setOpen(false);
          })}>
            {fields.map((f) => (
              <div key={f.name} className="space-y-1.5">
                {f.type === "check" ? <CheckField name={f.name} defaultChecked={f.value}>{f.label}</CheckField> : <Label htmlFor={`f-${f.name}`}>{f.label}</Label>}
                {(f.type === "text" || f.type === "number") && <Input id={`f-${f.name}`} name={f.name} type={f.type} defaultValue={f.value} required={f.required} min={f.min} max={f.max} />}
                {f.type === "date" && <DatePicker id={`f-${f.name}`} name={f.name} defaultValue={f.value ? String(f.value) : undefined} required={f.required} />}
                {f.type === "select" && <SelectField name={f.name} options={f.options} defaultValue={f.value} required={f.required} placeholder={f.placeholder} />}
                {f.type === "multi" && <MultiSearch name={f.name} options={f.options} defaultValues={f.values} placeholder={f.placeholder} />}
                {f.type === "checks" && <div className="grid grid-cols-2 gap-2">{f.options.map((o) => <CheckField key={o.value} name={f.name} value={o.value} defaultChecked={f.values?.includes(o.value)}>{o.label}</CheckField>)}</div>}
                {f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}
              </div>
            ))}
            {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
              <Button disabled={pending}>{pending ? "Menyimpan…" : submitLabel}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
