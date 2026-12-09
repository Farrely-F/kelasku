import { requireUser } from "@/lib/session";
import { Scanner } from "./scanner";

export const metadata = { title: "Pindai QR" };

export default async function ScanPage() {
  await requireUser();
  return (
    <>
      <h1 className="font-display text-3xl font-extrabold">Pindai QR</h1>
      <Scanner />
    </>
  );
}
