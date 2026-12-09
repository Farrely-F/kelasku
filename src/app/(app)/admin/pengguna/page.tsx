import { asc, eq } from "drizzle-orm";
import { Pencil, UserCheck, UserPlus, UserX, Users } from "lucide-react";
import { db } from "@/db";
import { classrooms, userRoles, users } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { bulkSetActiveAction, bulkSetClassAction, createUserAction, promoteClassesAction, updateUserAction } from "@/actions/admin";
import { ImportForm } from "./import-form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Row } from "@/components/data-table";
import { EntityDialog } from "@/components/entity-dialog";
import { getClassrooms, getRoles } from "@/lib/ref-data";

export const metadata = { title: "Pengguna" };

export default async function Pengguna() {
  const me = await requirePermission("user.manage");
  const [list, rl, ur, cls] = await Promise.all([
    db.select({ u: users, cls: classrooms.name }).from(users).leftJoin(classrooms, eq(classrooms.id, users.classroomId)).where(eq(users.schoolId, me.schoolId)).orderBy(asc(users.name)),
    getRoles(), db.select().from(userRoles), getClassrooms(me.schoolId),
  ]);
  const roleOf = (id: string) => rl.filter((r) => ur.some((x) => x.userId === id && x.roleId === r.id));
  const rows: Row[] = list.map(({ u, cls: c }) => {
    const rs = roleOf(u.id);
    return {
      id: u.id, name: u.name, username: u.username ?? "", cls: c ?? "—", role: rs.map((r) => r.slug).join("|"), status: u.active ? "aktif" : "nonaktif",
      ui: {
        name: <span className={u.active ? "font-semibold" : "font-semibold opacity-50"}>{u.name}</span>,
        role: <span className="flex flex-wrap gap-1">{rs.map((r) => <Badge key={r.id} variant="secondary">{r.name}</Badge>)}</span>,
        status: <Badge variant={u.active ? "default" : "outline"}>{u.active ? "Aktif" : "Nonaktif"}</Badge>,
        actions: <EntityDialog trigger={<><Pencil />Ubah</>} title={`Ubah ${u.name}`} action={updateUserAction.bind(null, u.id)} fields={[
          { type: "text", name: "name", label: "Nama", value: u.name, required: true },
          { type: "text", name: "nis", label: "NIS (siswa)", value: u.nis ?? "" }, { type: "text", name: "nip", label: "NIP (staf)", value: u.nip ?? "" },
          { type: "select", name: "classroomId", label: "Kelas", value: u.classroomId ?? "none", options: [{ value: "none", label: "— Tanpa kelas —" }, ...cls.map((k) => ({ value: k.id, label: k.name }))] },
          { type: "checks", name: "role", label: "Peran", options: rl.map((r) => ({ value: r.slug, label: r.name })), values: rs.map((r) => r.slug) },
          { type: "check", name: "active", label: "Akun aktif", value: u.active },
        ]} />,
      },
    };
  });
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Pengguna</h1>
      <div className="flex flex-wrap items-center gap-2">
        <EntityDialog variant="default" size="default" trigger={<><UserPlus />Tambah pengguna</>} title="Tambah pengguna" description="Akun baru wajib ganti password saat login pertama." action={createUserAction} submitLabel="Buat akun" fields={[
          { type: "text", name: "name", label: "Nama lengkap", required: true },
          { type: "checks", name: "role", label: "Peran", options: rl.map((r) => ({ value: r.slug, label: r.name })), values: ["siswa"] },
          { type: "select", name: "classroomId", label: "Kelas (siswa)", value: "none", options: [{ value: "none", label: "— Tanpa kelas —" }, ...cls.map((k) => ({ value: k.id, label: k.name }))] },
          { type: "text", name: "nis", label: "NIS (siswa)" }, { type: "text", name: "nip", label: "NIP (staf)" },
          { type: "text", name: "username", label: "Username", hint: "Kosongkan untuk dibuat otomatis dari nama." },
          { type: "text", name: "password", label: "Password awal", hint: "Kosongkan untuk dibuatkan password sementara (ditampilkan sekali)." },
        ]} />
      </div>
      <ImportForm users={list.map(({ u }) => ({ id: u.id, name: u.name }))} />
      <DataTable
        bulk={[
          { label: "Aktifkan", icon: <UserCheck />, title: "Aktifkan akun terpilih?", action: bulkSetActiveAction.bind(null, true) },
          { label: "Nonaktifkan", icon: <UserX />, variant: "rose", title: "Nonaktifkan akun terpilih?", description: "Akun nonaktif tidak bisa masuk. Akun sendiri dan akun berizin lebih besar dilewati.", action: bulkSetActiveAction.bind(null, false) },
          { label: "Pindah kelas", icon: <Users />, title: "Pindahkan ke kelas…", param: { type: "select", label: "Kelas tujuan", options: [{ value: "none", label: "— Tanpa kelas —" }, ...cls.map((k) => ({ value: k.id, label: k.name }))] }, action: bulkSetClassAction },
        ]}
        searchPlaceholder="Cari nama atau username…" searchKeys={["name", "username"]} defaultSort={{ key: "name", dir: "asc" }} rows={rows}
        columns={[{ key: "name", header: "Nama", sortable: true }, { key: "username", header: "Username", sortable: true }, { key: "cls", header: "Kelas", sortable: true }, { key: "role", header: "Peran" }, { key: "status", header: "Status", sortable: true }, { key: "actions", header: "", className: "w-px text-right" }]}
        filters={[
          { key: "role", label: "peran", options: rl.map((r) => ({ value: r.slug, label: r.name })) },
          { key: "cls", label: "kelas", options: cls.map((k) => ({ value: k.name, label: k.name })) },
          { key: "status", label: "status", options: [{ value: "aktif", label: "Aktif" }, { value: "nonaktif", label: "Nonaktif" }] },
        ]} />
      <form action={promoteClassesAction}><Button variant="rose" formNoValidate>Kenaikan kelas massal (XII → alumni)</Button></form>
    </>
  );
}
