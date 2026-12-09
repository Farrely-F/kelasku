import { createD1Db } from "./d1-http";
import { seedAll } from "./seed-data";

const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} belum diatur`);
  return v;
};

const db = createD1Db({
  accountId: need("CLOUDFLARE_ACCOUNT_ID"),
  databaseId: need("CLOUDFLARE_DATABASE_ID"),
  token: need("CLOUDFLARE_D1_TOKEN"),
});

seedAll(db).catch((e) => { console.error(e); process.exit(1); });
