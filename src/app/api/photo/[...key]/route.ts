import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { reportPhotos, reports, reportSupporters } from "@/db/schema";
import { getUser, hasPerm } from "@/lib/session";
import { storage } from "@/lib/storage";

export async function GET(_: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const user = await getUser();
  if (!user) return new NextResponse(null, { status: 401 });
  const key = (await params).key.join("/");
  const [p] = await db.select({ reportId: reportPhotos.reportId, reporterId: reports.reporterId })
    .from(reportPhotos).innerJoin(reports, eq(reports.id, reportPhotos.reportId)).where(eq(reportPhotos.storageKey, key));
  if (!p) return new NextResponse(null, { status: 404 });
  let ok = p.reporterId === user.id || hasPerm(user, "report.view_all");
  if (!ok) {
    const [s] = await db.select().from(reportSupporters).where(and(eq(reportSupporters.reportId, p.reportId), eq(reportSupporters.userId, user.id)));
    ok = !!s;
  }
  if (!ok) return new NextResponse(null, { status: 403 });
  const url = await storage.presignGet(key);
  if (url) return NextResponse.redirect(url);
  return new NextResponse(new Uint8Array(await storage.read(key)), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=300" } });
}
