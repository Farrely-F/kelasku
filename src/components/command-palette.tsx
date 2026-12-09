"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut } from "@/components/ui/command";

export type PaletteItem = { href: string; label: string; group: "Navigasi" | "Aksi cepat"; keywords?: string };
type Hit = { group: string; label: string; hint?: string; href: string };

/** Quick actions (Ctrl/⌘+K): navigasi, aksi cepat berdasar izin, dan pencarian data. */
export function CommandPalette({ items }: { items: PaletteItem[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) { queueMicrotask(() => setHits([])); return; }
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q.trim())}`, { signal: ctl.signal }).then((r) => (r.ok ? r.json() : [])).then(setHits).catch(() => {});
    }, 200);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);

  const replayTour = () => { setOpen(false); setQ(""); window.dispatchEvent(new Event("kelasku:tour")); };
  const go = (href: string) => { setOpen(false); setQ(""); router.push(href); };
  const groups = [...new Set(hits.map((h) => h.group))];
  return (
    <>
      <Button type="button" data-tour="search" variant="outline" size="lg" className="h-10 gap-2 border-2 border-night px-3 text-muted-foreground" aria-label="Buka pencarian cepat" onClick={() => setOpen(true)}>
        <Search className="size-4" /><span className="hidden sm:inline">Cari…</span><kbd className="hidden rounded border bg-muted px-1.5 text-[11px] font-semibold md:inline">Ctrl K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ(""); }} title="Pencarian cepat" description="Cari halaman, aksi, atau data">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="Ketik halaman, aksi, atau nama…" />
          <CommandList>
            <CommandEmpty>Tidak ada hasil.</CommandEmpty>
            {groups.map((g) => (
              <CommandGroup key={g} heading={g}>
                {hits.filter((h) => h.group === g).map((h) => <CommandItem key={h.href + h.label} value={h.href + h.label} onSelect={() => go(h.href)}>{h.label}{h.hint && <CommandShortcut>{h.hint}</CommandShortcut>}</CommandItem>)}
              </CommandGroup>
            ))}
            {groups.length > 0 && <CommandSeparator />}
            {(!q.trim() || "ulangi panduan tur bantuan".includes(q.trim().toLowerCase())) && <CommandGroup heading="Bantuan"><CommandItem value="panduan" onSelect={replayTour}>Ulangi panduan penggunaan</CommandItem></CommandGroup>}
            {(["Aksi cepat", "Navigasi"] as const).map((g) => {
              const needle = q.trim().toLowerCase();
              const list = items.filter((i) => i.group === g && (!needle || `${i.label} ${i.keywords ?? ""}`.toLowerCase().includes(needle)));
              return list.length ? <CommandGroup key={g} heading={g}>{list.map((i) => <CommandItem key={i.href + i.label} value={i.href + i.label} onSelect={() => go(i.href)}>{i.label}<CommandShortcut><CornerDownLeft className="size-3" /></CommandShortcut></CommandItem>)}</CommandGroup> : null;
            })}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
