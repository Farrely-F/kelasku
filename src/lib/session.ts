import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { classrooms, locationManagers, permissions, rolePermissions, roles, userRoles, users } from "@/db/schema";
import { auth } from "@/lib/auth";
import { checkGrant } from "@/lib/rbac";

export type SessionUser = typeof users.$inferSelect & {
  roles: string[];
  grants: { slug: string; scoped: boolean }[];
};

export const getUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  // user & grants tidak saling bergantung (id dari sesi) → satu putaran ke DB, bukan dua.
  const [[u], rows] = await Promise.all([db.select().from(users).where(eq(users.id, session.user.id)), db
    .select({ role: roles.slug, perm: permissions.slug, scoped: rolePermissions.scoped })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(userRoles.userId, session.user.id))]);
  if (!u || !u.active) return null;
  return {
    ...u,
    roles: [...new Set(rows.map((r) => r.role))],
    grants: rows.map((r) => ({ slug: r.perm, scoped: r.scoped })),
  };
});

export async function requireUser() {
  const u = await getUser();
  if (!u) redirect("/login");
  if (u.mustChangePassword) redirect("/ganti-password");
  return u;
}

export type Scope = { locationId?: string; classroomId?: string };

/** can(user, "report.update_status"): selalu cek permission, bukan nama peran. */
export async function can(user: SessionUser, perm: string, scope: Scope = {}) {
  let scopeOk = false;
  if (scope.locationId) {
    const [m] = await db.select().from(locationManagers)
      .where(and(eq(locationManagers.locationId, scope.locationId), eq(locationManagers.userId, user.id)));
    scopeOk = !!m;
  } else if (scope.classroomId) {
    const [c] = await db.select().from(classrooms)
      .where(and(eq(classrooms.id, scope.classroomId), eq(classrooms.homeroomTeacherId, user.id)));
    scopeOk = !!c;
  }
  return checkGrant(user.grants, perm, scopeOk);
}

export async function requirePermission(perm: string, scope: Scope = {}) {
  const u = await requireUser();
  if (!(await can(u, perm, scope))) throw new Error("Tidak punya izin: " + perm);
  return u;
}

export const hasPerm = (u: SessionUser, perm: string) => u.grants.some((g) => g.slug === perm);
