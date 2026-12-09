"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { completeTourAction } from "@/actions/tour";
import type { TourStep } from "@/lib/tour";

type Rect = { top: number; left: number; width: number; height: number };
const PAD = 6, CARD_W = 340;

function findTarget(t?: string): HTMLElement | null {
  if (!t) return null;
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${t}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

/** Panduan interaktif: sorot elemen navigasi sesuai kapabilitas. Bisa dilewati; diulang lewat event `kelasku:tour`. */
export function TourGuide({ steps, autoStart }: { steps: TourStep[]; autoStart: boolean }) {
  const [i, setI] = useState<number | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (autoStart) { const t = setTimeout(() => setI(0), 600); return () => clearTimeout(t); }
  }, [autoStart]);
  useEffect(() => {
    const start = () => setI(0);
    window.addEventListener("kelasku:tour", start);
    return () => window.removeEventListener("kelasku:tour", start);
  }, []);

  const close = useCallback(() => { setI(null); void completeTourAction(); }, []);
  const measure = useCallback(() => {
    if (i === null) return;
    const el = findTarget(steps[i]?.target);
    if (!el) { setRect(null); return; }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [i, steps]);

  useLayoutEffect(() => {
    if (i === null) return;
    findTarget(steps[i]?.target)?.scrollIntoView({ block: "nearest", behavior: "instant" });
    measure(); // eslint-disable-line react-hooks/set-state-in-effect
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [i, steps, measure]);

  useEffect(() => {
    if (i === null) return;
    nextRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") setI((x) => (x === null ? x : Math.min(steps.length - 1, x + 1)));
      else if (e.key === "ArrowLeft") setI((x) => (x === null ? x : Math.max(0, x - 1)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [i, steps.length, close]);

  if (i === null || !steps[i]) return null;
  const s = steps[i], last = i === steps.length - 1;
  const vw = typeof window === "undefined" ? 1024 : window.innerWidth, vh = typeof window === "undefined" ? 768 : window.innerHeight;
  const mobile = vw < 768;
  let pos: React.CSSProperties;
  if (!rect) pos = { top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: Math.min(CARD_W, vw - 24) };
  else if (mobile) pos = { left: "50%", transform: "translateX(-50%)", width: Math.min(CARD_W, vw - 24), ...(rect.top > vh / 2 ? { top: 16 } : { bottom: 16 }) };
  else if (rect.left < 280 && rect.left + rect.width + CARD_W + 24 < vw) pos = { left: rect.left + rect.width + 16, top: Math.max(16, Math.min(rect.top, vh - 260)), width: CARD_W };
  else pos = { left: Math.max(16, Math.min(rect.left, vw - CARD_W - 16)), top: rect.top + rect.height + 16 > vh - 240 ? Math.max(16, rect.top - 230) : rect.top + rect.height + 16, width: CARD_W };

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Panduan penggunaan">
      {rect
        ? <div aria-hidden className="pointer-events-none fixed rounded-2xl outline outline-4 outline-sun transition-all duration-200" style={{ top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2, boxShadow: "0 0 0 9999px rgb(19 26 69 / .72)" }} />
        : <div aria-hidden className="fixed inset-0 bg-night/60" />}
      <div className="fixed rounded-3xl border-2 border-night bg-card p-5 shadow-[4px_4px_0_var(--night)]" style={pos}>
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Langkah {i + 1} dari {steps.length}</p>
        <h2 className="mt-1 font-display text-xl font-extrabold">{s.title}</h2>
        <p className="mt-1 text-sm">{s.body}</p>
        <div className="mt-4 flex items-center gap-1" aria-hidden>{steps.map((_, k) => <span key={k} className={`h-1.5 flex-1 rounded-full ${k <= i ? "bg-primary" : "bg-muted"}`} />)}</div>
        <div className="mt-4 flex items-center justify-between gap-2">
          {last ? <span /> : <Button type="button" variant="ghost" size="sm" onClick={close}>Lewati</Button>}
          <div className="flex gap-2">
            {i > 0 && <Button type="button" variant="outline" size="sm" onClick={() => setI(i - 1)}>Kembali</Button>}
            <Button type="button" ref={nextRef} size="sm" onClick={() => (last ? close() : setI(i + 1))}>{last ? "Mulai" : "Lanjut"}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
