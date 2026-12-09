import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { getUser } from "@/lib/session";

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return new NextResponse(null, { status: 401 });
  const s = await req.json();
  if (!s?.endpoint || !s?.keys?.p256dh || !s?.keys?.auth) return new NextResponse(null, { status: 400 });
  let host: string;
  try { const u = new URL(s.endpoint); if (u.protocol !== "https:") throw 0; host = u.hostname; } catch { return new NextResponse(null, { status: 400 }); }
  const ALLOWED = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"];
  const ok = ALLOWED.includes(host) || host.endsWith(".push.apple.com") || host.endsWith(".notify.windows.com") || host.endsWith(".push.services.mozilla.com");
  if (!ok) return new NextResponse(null, { status: 400 });
  const [own] = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.endpoint, s.endpoint));
  if (own && own.userId !== user.id) return new NextResponse(null, { status: 409 }); // jangan alihkan endpoint milik pengguna lain
  await db.insert(pushSubscriptions).values({ userId: user.id, endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { p256dh: s.keys.p256dh, auth: s.keys.auth } });
  return NextResponse.json({ ok: true });
}
