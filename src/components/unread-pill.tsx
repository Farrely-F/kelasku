"use client";
import { Suspense, use } from "react";

function Pill({ p, className }: { p: Promise<number>; className: string }) {
  const n = use(p);
  return n > 0 ? <span className={className}>{n}</span> : null;
}

/** Lencana notifikasi yang tidak memblokir render shell: query hitung di-stream belakangan. */
export function UnreadPill({ p, className }: { p: Promise<number>; className: string }) {
  return <Suspense fallback={null}><Pill p={p} className={className} /></Suspense>;
}
