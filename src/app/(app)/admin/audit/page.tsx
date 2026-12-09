import Link from "next/link";
import { and, desc, eq, like, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, users } from "@/db/schema";
import { requirePermission } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Audit log" };

const PAGE = 50;

export default async function Audit({ searchParams }: { searchParams: Promise<{ q?: string; p?: string }> }) {
  await requirePermission("audit.view");
  const { q = "", p = "1" } = await searchParams;
  const page = Math.max(1, Number(p) || 1);
  const where = q ? like(auditLogs.action, `${q.replace(/[%_]/g, "")}%`) : undefined;
  const rows = await db.select({ l: auditLogs, who: users.name }).from(auditLogs).leftJoin(users, eq(users.id, auditLogs.actorId))
    .where(where).orderBy(desc(auditLogs.createdAt), desc(sql`audit_logs.rowid`)).limit(PAGE + 1).offset((page - 1) * PAGE);
  const more = rows.length > PAGE;
  const href = (n: number) => `/admin/audit?${new URLSearchParams({ ...(q && { q }), p: String(n) })}`;
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Audit log</h1>
      <form className="flex gap-2"><Input name="q" defaultValue={q} placeholder="Awalan aksi, mis. rbac. / qr. / report." className="max-w-sm" /><Button variant="outline">Filter</Button></form>
      <div className="rounded-2xl border-2 border-night bg-card p-1">
        <Table>
          <TableHeader><TableRow><TableHead>Waktu</TableHead><TableHead>Pelaku</TableHead><TableHead>Aksi</TableHead><TableHead>Target</TableHead><TableHead>Detail</TableHead></TableRow></TableHeader>
          <TableBody>
            {rows.slice(0, PAGE).map(({ l, who }) => (
              <TableRow key={l.id}>
                <TableCell className="whitespace-nowrap text-xs">{l.createdAt.toLocaleString("id-ID", { dateStyle: "short", timeStyle: "medium" })}</TableCell>
                <TableCell className="font-semibold">{who ?? "sistem"}</TableCell>
                <TableCell><code className="text-xs">{l.action}</code></TableCell>
                <TableCell className="text-xs">{l.targetType ?? ""} {l.targetId?.slice(0, 8)}</TableCell>
                <TableCell className="max-w-64 truncate text-xs text-muted-foreground" title={l.meta ?? ""}>{l.meta}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Belum ada catatan.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <div className="flex justify-between">
        {page > 1 ? <Button variant="outline" size="sm" nativeButton={false} render={<Link href={href(page - 1)} />}>← Lebih baru</Button> : <span />}
        {more && <Button variant="outline" size="sm" nativeButton={false} render={<Link href={href(page + 1)} />}>Lebih lama →</Button>}
      </div>
    </>
  );
}
