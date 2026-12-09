"use client";
import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

const b64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Daftarkan service worker, banner offline, dan (bila diizinkan) langganan Web Push. */
export function PwaBits({ vapidKey }: { vapidKey: string }) {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const on = () => setOffline(!navigator.onLine);
    on(); window.addEventListener("online", on); window.addEventListener("offline", on);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", on); };
  }, []);
  useEffect(() => {
    if (!vapidKey || !("serviceWorker" in navigator) || !("PushManager" in window) || Notification.permission !== "granted") return;
    navigator.serviceWorker.ready.then(async (reg) => {
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(vapidKey) }));
      await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub) });
    }).catch(() => {});
  }, [vapidKey]);
  return offline ? <div role="status" className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-night py-1.5 text-xs font-bold text-white"><WifiOff className="size-3.5" />Sedang offline — hanya bisa melihat</div> : null;
}

export async function enablePush() {
  if (!("Notification" in window)) return false;
  return (await Notification.requestPermission()) === "granted";
}
