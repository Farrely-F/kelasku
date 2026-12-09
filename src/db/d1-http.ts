import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "./schema";

/**
 * Klien D1 lewat REST API Cloudflare (tanpa binding Worker), untuk skrip Node seperti seeder.
 * Catatan: hanya untuk skrip/admin. Aplikasi di Worker sebaiknya memakai binding D1 langsung.
 */
export function createD1Db(opts: { accountId: string; databaseId: string; token: string }) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${opts.accountId}/d1/database/${opts.databaseId}/query`;
  return drizzle(
    async (sql, params, method) => {
      const res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${opts.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ sql, params }),
      });
      const body = (await res.json()) as { success: boolean; errors?: { message: string }[]; result?: { success: boolean; results: Record<string, unknown>[] }[] };
      const first = body.result?.[0];
      if (!res.ok || !body.success || !first?.success) {
        throw new Error(`D1: ${body.errors?.map((e) => e.message).join("; ") || res.statusText}`);
      }
      // drizzle sqlite-proxy mengharapkan baris berupa array nilai sesuai urutan kolom.
      const rows = first.results.map((r) => Object.values(r));
      if (method === "get") return { rows: rows[0] ?? [] };
      return { rows };
    },
    { schema },
  );
}
