"use client";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { SearchSelect } from "@/components/search-select";

export type Option = { value: string; label: string };

/** Select shadcn yang ikut terkirim di <form action> lewat `name`. */
export function SelectField({ name, options, defaultValue, placeholder = "Pilih…", required, className, onValueChange }: {
  name?: string; options: Option[]; defaultValue?: string; placeholder?: string; required?: boolean; className?: string; onValueChange?: (v: string) => void;
}) {
  if (options.length > 5) return <SearchSelect name={name} options={options} defaultValue={defaultValue} placeholder={placeholder} required={required} className={className} onValueChange={onValueChange} />;
  return (
    <Select name={name} items={options} defaultValue={defaultValue || null} required={required} onValueChange={(v) => onValueChange?.(String(v ?? ""))}>
      <SelectTrigger className={cn("w-full min-w-32", className)}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
    </Select>
  );
}

/** Checkbox shadcn + label, terkirim lewat `name`/`value`. */
export function CheckField({ name, value, defaultChecked, children, className, disabled }: {
  name: string; value?: string; defaultChecked?: boolean; children: React.ReactNode; className?: string; disabled?: boolean;
}) {
  return (
    <label className={cn("flex cursor-pointer items-center gap-2 text-sm", className)}>
      <Checkbox name={name} value={value} defaultChecked={defaultChecked} disabled={disabled} />{children}
    </label>
  );
}
