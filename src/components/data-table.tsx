"use client";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type Col = { key: string; header: string; sortable?: boolean; className?: string };
/** `ui[key]` = tampilan kustom (JSX dari server); nilai mentah di `row[key]` dipakai untuk cari/sort/filter. Nilai majemuk dipisah "|". */
export type Row = { id: string; ui?: Record<string, React.ReactNode>; [k: string]: unknown };
export type Filter = { key: string; label: string; options: { value: string; label: string }[] };

const ALL = "__all";
const SIZES = ["10", "25", "50"];

export function DataTable({ columns, rows, searchKeys, filters = [], defaultSort, pageSize = 10, empty = "Tidak ada data.", toolbar, searchPlaceholder = "Cari…" }: {
  columns: Col[]; rows: Row[]; searchKeys: string[]; filters?: Filter[]; defaultSort?: { key: string; dir: "asc" | "desc" };
  pageSize?: number; empty?: string; toolbar?: React.ReactNode; searchPlaceholder?: string;
}) {
  const [q, setQ] = useState("");
  const [fv, setFv] = useState<Record<string, string>>({});
  const [sort, setSort] = useState(defaultSort ?? null);
  const [size, setSize] = useState(pageSize);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let out = rows.filter((r) =>
      (!needle || searchKeys.some((k) => String(r[k] ?? "").toLowerCase().includes(needle))) &&
      filters.every((f) => !fv[f.key] || fv[f.key] === ALL || String(r[f.key] ?? "").split("|").includes(fv[f.key])));
    if (sort) {
      const dir = sort.dir === "asc" ? 1 : -1;
      out = [...out].sort((a, b) => {
        const x = a[sort.key], y = b[sort.key];
        return (typeof x === "number" && typeof y === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? ""), "id", { numeric: true })) * dir;
      });
    }
    return out;
  }, [rows, q, fv, sort, searchKeys, filters]);

  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const cur = Math.min(page, pages);
  const view = filtered.slice((cur - 1) * size, cur * size);
  const toggle = (key: string) => setSort((s) => (s?.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : null));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1 md:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={searchPlaceholder} className="pl-8" aria-label="Cari" />
        </div>
        {filters.map((f) => (
          <Select key={f.key} value={fv[f.key] ?? ALL} items={[{ value: ALL, label: `Semua ${f.label}` }, ...f.options]} onValueChange={(v) => { setFv((s) => ({ ...s, [f.key]: String(v) })); setPage(1); }}>
            <SelectTrigger className="min-w-36" aria-label={f.label}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Semua {f.label}</SelectItem>
              {f.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        ))}
        {toolbar && <div className="ml-auto flex items-center gap-2">{toolbar}</div>}
      </div>

      <div className="rounded-2xl border-2 border-night bg-card p-1">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c.key} className={c.className} aria-sort={sort?.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}>
                  {c.sortable ? (
                    <button type="button" onClick={() => toggle(c.key)} className="-ml-1 flex items-center gap-1 rounded px-1 font-bold hover:bg-muted">
                      {c.header}
                      {sort?.key === c.key ? (sort.dir === "asc" ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />) : <ChevronsUpDown className="size-3.5 opacity-40" />}
                    </button>
                  ) : c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {view.map((r) => (
              <TableRow key={r.id}>
                {columns.map((c) => <TableCell key={c.key} className={cn(c.className)}>{r.ui?.[c.key] ?? String(r[c.key] ?? "—")}</TableCell>)}
              </TableRow>
            ))}
            {view.length === 0 && <TableRow><TableCell colSpan={columns.length} className="py-8 text-center text-muted-foreground">{rows.length ? "Tidak ada hasil untuk filter ini." : empty}</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{filtered.length === 0 ? "0 data" : `${(cur - 1) * size + 1}–${Math.min(cur * size, filtered.length)} dari ${filtered.length}`}</span>
        <div className="flex items-center gap-2">
          <Select value={String(size)} items={SIZES.map((s) => ({ value: s, label: `${s} / hal.` }))} onValueChange={(v) => { setSize(Number(v)); setPage(1); }}>
            <SelectTrigger size="sm" className="w-28" aria-label="Baris per halaman"><SelectValue /></SelectTrigger>
            <SelectContent>{SIZES.map((s) => <SelectItem key={s} value={s}>{s} / hal.</SelectItem>)}</SelectContent>
          </Select>
          <Button type="button" variant="outline" size="icon-sm" aria-label="Halaman sebelumnya" disabled={cur <= 1} onClick={() => setPage(cur - 1)}><ChevronLeft /></Button>
          <span className="min-w-14 text-center font-semibold text-foreground">{cur} / {pages}</span>
          <Button type="button" variant="outline" size="icon-sm" aria-label="Halaman berikutnya" disabled={cur >= pages} onClick={() => setPage(cur + 1)}><ChevronRight /></Button>
        </div>
      </div>
    </div>
  );
}
