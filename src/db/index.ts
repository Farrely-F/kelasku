import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { withBusyRetry } from "./retry";
import * as schema from "./schema";

const client = withBusyRetry(createClient({
  url: process.env.TURSO_DATABASE_URL || "file:./local.db",
  authToken: process.env.TURSO_AUTH_TOKEN || undefined,
}));
// File lokal: mode WAL agar pembaca tidak terblokir penulis (persisten di file DB).
if (!process.env.TURSO_DATABASE_URL) client.execute("pragma journal_mode=wal").catch(() => {});

export const db = drizzle(client, { schema });
export type DB = typeof db;

/** Tipe umum untuk seeder (libSQL maupun D1 lewat REST). */
export type SeedDb = BaseSQLiteDatabase<"async", unknown, typeof schema>;
