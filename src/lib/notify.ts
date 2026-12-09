import "server-only";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { sendPush } from "@/lib/push";

type Writer = Pick<typeof db, "insert">;

/** Notifikasi in-app (dijamin). Web Push dikirim terpisah oleh lib/push.ts bila tersedia. */
export async function notify(tx: Writer, userIds: string[], n: { title: string; body?: string; href?: string }) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  await tx.insert(notifications).values(ids.map((userId) => ({ userId, title: n.title, body: n.body ?? "", href: n.href })));
  void sendPush(ids, n).catch(() => {});
}
