// Menambah permission baru dari kode (lib/rbac.ts) ke DB yang sudah ada, tanpa menimpa perubahan admin.
// Grant default hanya diberikan ke peran sistem untuk permission yang BARU dimasukkan.
import { eq } from "drizzle-orm";
import { db } from "./index";
import * as t from "./schema";
import { normalizeGrants, PERMISSIONS, ROLES } from "../lib/rbac";

async function main() {
  const have = new Set((await db.select().from(t.permissions)).map((p) => p.slug));
  const added: string[] = [];
  for (const [slug, description] of Object.entries(PERMISSIONS)) {
    if (have.has(slug)) continue;
    await db.insert(t.permissions).values({ slug, description }); added.push(slug);
  }
  const perms = await db.select().from(t.permissions);
  for (const r of ROLES) {
    const [row] = await db.select().from(t.roles).where(eq(t.roles.slug, r.slug));
    if (!row) continue;
    await db.update(t.roles).set({ isSystem: true }).where(eq(t.roles.id, row.id));
    for (const g of normalizeGrants(r.slug).filter((g) => added.includes(g.slug))) {
      const p = perms.find((x) => x.slug === g.slug)!;
      await db.insert(t.rolePermissions).values({ roleId: row.id, permissionId: p.id, scoped: g.scoped }).onConflictDoNothing();
    }
  }
  console.log("Permission baru:", added.length ? added.join(", ") : "(tidak ada)");
}
main().catch((e) => { console.error(e); process.exit(1); });
