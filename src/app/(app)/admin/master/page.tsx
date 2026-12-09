import { and, asc, eq } from "drizzle-orm";
import { Award, BookOpenCheck, Boxes, Layers, MapPin, PackagePlus, PencilRuler, Plus, Trash2, Sparkles, Tag, UserCog, Users, X } from "lucide-react";
import { db } from "@/db";
import { roles, userRoles, itemTypes, locationManagers, storeItems, users } from "@/db/schema";
import { hasPerm, requireUser } from "@/lib/session";
import { addMasterAction, removeManagerAction } from "@/actions/admin";
import { addBadgeAction, addManagerAction, bulkDeleteMasterAction, bulkRestockAction, deleteMasterAction, setClassStudentsAction, updateMasterAction } from "@/actions/master";
import { ConfirmAction } from "@/components/confirm-action";
import { DataTable, type BulkAction, type Col, type Row } from "@/components/data-table";
import { EntityDialog, type Field } from "@/components/entity-dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getBadges, getCategories, getClassrooms, getLocations, getPointRules } from "@/lib/ref-data";

export const metadata = { title: "Master data" };

const METRICS = [
  { value: "valid_reports", label: "Laporan valid" }, { value: "first_reports", label: "Laporan pertama" }, { value: "streak", label: "Streak (hari)" },
  { value: "clean_returns", label: "Pengembalian bersih" }, { value: "xp", label: "Total XP" }, { value: "class_star", label: "Bintang kelas" },
];
const metricLabel = (m: string) => METRICS.find((x) => x.value === m)?.label ?? m;
const ACTION: Col = { key: "actions", header: "", className: "w-px whitespace-nowrap text-right" };

/** Tombol ubah + hapus untuk satu baris. */
function RowActions({ kind, id, title, fields, noDelete }: { kind: string; id: string; title: string; fields: Field[]; noDelete?: boolean }) {
  return (
    <span className="inline-flex gap-1.5">
      <EntityDialog trigger="Ubah" title={`Ubah ${title}`} fields={fields} action={updateMasterAction.bind(null, kind, id)} />
      {!noDelete && <ConfirmAction label="Hapus" size="xs" title={`Hapus “${title}”?`} description="Data yang masih dipakai tidak bisa dihapus." confirmLabel="Hapus" action={deleteMasterAction.bind(null, kind, id)} />}
    </span>
  );
}
const AddBtn = ({ label, title, fields, action }: { label: string; title: string; fields: Field[]; action: (fd: FormData) => Promise<void | { error?: string }> }) =>
  <EntityDialog variant="sun" size="sm" trigger={<><Plus />{label}</>} title={title} fields={fields} action={action} submitLabel="Tambah" success="Ditambahkan" />;

const delBulk = (kind: string): BulkAction[] => [{ label: "Hapus", icon: <Trash2 />, variant: "rose", title: "Hapus data terpilih?", description: "Data yang masih dipakai akan dilewati dan dilaporkan.", confirmLabel: "Hapus", action: bulkDeleteMasterAction.bind(null, kind) }];
const restockBulk = (kind: "barang" | "alat"): BulkAction => ({ label: "Tambah stok", icon: <PackagePlus />, title: "Tambah stok", param: { type: "number", label: "Jumlah ditambahkan", min: 1 }, action: bulkRestockAction.bind(null, kind) });

const T = ({ v, cols, rows, keys, add, filters, bulk }: { v: string; bulk?: BulkAction[]; cols: Col[]; rows: Row[]; keys: string[]; add?: React.ReactNode; filters?: React.ComponentProps<typeof DataTable>["filters"] }) =>
  <TabsContent value={v} className="pt-3"><DataTable columns={[...cols, ACTION]} rows={rows} searchKeys={keys} toolbar={add} filters={filters} bulk={bulk} defaultSort={{ key: cols[0].key, dir: "asc" }} /></TabsContent>;

