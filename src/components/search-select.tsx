"use client";
import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";

export type Option = { value: string; label: string };
const trig = "flex h-9 w-full min-w-32 items-center justify-between gap-2 rounded-xl border border-input bg-transparent px-3 text-left text-sm";

/** Select yang bisa dicari (Popover + Command). Terkirim lewat <input name>. */
export function SearchSelect({ name, options, defaultValue, placeholder = "Pilih…", required, className, onValueChange }: {
  name?: string; options: Option[]; defaultValue?: string; placeholder?: string; required?: boolean; className?: string; onValueChange?: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState(defaultValue ?? "");
  const cur = options.find((o) => o.value === val);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<button type="button" role="combobox" aria-expanded={open} className={cn(trig, className)} />}>
        <span className={cn("truncate", !cur && "text-muted-foreground")}>{cur?.label ?? placeholder}</span>
        <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) min-w-56 p-0">
        <Command>
          <CommandInput placeholder="Cari…" />
          <CommandList>
            <CommandEmpty>Tidak ditemukan.</CommandEmpty>
            {options.map((o) => (
              <CommandItem key={o.value} value={o.label} onSelect={() => { setVal(o.value); setOpen(false); onValueChange?.(o.value); }}>
                {o.label}{o.value === val && <Check className="ml-auto size-4" />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
      {name && <input type="text" name={name} value={val} required={required} onChange={() => {}} tabIndex={-1} aria-hidden className="pointer-events-none absolute h-0 w-0 opacity-0" />}
    </Popover>
  );
}

/** Pilih banyak (dengan pencarian). Tiap pilihan terkirim sebagai <input name>. */
export function MultiSearch({ name, options, defaultValues = [], placeholder = "Pilih…" }: { name: string; options: Option[]; defaultValues?: string[]; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(() => new Set(defaultValues));
  const toggle = (v: string) => setSel((s) => { const n = new Set(s); if (n.has(v)) n.delete(v); else n.add(v); return n; });
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<button type="button" role="combobox" aria-expanded={open} className={trig} />}>
        <span className={cn("truncate", !sel.size && "text-muted-foreground")}>{sel.size ? `${sel.size} dipilih` : placeholder}</span>
        <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) min-w-64 p-0">
        <Command>
          <CommandInput placeholder="Cari…" />
          <CommandList className="max-h-64">
            <CommandEmpty>Tidak ditemukan.</CommandEmpty>
            {options.map((o) => (
              <CommandItem key={o.value} value={o.label} data-checked={sel.has(o.value)} onSelect={() => toggle(o.value)}>
                {o.label}{sel.has(o.value) && <Check className="ml-auto size-4" />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
      {[...sel].map((v) => <input key={v} type="hidden" name={name} value={v} />)}
    </Popover>
  );
}
