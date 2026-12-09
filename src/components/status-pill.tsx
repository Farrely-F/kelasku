import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TONE: Record<string, string> = {
  dilaporkan: "bg-sun-l text-night", diproses: "bg-primary text-primary-foreground", selesai: "bg-mint-l text-mint-d",
  ditolak: "bg-rose-l text-rose-d", digabung: "bg-muted text-muted-foreground",
  diajukan: "bg-sun-l text-night", dipinjam: "bg-primary text-primary-foreground", terlambat: "bg-rose-l text-rose-d",
  menunggu_cek: "bg-sun-l text-night", aktif: "bg-sun-l text-night", diambil: "bg-mint-l text-mint-d",
  dibatalkan: "bg-muted text-muted-foreground", kedaluwarsa: "bg-muted text-muted-foreground",
};
const LABEL: Record<string, string> = { menunggu_cek: "Menunggu cek" };

export function StatusPill({ status, className }: { status: string; className?: string }) {
  return <Badge variant="secondary" className={cn("px-2.5 text-xs font-bold capitalize", TONE[status] ?? "bg-muted", className)}>{LABEL[status] ?? status}</Badge>;
}
