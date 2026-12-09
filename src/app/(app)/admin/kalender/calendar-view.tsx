"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { id as idLocale } from "react-day-picker/locale";
import { removeHolidayAction, upsertHolidayAction } from "@/actions/admin";
import { DatePicker, fromKey, toKey } from "@/components/date-picker";
import { SelectField } from "@/components/form-fields";
import { Button, buttonVariants } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type Kind = "libur" | "kegiatan";
type Ev = { id: string; date: string; endDate: string | null; name: string; kind: Kind };
type Draft = { id?: string; date: string; endDate: string; name: string; kind: Kind };
type Props = { events: Ev[]; term: { name: string; start: string; end: string } | null; schoolDays: number[]; todayKey: string };

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DOW = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const key = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const KIND = { libur: "bg-rose text-night hover:bg-rose/80", kegiatan: "bg-sun text-night hover:bg-sun/80" } as const;
const days = (a: string, b: string) => Math.round((fromKey(b)!.getTime() - fromKey(a)!.getTime()) / 86400000) + 1;

export function CalendarView({ events, term, schoolDays, todayKey }: Props) {
  const [ty, tm] = todayKey.split("-").map(Number);
  const [ym, setYm] = useState({ y: ty, m: tm - 1 });
  const [edit, setEdit] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [jumpOpen, setJumpOpen] = useState(false);
  const [pending, start] = useTransition();
  // seret-pilih rentang tanggal (mouse/pen); sentuhan = ketuk satu hari
  const [drag, setDrag] = useState<{ a: string; b: string } | null>(null);
  const dragRef = useRef<{ a: string; b: string } | null>(null);
  const openDraft = (d: Draft) => { setError(""); setEdit(d); };

  const cells = useMemo(() => {
    const lead = (new Date(ym.y, ym.m, 1).getDay() + 6) % 7;
    const n = new Date(ym.y, ym.m + 1, 0).getDate();
    return Array.from({ length: Math.ceil((lead + n) / 7) * 7 }, (_, i) => {
      const d = i - lead + 1;
      return d < 1 || d > n ? null : { d, k: key(ym.y, ym.m, d), dow: new Date(ym.y, ym.m, d).getDay(), col: i % 7 };
    });
  }, [ym]);

  const byDate = useMemo(() => {
    const m = new Map<string, Ev[]>();
    for (const e of events) {
      const end = e.endDate ?? e.date;
      for (let d = fromKey(e.date)!, i = 0; toKey(d) <= end && i < 400; d.setDate(d.getDate() + 1), i++) {
        const k = toKey(d); m.set(k, [...(m.get(k) ?? []), e]);
      }
    }
    return m;
  }, [events]);

  const range = drag ? (drag.a <= drag.b ? [drag.a, drag.b] : [drag.b, drag.a]) : null;

  useEffect(() => {
    const up = () => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null; setDrag(null);
      if (d.a !== d.b) { const [s, e] = d.a <= d.b ? [d.a, d.b] : [d.b, d.a]; openDraft({ date: s, endDate: e, name: "", kind: "libur" }); }
    };
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, []);

  const go = (n: number) => setYm(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const save = () => edit && start(async () => {
    const r = await upsertHolidayAction({ id: edit.id, date: edit.date, endDate: edit.endDate, name: edit.name, kind: edit.kind });
    if (r.error) setError(r.error); else setEdit(null);
  });
  const remove = () => edit?.id && start(async () => { await removeHolidayAction(edit.id!); setEdit(null); });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setYm({ y: ty, m: tm - 1 })}>Hari ini</Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Bulan sebelumnya" onClick={() => go(-1)}><ChevronLeft /></Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Bulan berikutnya" onClick={() => go(1)}><ChevronRight /></Button>
        <Popover open={jumpOpen} onOpenChange={setJumpOpen}>
          <PopoverTrigger className={cn(buttonVariants({ variant: "ghost" }), "font-display h-auto px-2 text-2xl font-extrabold")} aria-label="Pilih bulan atau tanggal">{MONTHS[ym.m]} {ym.y}<ChevronDown className="size-5" /></PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar mode="single" locale={idLocale} weekStartsOn={1} captionLayout="dropdown" startMonth={new Date(2020, 0)} endMonth={new Date(2040, 11)}
              month={new Date(ym.y, ym.m, 1)} onMonthChange={(d) => setYm({ y: d.getFullYear(), m: d.getMonth() })} selected={fromKey(todayKey)}
              onSelect={(d) => { if (d) setYm({ y: d.getFullYear(), m: d.getMonth() }); setJumpOpen(false); }} />
          </PopoverContent>
        </Popover>
        <Button type="button" variant="sun" size="sm" className="ml-auto" onClick={() => openDraft({ date: todayKey, endDate: todayKey, name: "", kind: "libur" })}><Plus />Tambah</Button>
      </div>

      <div className="overflow-hidden rounded-2xl border-2 border-night bg-card select-none">
        <div className="grid grid-cols-7 border-b-2 border-night bg-muted text-center text-xs font-bold">{DOW.map((d) => <div key={d} className="py-1.5">{d}</div>)}</div>
        <div className="grid grid-cols-7"
          onPointerMove={(e) => {
            if (!dragRef.current) return;
            const k = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-date]")?.dataset.date;
            if (k && k !== dragRef.current.b) { dragRef.current = { ...dragRef.current, b: k }; setDrag(dragRef.current); }
          }}>
          {cells.map((c, i) => {
            if (!c) return <div key={i} className="min-h-20 border-b border-r bg-muted/40 md:min-h-24" />;
            const evs = byDate.get(c.k) ?? [];
            const off = !schoolDays.includes(c.dow);
            const inSel = range && c.k >= range[0] && c.k <= range[1];
            const marks = [term?.start === c.k && "Awal semester", term?.end === c.k && "Akhir semester"].filter(Boolean) as string[];
            const outTerm = term && (c.k < term.start || c.k > term.end);
            return (
              <div key={i} data-date={c.k} role="button" tabIndex={0} aria-label={`Tanggal ${c.d} ${MONTHS[ym.m]}`}
                onPointerDown={(e) => { if (e.button === 0 && e.pointerType !== "touch") { dragRef.current = { a: c.k, b: c.k }; setDrag({ a: c.k, b: c.k }); } }}
                onClick={() => openDraft({ date: c.k, endDate: c.k, name: "", kind: "libur" })}
                onKeyDown={(e) => e.key === "Enter" && openDraft({ date: c.k, endDate: c.k, name: "", kind: "libur" })}
                className={cn("min-h-20 cursor-pointer space-y-1 border-b border-r p-1 text-left transition-colors md:min-h-24", off && "bg-muted/60", outTerm && "opacity-60", inSel ? "bg-primary/15 ring-2 ring-inset ring-primary" : "hover:bg-accent/60 focus-visible:bg-accent")}>
                <span className={cn("grid size-6 place-items-center rounded-full text-xs font-bold", c.k === todayKey && "bg-primary text-primary-foreground")}>{c.d}</span>
                {marks.map((m) => <div key={m} className="truncate rounded bg-mint px-1 text-[10px] font-bold text-night">{m}</div>)}
                {evs.map((h) => {
                  const first = c.k === h.date || c.col === 0 || c.d === 1;
                  return (
                    <button key={h.id} type="button" title={h.name} onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => { e.stopPropagation(); openDraft({ id: h.id, date: h.date, endDate: h.endDate ?? h.date, name: h.name, kind: h.kind }); }}
                      className={cn("block h-4 w-full truncate px-1 text-left text-[10px] font-bold", KIND[h.kind], c.k === h.date ? "rounded-l" : "", c.k === (h.endDate ?? h.date) ? "rounded-r" : "")}>
                      {first ? h.name : " "}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Seret di beberapa tanggal untuk memilih rentang, atau klik satu tanggal. Klik label untuk mengubah/menghapus. <span className="rounded bg-rose px-1 font-bold text-night">Libur</span> membuat hari itu bukan hari sekolah; <span className="rounded bg-sun px-1 font-bold text-night">Kegiatan</span> hanya penanda. Kolom abu-abu = bukan hari sekolah.</p>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{edit?.id ? "Ubah acara" : "Tambah acara"}</DialogTitle>
            {edit && edit.endDate > edit.date && <DialogDescription>{days(edit.date, edit.endDate)} hari berturut-turut</DialogDescription>}
          </DialogHeader>
          {edit && (
            <div className="space-y-3">
              <div className="space-y-1.5"><Label htmlFor="e-name">Nama</Label><Input id="e-name" autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="mis. Libur Natal / Ujian Akhir" onKeyDown={(e) => e.key === "Enter" && save()} /></div>
              <div className="space-y-1.5"><Label>Jenis</Label>
                <SelectField key={edit.kind} defaultValue={edit.kind} onValueChange={(v) => setEdit((x) => x && { ...x, kind: v as Kind })} options={[{ value: "libur", label: "Libur (bukan hari sekolah)" }, { value: "kegiatan", label: "Kegiatan (penanda saja)" }]} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label htmlFor="e-start">Mulai</Label><DatePicker id="e-start" value={edit.date} onChange={(k) => setEdit((x) => x && { ...x, date: k, endDate: x.endDate < k ? k : x.endDate })} /></div>
                <div className="space-y-1.5"><Label htmlFor="e-end">Selesai</Label><DatePicker id="e-end" value={edit.endDate} onChange={(k) => setEdit((x) => x && { ...x, endDate: k < x.date ? x.date : k })} /></div>
              </div>
              {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
            </div>
          )}
          <DialogFooter>
            {edit?.id && <Button type="button" variant="destructive" className="mr-auto" disabled={pending} onClick={remove}>Hapus</Button>}
            <Button type="button" variant="outline" onClick={() => setEdit(null)}>Batal</Button>
            <Button type="button" disabled={pending || !edit?.name.trim()} onClick={save}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
