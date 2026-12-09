"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Ambil kode dari URL ".../q/KODE" atau teks kode polos.
const extract = (s: string) => (s.match(/\/q\/([A-Za-z0-9]+)/)?.[1] ?? s.trim()).toUpperCase();

export function Scanner() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState("");
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    let stream: MediaStream | undefined, stop = false;
    const BD = (window as unknown as { BarcodeDetector?: new (o: object) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!BD) { queueMicrotask(() => setSupported(false)); return; }
    const det = new BD({ formats: ["qr_code"] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(async (s) => {
      stream = s;
      if (!video.current) return;
      video.current.srcObject = s;
      await video.current.play();
      const loop = async () => {
        if (stop || !video.current) return;
        try {
          const [hit] = await det.detect(video.current);
          if (hit) { router.push(`/q/${extract(hit.rawValue)}`); return; }
        } catch {}
        setTimeout(loop, 250);
      };
      loop();
    }).catch(() => setErr("Kamera tidak bisa diakses. Ketik kode di bawah."));
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [router]);

  return (
    <div className="space-y-4">
      <div className="relative aspect-square overflow-hidden rounded-3xl border-2 border-night bg-night">
        {supported ? <video ref={video} playsInline muted className="size-full object-cover" /> : <p className="grid size-full place-items-center p-6 text-center text-white/80">Browser ini belum bisa memindai QR. Pakai kamera bawaan HP atau ketik kode.</p>}
        <div className="pointer-events-none absolute inset-8 rounded-2xl border-4 border-sun" />
      </div>
      {err && <p role="alert" className="text-sm font-medium text-destructive">{err}</p>}
      <form onSubmit={(e) => { e.preventDefault(); const c = extract(String(new FormData(e.currentTarget).get("code"))); if (c) router.push(`/q/${c}`); }} className="flex gap-2">
        <Input name="code" placeholder="Ketik kode, mis. K7M2PQ" autoCapitalize="characters" className="uppercase" />
        <Button type="submit">Buka</Button>
      </form>
    </div>
  );
}
