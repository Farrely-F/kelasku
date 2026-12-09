"use client";
import { useActionState, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { createReportAction } from "@/actions/reports";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/form-fields";
import { cn } from "@/lib/utils";

type Opt = { id: string; name: string };

// Kompres di klien ±1280px JPEG
async function compress(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b!), "image/jpeg", 0.78));
}

export function ReportForm({ locations, categories, defaultLocation }: { locations: Opt[]; categories: (Opt & { other: boolean })[]; defaultLocation?: string }) {
  const [state, action, pending] = useActionState(createReportAction, undefined);
  const [cat, setCat] = useState("");
  const [photos, setPhotos] = useState<{ key: string; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [uerr, setUerr] = useState("");
  const isOther = categories.find((c) => c.id === cat)?.other;

  async function addPhoto(f?: File) {
    if (!f) return;
    setBusy(true); setUerr("");
    try {
      const blob = await compress(f);
      const fd = new FormData(); fd.set("file", blob, "p.jpg");
      const r = await fetch("/api/upload", { method: "POST", body: fd });
      if (!r.ok) throw new Error();
      const { key } = await r.json();
      setPhotos((p) => [...p, { key, url: URL.createObjectURL(blob) }]);
    } catch { setUerr("Foto gagal diunggah"); }
    setBusy(false);
  }

  return (
    <form action={action} className="space-y-5">
      <div className="space-y-1.5">
        <Label htmlFor="locationId">Lokasi</Label>
        <SelectField name="locationId" defaultValue={defaultLocation} required placeholder="Pilih ruang…" options={locations.map((l) => ({ value: l.id, label: l.name }))} />
      </div>
      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-sm font-medium">Apa yang bermasalah?</legend>
        <input type="hidden" name="categoryId" value={cat} />
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <Button type="button" key={c.id} onClick={() => setCat(c.id)} aria-pressed={cat === c.id} variant={cat === c.id ? "sun" : "outline"}
              className={cn("border-2 border-night", cat === c.id && "shadow-[2px_2px_0_var(--night)]")}>{c.name}</Button>
          ))}
        </div>
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="description">Ceritakan singkat {isOther && <span className="text-destructive">(wajib)</span>}</Label>
        <Textarea id="description" name="description" rows={3} maxLength={1000} placeholder="Mis. lampu belakang mati sejak Senin" required={isOther} />
      </div>
      <div className="space-y-2">
        <Label>Foto (maks. 3)</Label>
        <input type="hidden" name="photos" value={JSON.stringify(photos.map((p) => p.key))} />
        <div className="flex gap-2">
          {photos.map((p, i) => (
            <div key={p.key} className="relative size-20 overflow-hidden rounded-lg border-2 border-night bg-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={`Foto ${i + 1}`} className="size-full object-cover" />
              <Button type="button" aria-label="Hapus foto" size="icon-xs" onClick={() => setPhotos((x) => x.filter((_, j) => j !== i))} className="absolute right-0.5 top-0.5 bg-night text-white hover:bg-night/80"><X /></Button>
            </div>
          ))}
          {photos.length < 3 && (
            <label className="grid size-20 cursor-pointer place-items-center rounded-lg border-2 border-dashed border-night text-muted-foreground">
              <ImagePlus className="size-6" /><span className="sr-only">Tambah foto</span>
              <input type="file" accept="image/*" capture="environment" hidden disabled={busy} onChange={(e) => { addPhoto(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          )}
        </div>
        {(uerr || busy) && <p className="text-sm text-muted-foreground">{busy ? "Mengunggah…" : uerr}</p>}
      </div>
      {state?.error && <p role="alert" className="text-sm font-medium text-destructive">{state.error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending || busy || !cat}>{pending ? "Mengirim…" : "Kirim laporan"}</Button>
    </form>
  );
}
