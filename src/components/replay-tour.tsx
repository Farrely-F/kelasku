"use client";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ReplayTour() {
  return <Button type="button" variant="outline" onClick={() => window.dispatchEvent(new Event("kelasku:tour"))}><Compass />Ulangi panduan</Button>;
}
