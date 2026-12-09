"use client";
import { useState } from "react";
import { CalendarIcon } from "lucide-react";
import { id as idLocale } from "react-day-picker/locale";
import { buttonVariants } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export const toKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fromKey = (k?: string | null) => { if (!k) return undefined; const [y, m, d] = k.split("-").map(Number); return y ? new Date(y, m - 1, d) : undefined; };
const fmt = (d: Date) => d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "long", year: "numeric" });

/** Date picker shadcn (Popover + Calendar). Nilai berformat YYYY-MM-DD; ikut terkirim di <form> lewat `name`. */
export function DatePicker({ name, value, defaultValue, onChange, placeholder = "Pilih tanggal", required, className, id }: {
  name?: string; value?: string; defaultValue?: string; onChange?: (key: string) => void; placeholder?: string; required?: boolean; className?: string; id?: string;
}) {
  const [inner, setInner] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const key = value ?? inner;
  const date = fromKey(key);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {name && <input type="hidden" name={name} value={key} required={required} />}
      <PopoverTrigger id={id} className={cn(buttonVariants({ variant: "outline" }), "w-full min-w-40 justify-start gap-2 border-input font-normal", !date && "text-muted-foreground", className)}>
        <CalendarIcon className="size-4" />{date ? fmt(date) : placeholder}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" locale={idLocale} weekStartsOn={1} captionLayout="dropdown" startMonth={new Date(2020, 0)} endMonth={new Date(2040, 11)}
          selected={date} defaultMonth={date} onSelect={(d) => { if (!d) return; const k = toKey(d); setInner(k); onChange?.(k); setOpen(false); }} />
      </PopoverContent>
    </Popover>
  );
}
