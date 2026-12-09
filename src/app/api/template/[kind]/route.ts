import { NextResponse } from "next/server";
import { getUser, hasPerm } from "@/lib/session";

const TEMPLATES: Record<string, { file: string; body: string }> = {
  siswa: { file: "template-impor-siswa.csv", body: "nama,nis,kelas\nBudi Santoso,1003,X-A\nSiti Rahma,1004,XI IPA 1\n" },
  staf: { file: "template-impor-staf.csv", body: "nama,nip,peran\nAgus Wijaya,198001012005011001,guru\nRina Marlina,198505052010012002,guru;sarpras\n" },
};

export async function GET(_: Request, { params }: { params: Promise<{ kind: string }> }) {
  const u = await getUser();
  if (!u || !hasPerm(u, "user.manage")) return new NextResponse(null, { status: 403 });
  const t = TEMPLATES[(await params).kind];
  if (!t) return new NextResponse(null, { status: 404 });
  return new NextResponse("﻿" + t.body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${t.file}"` } });
}
