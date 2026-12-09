import { db } from "./index";
import { seedAll } from "./seed-data";

// Seeder untuk libSQL/Turso (lokal & produksi). Isi data ada di seed-data.ts agar juga dipakai seed-d1.ts.
seedAll(db).catch((e) => { console.error(e); process.exit(1); });
