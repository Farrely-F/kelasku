"use client";
import { useActionState } from "react";
import { importUsersAction, resetPasswordAction, type ImportState } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SelectField } from "@/components/form-fields";

function Cards({ s }: { s: ImportState }) {
  if (!s) return null;
  return (
    <div className="space-y-2">
      {s.errors && s.errors.length > 0 && <ul role="alert" className="list-disc rounded-xl bg-rose-l p-3 pl-6 text-sm text-rose-d">{s.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      {s.creds && s.creds.length > 0 && (<>
        <Button type="button" onClick={() => window.print()} className="print:hidden">Cetak kartu login ({s.creds.length})</Button>
        <p className="text-xs text-muted-foreground print:hidden">Password sementara hanya tampil sekali. Cetak sekarang.</p>
        <div className="grid grid-cols-2 gap-2 print:grid-cols-3">{s.creds.map((c) => (
          <div key={c.username} className="break-inside-avoid rounded-xl border-2 border-dashed border-night bg-card p-3 text-sm"><div className="font-display font-bold">{c.name}{c.kelas && ` · ${c.kelas}`}</div><div>Username: <b>{c.username}</b></div><div>Password: <b className="font-mono">{c.password}</b></div></div>))}</div>
      </>)}
    </div>
  );
}

export function ImportForm({ users }: { users: { id: string; name: string }[] }) {
  const [imp, impAction, p1] = useActionState(importUsersAction, undefined);
  const [rst, rstAction, p2] = useActionState(resetPasswordAction, undefined);
  return (
    <section className="space-y-4 print:space-y-0">
      <form action={impAction} className="space-y-2 rounded-2xl border-2 border-night bg-card p-4 print:hidden">
        <h2 className="font-display text-lg font-bold">Impor CSV</h2>
        <p className="text-xs text-muted-foreground">Siswa: header <code>nama,nis,kelas</code>. Staf: <code>nama,nip,peran</code> (siswa/guru/sarpras/admin, pisah dengan ;).</p>
        <div className="flex flex-wrap gap-2 print:hidden"><Button type="button" variant="outline" size="sm" nativeButton={false} render={<a href="/api/template/siswa" download />}>⬇ Template siswa</Button><Button type="button" variant="outline" size="sm" nativeButton={false} render={<a href="/api/template/staf" download />}>⬇ Template guru/staf</Button></div>
        <SelectField name="kind" defaultValue="siswa" className="w-44" options={[{ value: "siswa", label: "Siswa" }, { value: "staf", label: "Guru / staf" }]} />
        <Input type="file" name="file" accept=".csv,text/csv" />
        <Textarea name="csv" rows={3} placeholder={"atau tempel CSV di sini\nnama,nis,kelas\nBudi Santoso,1003,X-A"} className="font-mono text-xs" />
        <Button disabled={p1}>Impor</Button>
      </form>
      <Cards s={imp} />
      <form action={rstAction} className="flex gap-2 print:hidden">
        <SelectField name="userId" required placeholder="Pilih pengguna" className="flex-1" options={users.map((u) => ({ value: u.id, label: u.name }))} />
        <Button disabled={p2} variant="outline" className="border-2 border-night">Reset password</Button>
      </form>
      <Cards s={rst} />
    </section>
  );
}
