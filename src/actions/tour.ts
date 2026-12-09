"use server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/session";

export async function completeTourAction(): Promise<void> {
  const u = await requireUser();
  await db.update(users).set({ tourDone: true }).where(eq(users.id, u.id));
}
