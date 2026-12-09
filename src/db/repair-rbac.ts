// Pemulihan: beri izin bawaan ke peran sistem yang kosong, dan peran bawaan ke akun demo yang tanpa peran.
// Aman dijalankan ulang; tidak menyentuh peran yang sudah punya data.
import { eq } from "drizzle-orm";
import { db } from "./index";
import * as t from "./schema";
import { normalizeGrants, PERMISSIONS, ROLES } from "../lib/rbac";

const DEMO: Record<string, string> = { admin: "admin", "sari.sarpras": "sarpras", "budi.guru": "guru", "dewi.lestari": "siswa", "raka.pratama": "siswa" };

async function main() {
  const haveRoles = new Set((await db.select().from(t.roles)).map((r) => r.slug));
  for (const r of ROLES) if (!haveRoles.has(r.slug)) { await db.insert(t.roles).values({ ...r, isSystem: true }); console.log("peran dibuat:", r.slug); }
  const havePerms = new Set((await db.select().from(t.permissions)).map((p) => p.slug));
  for (const [slug, description] of Object.entries(PERMISSIONS)) if (!havePerms.has(slug)) { await db.insert(t.permissions).values({ slug, description }); console.log("permission dibuat:", slug); }
  const perms = await db.select().from(t.permissions);
  const grants = await db.select().from(t.rolePermissions);
  const urs = await db.select().from(t.userRoles);
  const roles = await db.select().from(t.roles);
  for (const r of ROLES) {
    const row = roles.find((x) => x.slug === r.slug);
    if (!row || grants.some((g) => g.roleId === row.id)) continue;
    for (const g of normalizeGrants(r.slug)) await db.insert(t.rolePermissions).values({ roleId: row.id, permissionId: perms.find((p) => p.slug === g.slug)!.id, scoped: g.scoped }).onConflictDoNothing();
    console.log("izin dipulihkan:", r.slug);
  }
  for (const u of await db.select().from(t.users)) {
    const slug = u.username ? DEMO[u.username] : undefined;
    const role = roles.find((r) => r.slug === slug);
    if (role && !urs.some((x) => x.userId === u.id)) { await db.insert(t.userRoles).values({ userId: u.id, roleId: role.id }); console.log("peran dipulihkan:", u.username, "→", slug); }
  }
  void eq;
}
main().catch((e) => { console.error(e); process.exit(1); });
