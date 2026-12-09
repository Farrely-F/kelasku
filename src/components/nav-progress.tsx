"use client";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Bilah progres tipis di atas layar: mulai saat tautan internal diklik, selesai saat rute berganti. */
export function NavProgress() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const [state, setState] = useState<"idle" | "run" | "done">("idle");

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
      setState("run");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // Ganti rute → selesai. Dijadwalkan lewat timer agar tidak setState sinkron di dalam effect.
  useEffect(() => {
    const t1 = setTimeout(() => setState((s) => (s === "run" ? "done" : s)), 0);
    const t2 = setTimeout(() => setState("idle"), 400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [path, search]);

  if (state === "idle") return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-1">
      <div className={state === "run" ? "h-full bg-rose shadow-[0_0_8px_var(--rose)] transition-[width] duration-[8000ms] ease-out w-[85%]" : "h-full w-full bg-rose opacity-0 transition-all duration-300"} />
    </div>
  );
}
