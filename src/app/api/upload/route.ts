import { NextResponse } from "next/server";
import { getUser } from "@/lib/session";
import { storage } from "@/lib/storage";

const MAX = 3 * 1024 * 1024;

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || !file.type.startsWith("image/")) return NextResponse.json({ error: "Harus berupa gambar" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "Maksimal 3 MB" }, { status: 413 });
  const key = `reports/${crypto.randomUUID()}.jpg`;
  await storage.put(key, Buffer.from(await file.arrayBuffer()), "image/jpeg");
  return NextResponse.json({ key });
}
