import { afterAll, describe, expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withBusyRetry } from "./retry";

const dir = mkdtempSync(join(tmpdir(), "kelasku-race-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("transaksi bersamaan", () => {
  it("menunggu (tidak gagal SQLITE_BUSY) dan stok tidak oversell", async () => {
    const c = withBusyRetry(createClient({ url: `file:${join(dir, "t.db")}` }));
    await c.execute("pragma journal_mode=wal"); // sama seperti src/db/index.ts (mode delete bisa membuat COMMIT kena BUSY)
    await c.execute("create table item(id text primary key, stock int)");
    await c.execute("insert into item values('x', 3)");
    // 8 peminjam berebut 3 stok; tiap transaksi menahan kunci sebentar supaya benar-benar bertabrakan
    const borrow = async () => {
      const tx = await c.transaction();
      try {
        await new Promise((r) => setTimeout(r, 20));
        const r = await tx.execute("update item set stock = stock - 1 where id='x' and stock >= 1 returning id");
        await tx.commit();
        return r.rows.length === 1;
      } catch (e) { await tx.rollback(); throw e; }
    };
    const results = await Promise.all(Array.from({ length: 8 }, borrow));
    expect(results.filter(Boolean)).toHaveLength(3);
    expect((await c.execute("select stock from item")).rows[0].stock).toBe(0);
    // penulisan di luar transaksi saat ada transaksi terbuka juga menunggu
    const tx = await c.transaction(); await tx.execute("update item set stock = stock");
    setTimeout(() => void tx.commit(), 100);
    await expect(c.execute("update item set stock = stock")).resolves.toBeTruthy();
  });
});
