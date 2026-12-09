"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Polling ringan: refresh data server tiap N detik saat tab aktif + saat kembali fokus (PRD §3). */
export function PollRefresh({ seconds = 20 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      window.__kelaskuSilent = true; // refresh latar belakang: jangan tampilkan bilah progres
      router.refresh();
      setTimeout(() => { window.__kelaskuSilent = false; }, 3000);
    };
    const t = setInterval(tick, seconds * 1000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [router, seconds]);
  return null;
}
