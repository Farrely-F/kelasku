import Link from "next/link";
import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { permissions, rolePermissions, roles, userRoles } from "@/db/schema";
import { can, requireUser } from "@/lib/session";
import { ADMIN_LOCKED, SCOPABLE } from "@/lib/rbac";
import { deleteRoleAction, renameRoleAction, saveRolePermissionsAction } from "@/actions/rbac";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckField } from "@/components/form-fields";
import { ConfirmAction } from "@/components/confirm-action";
import { CreateRoleForm } from "./role-form";

export const metadata = { title: "Peran & izin" };

const GROUPS: Record<string, string> = { report: "Laporan", loan: "Peminjaman", inventory: "Inventaris", assignment: "Tugas", points: "Poin", store: "Koperasi", leaderboard: "Leaderboard", class: "Kelas", user: "Pengguna", master: "Master data", rbac: "Peran & izin", audit: "Audit" };

export default async function Rbac({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const u = await requireUser();
  if (!(await can(u, "rbac.view"))) return <p>Tidak punya akses.</p>;
  const editable = await can(u, "rbac.manage");
  const { role: slug } = await searchParams;
  const [rl, perms, rp, counts] = await Promise.all([
    db.select().from(roles).orderBy(asc(roles.name)), db.select().from(permissions).orderBy(asc(permissions.slug)), db.select().from(rolePermissions),
    db.select({ roleId: userRoles.roleId, n: count() }).from(userRoles).groupBy(userRoles.roleId),
  ]);
  const cur = rl.find((r) => r.slug === slug) ?? rl[0];
  const have = new Map(rp.filter((g) => g.roleId === cur.id).map((g) => [g.permissionId, g.scoped]));
  const grouped = Object.entries(Object.groupBy(perms, (p) => p.slug.split(".")[0]));

  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Peran & izin</h1>
      <p className="text-sm text-muted-foreground">Atur apa yang boleh dilakukan tiap peran. Pengguna bisa punya beberapa peran; izin digabung. “Terbatas scope” = hanya untuk lokasi yang ia tanggung jawabi / kelas perwaliannya.</p>
      <div className="grid gap-4 md:grid-cols-[14rem_1fr]">
        <aside className="space-y-2">
          {rl.map((r) => (
            <Button key={r.id} variant={r.id === cur.id ? "sun" : "outline"} className="w-full justify-between border-2 border-night" nativeButton={false} render={<Link href={`/admin/rbac?role=${r.slug}`} />}>
              <span>{r.name}</span><span className="text-xs font-normal">{counts.find((c) => c.roleId === r.id)?.n ?? 0} user</span>
            </Button>
          ))}
          {editable && <CreateRoleForm />}
        </aside>

        <section className="space-y-4 rounded-2xl border-2 border-night bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-bold">{cur.name}</h2>
            {cur.isSystem && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold">peran bawaan</span>}
            {editable && !cur.isSystem && (
              <>
                <form action={renameRoleAction.bind(null, cur.id)} className="ml-auto flex gap-2"><Input name="name" defaultValue={cur.name} className="w-44" /><Button variant="outline" size="sm">Ganti nama</Button></form>
                <ConfirmAction label="Hapus peran" title={`Hapus peran ${cur.name}?`} description="Peran dilepas dari semua pengguna yang memilikinya. Tidak bisa dibatalkan." action={deleteRoleAction.bind(null, cur.id)} confirmLabel="Hapus" />
              </>
            )}
          </div>
          <form action={saveRolePermissionsAction.bind(null, cur.id)} className="space-y-4">
            {grouped.map(([g, list]) => (
              <fieldset key={g} className="space-y-1.5">
                <legend className="font-display mb-1 text-sm font-bold uppercase tracking-wide text-muted-foreground">{GROUPS[g] ?? g}</legend>
                {list!.map((p) => {
                  const locked = cur.slug === "admin" && ADMIN_LOCKED.includes(p.slug);
                  return (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-1 odd:bg-muted/40">
                      <CheckField name="perm" value={p.slug} defaultChecked={have.has(p.id)} disabled={!editable || locked}>
                        <span><code className="text-xs">{p.slug}</code> <span className="text-muted-foreground">· {p.description}</span>{locked && <span className="ml-1 text-xs font-bold">(wajib)</span>}</span>
                      </CheckField>
                      {SCOPABLE.has(p.slug) && <CheckField name="scope" value={p.slug} defaultChecked={have.get(p.id)} disabled={!editable} className="text-xs">🔸 terbatas scope</CheckField>}
                    </div>
                  );
                })}
              </fieldset>
            ))}
            {editable ? <Button size="lg">Simpan izin {cur.name}</Button> : <p className="text-xs text-muted-foreground">Mode lihat saja.</p>}
          </form>
        </section>
      </div>
    </>
  );
}
