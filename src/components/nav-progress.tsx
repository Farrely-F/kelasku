"use client";
import { useEffect, useState } from "react";

declare global { interface Window { __kelaskuSilent?: boolean } }

/**
 * Bilah progres di atas layar untuk SEMUA navigasi & aksi server, bukan hanya klik <a>:
 * memantau fetch Next (RSC / Server Action) yang sedang berjalan sampai badan respons selesai.
 * Prefetch dan refresh senyap (PollRefresh, `window.__kelaskuSilent`) diabaikan.
 */
export function NavProgress() {
  const [state, setState] = useState<"idle" | "run" | "done">("idle");

  useEffect(() => {
    let n = 0, show: ReturnType<typeof setTimeout> | undefined, hide: ReturnType<typeof setTimeout> | undefined;
    const start = () => { if (n++ === 0) { clearTimeout(hide); show = setTimeout(() => setState("run"), 120); } };
    const end = () => { if (--n <= 0) { n = 0; clearTimeout(show); setState((s) => (s === "run" ? "done" : s)); hide = setTimeout(() => setState("idle"), 350); } };
    const orig = window.fetch;
    window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
      const h = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      const tracked = (h.has("rsc") || h.has("next-action")) && !h.has("next-router-prefetch") && !window.__kelaskuSilent;
      if (!tracked) return orig.call(this, input, init);
      start();
      let finished = false; const finish = () => { if (!finished) { finished = true; end(); } };
      return orig.call(this, input, init).then((res) => { res.clone().arrayBuffer().then(finish, finish); return res; }, (e) => { finish(); throw e; });
    };
    return () => { window.fetch = orig; clearTimeout(show); clearTimeout(hide); };
  }, []);

  if (state === "idle") return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-1">
      <div className={state === "run" ? "h-full w-[85%] bg-rose shadow-[0_0_8px_var(--rose)] transition-[width] duration-[8000ms] ease-out" : "h-full w-full bg-rose opacity-0 transition-all duration-300"} />
    </div>
  );
}
