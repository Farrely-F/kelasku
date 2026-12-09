"use client";
import { useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { enablePush } from "@/components/pwa-bits";

export function PushToggle({ vapidKey }: { vapidKey: string }) {
  const [state, setState] = useState<"idle" | "ok" | "no">("idle");
  if (!vapidKey) return null;
  return (
    <Button type="button" variant="outline" className="w-full border-2 border-night" onClick={async () => { setState((await enablePush()) ? "ok" : "no"); location.reload(); }} >
      <Bell className="size-4" />{state === "no" ? "Izin ditolak di browser" : "Aktifkan notifikasi HP"}
      <span className="sr-only">iOS: install dulu ke Home Screen</span>
    </Button>
  );
}
