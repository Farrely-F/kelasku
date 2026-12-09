"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { permissions, rolePermissions, roles, userRoles } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { bustRef } from "@/lib/ref-data";
import { ADMIN_LOCKED, SCOPABLE } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import type { FormState } from "./auth";

const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function createRoleAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await requirePermission("rbac.manage");
  const name = String(fd.get("name") ?? "").trim();
  const slug = slugify(name);
  if (name.length < 3 || !slug) return { error: "Nama peran minimal 3 karakter" };
  const [dupe] = await db.select({ id: roles.id }).from(roles).where(eq(roles.slug, slug));
  if (dupe) return { error: "Peran dengan nama itu sudah ada" };
  await db.insert(roles).values({ slug, name, isSystem: false });
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: "rbac.role.create", meta: { name } });
  bustRef(u.schoolId);
  redirect(`/admin/rbac?role=${slug}`);
}

/** Simpan seluruh izin satu peran. Field: `perm` (slug, banyak) dan `scope` (slug yang dibatasi scope). */
export async function saveRolePermissionsAction(roleId: string, fd: FormData): Promise<void> {
  const u = await requirePermission("rbac.manage");
  const [role] = await db.select().from(roles).where(eq(roles.id, roleId));
  if (!role) return;
  const chosen = new Set(fd.getAll("perm").map(String));
  const scoped = new Set(fd.getAll("scope").map(String));
  if (role.slug === "admin") for (const p of ADMIN_LOCKED) chosen.add(p); // cegah admin mengunci dirinya
  const all = await db.select().from(permissions);
  await db.transaction(async (tx) => {
    await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
    const rows = all.filter((p) => chosen.has(p.slug)).map((p) => ({ roleId, permissionId: p.id, scoped: SCOPABLE.has(p.slug) && scoped.has(p.slug) }));
    if (rows.length) await tx.insert(rolePermissions).values(rows);
    await audit(tx, { schoolId: u.schoolId, actorId: u.id, action: "rbac.role.permissions", targetType: "role", targetId: roleId, meta: { role: role.slug, permissions: rows.map((r) => ({ id: r.permissionId, scoped: r.scoped })).length, list: [...chosen] } });
  });
  revalidatePath("/admin/rbac");
}

export async function renameRoleAction(roleId: string, fd: FormData): Promise<void> {
  const u = await requirePermission("rbac.manage");
  const name = String(fd.get("name") ?? "").trim();
  if (name.length < 3) return;
  await db.update(roles).set({ name }).where(eq(roles.id, roleId));
  await audit(db, { schoolId: u.schoolId, actorId: u.id, action: "rbac.role.rename", targetId: roleId, meta: { name } });
  bustRef(u.schoolId);
  revalidatePath("/admin/rbac");
}

export async function deleteRoleAction(roleId: string): Promise<void> {
  const u = await requirePermission("rbac.manage");
  const [role] = await db.select().from(roles).where(and(eq(roles.id, roleId), eq(roles.isSystem, false)));
  if (!role) return; // peran sistem tidak bisa dihapus
  await db.transaction(async (tx) => {
    await tx.delete(userRoles).where(eq(userRoles.roleId, roleId));
    await tx.delete(roles).where(eq(roles.id, roleId));
    await audit(tx, { schoolId: u.schoolId, actorId: u.id, action: "rbac.role.delete", targetId: roleId, meta: { name: role.name } });
  });
  bustRef(u.schoolId);
  redirect("/admin/rbac");
}
