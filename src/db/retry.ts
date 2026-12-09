import type { Client } from "@libsql/client";

const isBusy = (e: unknown) => /SQLITE_BUSY|database is locked/i.test(String((e as Error)?.message ?? e)) || (e as { code?: string })?.code === "SQLITE_BUSY";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Ulangi `fn` (backoff + jitter) selama DB sibuk. SQLite mengunci satu penulis; penulis lain harus menunggu, bukan gagal. */
export async function retryBusy<T>(fn: () => Promise<T>, maxMs = 8000): Promise<T> {
  const t0 = Date.now();
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) {
      if (!isBusy(e) || Date.now() - t0 > maxMs) throw e;
      await sleep(Math.min(250, 5 * 2 ** Math.min(i, 6)) + Math.random() * 15);
    }
  }
}

/**
 * Bungkus client libsql: `BEGIN IMMEDIATE` (transaction) dan statement di luar transaksi otomatis menunggu saat DB sibuk.
 * (`busy_timeout` PRAGMA tidak bisa dipakai: kolam koneksi libsql memberi koneksi berbeda per panggilan.)
 * Statement DI DALAM transaksi tidak terpengaruh — transaksi itu sudah memegang kunci tulis.
 */
export function withBusyRetry<C extends Client>(client: C): C {
  const { execute, batch, transaction } = client;
  client.execute = ((...a: Parameters<C["execute"]>) => retryBusy(() => execute.apply(client, a))) as C["execute"];
  client.batch = ((...a: Parameters<C["batch"]>) => retryBusy(() => batch.apply(client, a))) as C["batch"];
  client.transaction = ((...a: Parameters<C["transaction"]>) => retryBusy(() => transaction.apply(client, a))) as C["transaction"];
  return client;
}
