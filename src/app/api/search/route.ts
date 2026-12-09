import { NextResponse } from "next/server";
import { and, desc, eq, like, or } from "drizzle-orm";
import { db } from "@/db";
import { locations, reports, users } from "@/db/schema";
import { getUser, hasPerm } from "@/lib/session";

export type Hit = { group: string; label: string; hint?: string; href: string };

/** Pencarian cepat untuk command palette. Hasil mengikuti izin pengguna. */
export async function GET(req: Request) {
  const u = await getUser();
  if (!u) return NextResponse.json([], { status: 401 });
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 60) ?? "";
  if (q.length < 2) return NextResponse.json([]);
  const pat = `%${q.replace(/[%_]/g, "")}%`;
  const hits: Hit[] = [];
  const locs = await db.select().from(locations).where(and(eq(locations.schoolId, u.schoolId), like(locations.name, pat))).limit(5);
  hits.push(...locs.map((l) => ({ group: "Lokasi", label: l.name, hint: l.kind, href: `/lokasi/${l.id}` })));
  if (hasPerm(u, "user.manage")) {
    const us = await db.select({ id: users.id, name: users.name, username: users.username }).from(users).where(and(eq(users.schoolId, u.schoolId), or(like(users.name, pat), like(users.username, pat)))).limit(5);
    hits.push(...us.map((x) => ({ group: "Pengguna", label: x.name, hint: x.username ?? undefined, href: `/profil/${x.id}` })));
  }
  const rp = await db.select({ id: reports.id, d: reports.description, st: reports.status, loc: locations.name }).from(reports).innerJoin(locations, eq(locations.id, reports.locationId))
    .where(and(eq(reports.schoolId, u.schoolId), hasPerm(u, "report.validate") ? undefined : eq(reports.reporterId, u.id), or(like(reports.description, pat), like(locations.name, pat)))).orderBy(desc(reports.createdAt)).limit(5);
  hits.push(...rp.map((r) => ({ group: "Laporan", label: r.d.slice(0, 60) || r.loc, hint: `${r.loc} · ${r.st}`, href: `/laporan/${r.id}` })));
  return NextResponse.json(hits);
}