export default async function Master() {
  const u = await requireUser();
  const [m, inv, st] = [hasPerm(u, "master.manage"), hasPerm(u, "inventory.manage"), hasPerm(u, "store.manage")];
  if (!m && !inv && !st) return <p>Tidak punya akses.</p>;
  const [cls, locs, cats, items, store, mgrs, people, bdg, rules, studs] = await Promise.all([
    getClassrooms(u.schoolId), getLocations(u.schoolId), getCategories(u.schoolId), db.select().from(itemTypes).where(eq(itemTypes.schoolId, u.schoolId)).orderBy(asc(itemTypes.name)), db.select().from(storeItems).where(eq(storeItems.schoolId, u.schoolId)).orderBy(asc(storeItems.name)),
    db.select({ locationId: locationManagers.locationId, userId: locationManagers.userId, name: users.name }).from(locationManagers).innerJoin(users, eq(users.id, locationManagers.userId)).where(eq(users.schoolId, u.schoolId)),
    db.select({ id: users.id, name: users.name }).from(users).where(and(eq(users.active, true), eq(users.schoolId, u.schoolId))).orderBy(asc(users.name)),
    getBadges(), getPointRules(),
    db.select({ id: users.id, name: users.name, classroomId: users.classroomId }).from(users).innerJoin(userRoles, eq(userRoles.userId, users.id)).innerJoin(roles, eq(roles.id, userRoles.roleId)).where(and(eq(roles.slug, "siswa"), eq(users.schoolId, u.schoolId))).orderBy(asc(users.name)),
  ]);
  const peopleOpts = people.map((p) => ({ value: p.id, label: p.name }));
  const locOpts = locs.map((l) => ({ value: l.id, label: l.name }));
  const personName = (id: string | null) => people.find((p) => p.id === id)?.name ?? "";

  const nameF = (label: string, value?: string): Field => ({ type: "text", name: "name", label, value, required: true });
  const kelasF = (c?: typeof cls[number]): Field[] => [nameF("Nama kelas", c?.name), { type: "number", name: "grade", label: "Tingkat (10–12)", value: c?.grade ?? 10, min: 1, max: 12 },
    ...(c ? [{ type: "select", name: "homeroom", label: "Wali kelas", value: c.homeroomTeacherId ?? "none", options: [{ value: "none", label: "— Tanpa wali kelas —" }, ...peopleOpts] } as Field] : [])];
  const lokF = (l?: typeof locs[number]): Field[] => [nameF("Nama lokasi", l?.name), { type: "text", name: "kind", label: "Jenis", value: l?.kind, hint: "Contoh: lab, kelas, perpustakaan" }];
  const katF = (c?: typeof cats[number]): Field[] => [nameF("Nama kategori", c?.name), { type: "check", name: "other", label: "Kategori “Lainnya” (wajib isi deskripsi)", value: c?.isOther }];
  const barangF = (i?: typeof items[number]): Field[] => [nameF("Nama barang", i?.name),
    ...(!i ? [{ type: "select", name: "mode", label: "Jenis stok", value: "bulk", options: [{ value: "bulk", label: "Massal (hitung jumlah)" }, { value: "unit", label: "Per unit (diberi label)" }] } as Field] : []),
    { type: "select", name: "locationId", label: "Lokasi", value: i?.locationId ?? "", options: locOpts, placeholder: "Pilih lokasi" },
    ...(!i || i.mode === "bulk" ? [{ type: "number", name: "stock", label: i ? "Stok" : "Stok / jumlah unit", value: i?.stock ?? 1, min: 0 } as Field] : []),
    ...(i ? [{ type: "number", name: "lowStockAt", label: "Ingatkan jika stok ≤", value: i.lowStockAt, min: 0 } as Field] : []),
    { type: "number", name: "days", label: "Lama pinjam (hari)", value: i?.loanDays ?? 0, min: 0, hint: "0 = dikembalikan hari yang sama" },
    { type: "check", name: "approval", label: "Perlu persetujuan", value: i?.requiresApproval }];
  const alatF = (i?: typeof store[number]): Field[] => [nameF("Nama alat tulis", i?.name), { type: "number", name: "price", label: "Harga (poin)", value: i?.price ?? 10, min: 1 }, { type: "number", name: "stock", label: "Stok", value: i?.stock ?? 0, min: 0 },
    { type: "number", name: "weekly", label: "Batas tukar per minggu", value: i?.weeklyLimit ?? 1, min: 1 }, ...(i ? [{ type: "number", name: "lowStockAt", label: "Ingatkan jika stok ≤", value: i.lowStockAt, min: 0 } as Field] : [])];
  const badgeF = (b?: typeof bdg[number]): Field[] => [nameF("Nama badge", b?.name), { type: "text", name: "description", label: "Deskripsi", value: b?.description, required: true },
    { type: "select", name: "metric", label: "Diraih dari", value: b?.metric ?? "valid_reports", options: METRICS, required: true }, { type: "number", name: "threshold", label: "Target (angka)", value: b?.threshold ?? 1, min: 1 }];
  const aturanF = (r: typeof rules[number]): Field[] => [{ type: "text", name: "label", label: "Nama aturan", value: r.label, required: true }, { type: "number", name: "balance", label: "Poin saldo", value: r.balance }, { type: "number", name: "xp", label: "XP", value: r.xp },
    { type: "number", name: "maxTotal", label: "Batas total (opsional)", value: r.maxTotal ?? "", hint: "Kosongkan jika tanpa batas" }];

  const tabs = [
    m && { v: "kelas", label: "Kelas", icon: Layers }, m && { v: "lokasi", label: "Lokasi", icon: MapPin }, m && { v: "kategori", label: "Kategori", icon: Tag },
    inv && { v: "barang", label: "Barang", icon: Boxes }, st && { v: "alat", label: "Alat tulis", icon: PencilRuler },
    m && { v: "pj", label: "Penanggung jawab", icon: UserCog }, m && { v: "badge", label: "Badge", icon: Award }, m && { v: "poin", label: "Aturan poin", icon: Sparkles },
  ].filter(Boolean) as { v: string; label: string; icon: typeof Tag }[];

  const clsName = (id: string | null) => cls.find((c) => c.id === id)?.name;
  const kelasRows: Row[] = cls.map((c) => {
    const n = studs.filter((s) => s.classroomId === c.id).length;
    return { id: c.id, name: c.name, grade: c.grade, homeroom: personName(c.homeroomTeacherId) || "—", count: n, ui: { actions: <span className="inline-flex gap-1.5">
      <EntityDialog trigger={<><Users />Siswa</>} title={`Siswa kelas ${c.name}`} description="Centang siswa yang masuk kelas ini. Siswa yang dilepas menjadi tanpa kelas." success="Daftar siswa disimpan"
        fields={[{ type: "multi", name: "studentId", label: "Siswa", placeholder: "Cari & pilih siswa…", values: studs.filter((s) => s.classroomId === c.id).map((s) => s.id), options: studs.map((s) => ({ value: s.id, label: s.classroomId && s.classroomId !== c.id ? `${s.name} · ${clsName(s.classroomId)}` : s.name })) }]}
        action={setClassStudentsAction.bind(null, c.id)} />
      <RowActions kind="kelas" id={c.id} title={c.name} fields={kelasF(c)} /></span> } };
  });
  const lokRows: Row[] = locs.map((l) => ({ id: l.id, name: l.name, kind: l.kind, ui: { actions: <RowActions kind="lokasi" id={l.id} title={l.name} fields={lokF(l)} /> } }));
  const katRows: Row[] = cats.map((c) => ({ id: c.id, name: c.name, other: c.isOther ? "Ya" : "Tidak", ui: { actions: <RowActions kind="kategori" id={c.id} title={c.name} fields={katF(c)} /> } }));
  const locName = (id: string | null) => locs.find((l) => l.id === id)?.name ?? "—";
  const barangRows: Row[] = items.map((i) => ({ id: i.id, name: i.name, loc: locName(i.locationId), stock: i.mode === "bulk" ? i.stock : -1, mode: i.mode === "bulk" ? "Massal" : "Per unit", approval: i.requiresApproval ? "Perlu" : "Bebas",
    ui: { stock: i.mode === "bulk" ? String(i.stock) : "per unit", actions: <RowActions kind="barang" id={i.id} title={i.name} fields={barangF(i)} /> } }));
  const alatRows: Row[] = store.map((i) => ({ id: i.id, name: i.name, price: i.price, stock: i.stock, reserved: i.reserved, ui: { actions: <RowActions kind="alat" id={i.id} title={i.name} fields={alatF(i)} /> } }));
  const pjRows: Row[] = locs.map((l) => ({ id: l.id, name: l.name, pj: mgrs.filter((x) => x.locationId === l.id).map((x) => x.name).join(", ") || "—",
    ui: { pj: <span className="flex flex-wrap gap-1">{mgrs.filter((x) => x.locationId === l.id).map((x) => <form key={x.userId} action={removeManagerAction.bind(null, l.id, x.userId)}><Button variant="secondary" size="xs">{x.name}<X /></Button></form>)}{!mgrs.some((x) => x.locationId === l.id) && "—"}</span>,
      actions: <EntityDialog trigger={<><Plus />Tunjuk</>} title={`Tunjuk penanggung jawab · ${l.name}`} fields={[{ type: "select", name: "userId", label: "Pengguna", options: peopleOpts, required: true, placeholder: "Pilih pengguna" }]} action={addManagerAction.bind(null, l.id)} success="Ditunjuk" /> } }));
  const badgeRows: Row[] = bdg.map((b) => ({ id: b.id, name: b.name, description: b.description, metric: metricLabel(b.metric), threshold: b.threshold, ui: { actions: <RowActions kind="badge" id={b.id} title={b.name} fields={badgeF(b)} /> } }));
  const ruleRows: Row[] = rules.map((r) => ({ id: r.code, label: r.label, balance: r.balance, xp: r.xp, max: r.maxTotal ?? "—", ui: { actions: <RowActions kind="aturan" id={r.code} title={r.label} fields={aturanF(r)} noDelete /> } }));


  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Master data</h1>
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><BookOpenCheck className="size-4" />Pilih tab, cari, lalu tekan <b>Ubah</b> pada baris yang ingin diedit.</p>
      <Tabs defaultValue={tabs[0].v}>
        <TabsList className="h-auto flex-wrap justify-start">{tabs.map((t) => <TabsTrigger key={t.v} value={t.v}><t.icon className="size-4" />{t.label}</TabsTrigger>)}</TabsList>
        {m && <>
          <T v="kelas" bulk={delBulk("kelas")} rows={kelasRows} keys={["name", "homeroom"]} cols={[{ key: "name", header: "Kelas", sortable: true }, { key: "grade", header: "Tingkat", sortable: true }, { key: "homeroom", header: "Wali kelas", sortable: true }, { key: "count", header: "Siswa", sortable: true }]}
            add={<AddBtn label="Kelas" title="Tambah kelas" fields={kelasF()} action={addMasterAction.bind(null, "kelas")} />} />
          <T v="lokasi" bulk={delBulk("lokasi")} rows={lokRows} keys={["name", "kind"]} cols={[{ key: "name", header: "Lokasi", sortable: true }, { key: "kind", header: "Jenis", sortable: true }]}
            add={<AddBtn label="Lokasi" title="Tambah lokasi" fields={lokF()} action={addMasterAction.bind(null, "lokasi")} />} />
          <T v="kategori" bulk={delBulk("kategori")} rows={katRows} keys={["name"]} cols={[{ key: "name", header: "Kategori kerusakan", sortable: true }, { key: "other", header: "“Lainnya”" }]}
            add={<AddBtn label="Kategori" title="Tambah kategori" fields={katF()} action={addMasterAction.bind(null, "kategori")} />} />
        </>}
        {inv && <T v="barang" bulk={[restockBulk("barang"), ...delBulk("barang")]} rows={barangRows} keys={["name", "loc"]} cols={[{ key: "name", header: "Barang", sortable: true }, { key: "loc", header: "Lokasi", sortable: true }, { key: "stock", header: "Stok", sortable: true }, { key: "approval", header: "Persetujuan" }]}
          filters={[{ key: "mode", label: "jenis", options: [{ value: "Massal", label: "Massal" }, { value: "Per unit", label: "Per unit" }] }]}
          add={<AddBtn label="Barang" title="Tambah barang" fields={barangF()} action={addMasterAction.bind(null, "barang")} />} />}
        {st && <T v="alat" bulk={[restockBulk("alat"), ...delBulk("alat")]} rows={alatRows} keys={["name"]} cols={[{ key: "name", header: "Alat tulis", sortable: true }, { key: "price", header: "Harga (poin)", sortable: true }, { key: "stock", header: "Stok", sortable: true }, { key: "reserved", header: "Reservasi" }]}
          add={<AddBtn label="Alat tulis" title="Tambah alat tulis" fields={alatF()} action={addMasterAction.bind(null, "alat")} />} />}
        {m && <>
          <T v="pj" rows={pjRows} keys={["name", "pj"]} cols={[{ key: "name", header: "Lokasi", sortable: true }, { key: "pj", header: "Penanggung jawab" }]} />
          <T v="badge" bulk={delBulk("badge")} rows={badgeRows} keys={["name", "description", "metric"]} cols={[{ key: "name", header: "Badge", sortable: true }, { key: "description", header: "Deskripsi" }, { key: "metric", header: "Diraih dari", sortable: true }, { key: "threshold", header: "Target", sortable: true }]}
            add={<AddBtn label="Badge" title="Tambah badge" fields={badgeF()} action={addBadgeAction} />} />
          <T v="poin" rows={ruleRows} keys={["label"]} cols={[{ key: "label", header: "Aturan", sortable: true }, { key: "balance", header: "Saldo", sortable: true }, { key: "xp", header: "XP", sortable: true }, { key: "max", header: "Batas" }]} />
        </>}
      </Tabs>
    </>
  );
}
