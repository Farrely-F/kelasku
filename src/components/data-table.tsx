"use client";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SelectField } from "@/components/form-fields";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type Col = { key: string; header: string; sortable?: boolean; className?: string };
/** `ui[key]` = tampilan kustom (JSX dari server); nilai mentah di `row[key]` dipakai untuk cari/sort/filter. Nilai majemuk dipisah "|". */
export type Row = { id: string; ui?: Record<string, React.ReactNode>; [k: string]: unknown };
type BulkResult = { error?: string; notice?: string } | void;
/** Aksi massal untuk baris terpilih. `action` = server action yang sudah di-bind (menerima id[] dan nilai param opsional). */
export type BulkAction = {
  label: string; icon?: React.ReactNode; variant?: React.ComponentProps<typeof Button>["variant"];
  title: string; description?: string; confirmLabel?: string;
  param?: { type: "select"; label: string; options: { value: string; label: string }[] } | { type: "number"; label: string; min?: number };
  action: (ids: string[], param?: string) => Promise<BulkResult>;
};
export type Filter = { key: string; label: string; options: { value: string; label: string }[] };

const ALL = "__all";
const SIZES = ["10", "25", "50"];

export function DataTable({ columns, rows, searchKeys, filters = [], defaultSort, pageSize = 10, empty = "Tidak ada data.", toolbar, searchPlaceholder = "Cari…", bulk }: {
  columns: Col[]; rows: Row[]; searchKeys: string[]; filters?: Filter[]; defaultSort?: { key: string; dir: "asc" | "desc" };
  pageSize?: number; empty?: string; toolbar?: React.ReactNode; searchPlaceholder?: string; bulk?: BulkAction[];
}) {
  const [q, setQ] = useState("");
  const [fv, setFv] = useState<Record<string, string>>({});
  const [sort, setSort] = useState(defaultSort ?? null);
  const [size, setSize] = useState(pageSize);
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [run, setRun] = useState<BulkAction | null>(null);
  const [param, setParam] = useState("");
  const [pending, start] = useTransition();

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
  const live = useMemo(() => new Set(rows.map((r) => r.id)), [rows]);
  const picked = [...sel].filter((id) => live.has(id));
  const allOnPage = view.length > 0 && view.every((r) => sel.has(r.id));
  const someOnPage = view.some((r) => sel.has(r.id));
  const setMany = (ids: string[], on: boolean) => setSel((s) => { const n = new Set(s); ids.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; });
  const exec = () => run && start(async () => {
    const r = await run.action(picked, param || undefined);
    if (r && r.error) toast.error(r.error, { duration: 8000 });
    if (r && r.notice) toast.success(r.notice, { duration: 8000 }); else if (!r || !r.error) toast.success("Berhasil");
    if (!r || !r.error || r.notice) setSel(new Set());
    setRun(null); setParam("");
  });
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

      {bulk && picked.length > 0 && (
        <div role="region" aria-label="Aksi massal" className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-night bg-sun-l px-3 py-2">
          <span className="text-sm font-bold">{picked.length} dipilih</span>
          {allOnPage && filtered.length > view.length && picked.length < filtered.length && (
            <button type="button" className="text-sm underline" onClick={() => setMany(filtered.map((r) => r.id), true)}>Pilih semua {filtered.length} hasil</button>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {bulk.map((b) => <Button key={b.label} type="button" size="sm" variant={b.variant ?? "outline"} onClick={() => { setParam(""); setRun(b); }}>{b.icon}{b.label}</Button>)}
            <Button type="button" size="sm" variant="ghost" onClick={() => setSel(new Set())}>Batal pilih</Button>
          </div>
        </div>
      )}

      <div className="rounded-2xl border-2 border-night bg-card p-1">
        <Table>
          <TableHeader>
            <TableRow>
              {bulk && <TableHead className="w-px"><Checkbox aria-label="Pilih semua di halaman ini" checked={allOnPage} indeterminate={!allOnPage && someOnPage} onCheckedChange={(v) => setMany(view.map((r) => r.id), !!v)} /></TableHead>}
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
              <TableRow key={r.id} data-state={sel.has(r.id) ? "selected" : undefined}>
                {bulk && <TableCell className="w-px"><Checkbox aria-label={`Pilih ${String(r[searchKeys[0]] ?? r.id)}`} checked={sel.has(r.id)} onCheckedChange={(v) => setMany([r.id], !!v)} /></TableCell>}
                {columns.map((c) => <TableCell key={c.key} className={cn(c.className)}>{r.ui?.[c.key] ?? String(r[c.key] ?? "—")}</TableCell>)}
              </TableRow>
            ))}
            {view.length === 0 && <TableRow><TableCell colSpan={columns.length + (bulk ? 1 : 0)} className="py-8 text-center text-muted-foreground">{rows.length ? "Tidak ada hasil untuk filter ini." : empty}</TableCell></TableRow>}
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

      <Dialog open={!!run} onOpenChange={(o) => { if (!o) { setRun(null); setParam(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{run?.title}</DialogTitle>
            <DialogDescription>{run?.description ?? `Berlaku untuk ${picked.length} data terpilih.`}</DialogDescription>
          </DialogHeader>
          {run?.param && (
            <div className="space-y-1.5">
              <label className="text-sm font-semibold" htmlFor="bulk-param">{run.param.label}</label>
              {run.param.type === "select"
                ? <SelectField options={run.param.options} placeholder="Pilih…" onValueChange={setParam} />
                : <Input id="bulk-param" type="number" min={run.param.min} value={param} onChange={(e) => setParam(e.target.value)} />}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setRun(null); setParam(""); }}>Batal</Button>
            <Button type="button" variant={run?.variant === "rose" ? "rose" : "default"} disabled={pending || (!!run?.param && !param)} onClick={exec}>{pending ? "Memproses…" : (run?.confirmLabel ?? `Terapkan ke ${picked.length} data`)}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
