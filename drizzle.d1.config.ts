import { defineConfig } from "drizzle-kit";

// Skema untuk Cloudflare D1 (dipakai scripts/seed-d1.sh). Konfigurasi Turso tetap di drizzle.config.ts.
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  driver: "d1-http",
  dbCredentials: {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID!,
    databaseId: process.env.CLOUDFLARE_DATABASE_ID!,
    token: process.env.CLOUDFLARE_D1_TOKEN!,
  },
});
