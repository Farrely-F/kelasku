import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { classrooms, userBadges, users } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { BadgeGrid } from "@/components/badge-grid";
import { getBadges } from "@/lib/ref-data";

// Profil siswa lain: hanya nama, kelas, badge (PRD B-2).
export default async function Other({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const [p] = await db.select({ name: users.name, cls: classrooms.name }).from(users).leftJoin(classrooms, eq(classrooms.id, users.classroomId)).where(eq(users.id, id));
  if (!p) notFound();
  const [all, have] = await Promise.all([getBadges(), db.select({ id: userBadges.badgeId }).from(userBadges).where(eq(userBadges.userId, id))]);
  return <><h1 className="font-display text-3xl font-extrabold">{p.name}</h1><p className="text-muted-foreground">{p.cls ?? "—"}</p><BadgeGrid all={all.filter((b) => have.some((h) => h.id === b.id))} owned={new Set(have.map((h) => h.id))} /></>;
}
