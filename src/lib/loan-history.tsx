import { StatusPill } from "@/components/status-pill";
import type { Col, Filter, Row } from "@/components/data-table";
import type { loans } from "@/db/schema";

type Loan = typeof loans.$inferSelect;
const fmt = (d: Date | null) => (d ? d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "—");
const COND: Record<string, string> = { baik: "Baik", rusak_ringan: "Rusak ringan", rusak_berat: "Rusak berat", hilang: "Hilang" };
const STATUS = ["diajukan", "dipinjam", "terlambat", "menunggu_cek", "selesai", "ditolak"];

export const historyFilters: Filter[] = [
  { key: "status", label: "status", options: STATUS.map((s) => ({ value: s, label: s.replace("_", " ") })) },
  { key: "condition", label: "kondisi", options: Object.entries(COND).map(([value, label]) => ({ value, label })) },
];

export function historyColumns(withUser: boolean): Col[] {
  return [
    ...(withUser ? [{ key: "who", header: "Peminjam", sortable: true }] : []),
    { key: "item", header: "Barang", sortable: true },
    { key: "status", header: "Status", sortable: true },
    { key: "borrowedAt", header: "Dipinjam", sortable: true },
    { key: "dueAt", header: "Tenggat", sortable: true },
    { key: "returnedAt", header: "Dikembalikan", sortable: true },
    { key: "conditionLabel", header: "Kondisi" },
    { key: "note", header: "Catatan" },
  ];
}

export function historyRow(l: Loan, item: string, who?: string, unit?: string | null): Row {
  const t = (d: Date | null) => d?.getTime() ?? 0;
  return {
    id: l.id, who: who ?? "", item: `${item}${unit ? ` · ${unit}` : ""}${l.quantity > 1 ? ` ×${l.quantity}` : ""}`, status: l.status, condition: l.condition ?? "", conditionLabel: l.condition ? COND[l.condition] : "—", note: l.note || "—",
    borrowedAt: t(l.borrowedAt ?? l.createdAt), dueAt: t(l.dueAt), returnedAt: t(l.returnedAt),
    ui: { status: <StatusPill status={l.status} />, borrowedAt: fmt(l.borrowedAt ?? l.createdAt), dueAt: fmt(l.dueAt), returnedAt: fmt(l.returnedAt) },
  };
}
