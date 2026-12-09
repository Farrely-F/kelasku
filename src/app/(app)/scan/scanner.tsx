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
    type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
    const BD = (window as unknown as { BarcodeDetector?: new (o: object) => Detector }).BarcodeDetector;
    const native = BD ? new BD({ formats: ["qr_code"] }) : null;
    if (!navigator.mediaDevices?.getUserMedia) { queueMicrotask(() => setSupported(false)); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }).then(async (s) => {
      stream = s;
      const v = video.current;
      if (!v) return;
      v.srcObject = s;
      await v.play();
      // iOS Safari tidak punya BarcodeDetector → decode frame lewat canvas + jsQR (dimuat hanya bila perlu).
      const jsQR = native ? null : (await import("jsqr")).default;
      const cv = document.createElement("canvas"), ctx = cv.getContext("2d", { willReadFrequently: true });
      const read = async (): Promise<string | null> => {
        if (native) return (await native.detect(v))[0]?.rawValue ?? null;
        if (!ctx || !jsQR || !v.videoWidth) return null;
        const w = Math.min(640, v.videoWidth), h = Math.round((w * v.videoHeight) / v.videoWidth);
        cv.width = w; cv.height = h; ctx.drawImage(v, 0, 0, w, h);
        return jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" })?.data ?? null;
      };
      const loop = async () => {
        if (stop) return;
        try { const val = await read(); if (val) { router.push(`/q/${extract(val)}`); return; } } catch {}
        setTimeout(loop, 200);
      };
      loop();
    }).catch(() => setErr("Kamera tidak bisa diakses. Izinkan kamera di pengaturan browser, atau ketik kode di bawah."));
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [router]);

  return (
    <div className="space-y-4">
      <div className="relative aspect-square overflow-hidden rounded-3xl border-2 border-night bg-night">
        {supported ? <video ref={video} playsInline muted className="size-full object-cover" /> : <p className="grid size-full place-items-center p-6 text-center text-white/80">Kamera tidak tersedia di browser ini (butuh HTTPS). Pakai kamera bawaan HP atau ketik kode.</p>}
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
