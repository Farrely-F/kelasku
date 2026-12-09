import "server-only";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { log } from "@/lib/logger";

const l = log("audit");

/** Catat aksi staf/admin ke tabel audit_logs + log terstruktur. */
export async function audit(tx: Pick<typeof db, "insert">, a: { schoolId: string; actorId: string; action: string; targetType?: string; targetId?: string; meta?: unknown }) {
  await tx.insert(auditLogs).values({ ...a, meta: a.meta === undefined ? null : JSON.stringify(a.meta) });
  l.info({ actorId: a.actorId, action: a.action, targetType: a.targetType, targetId: a.targetId, meta: a.meta }, "audit");
}
