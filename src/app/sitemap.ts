import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

// Hanya halaman publik. Seluruh aplikasi lain butuh login dan tidak diindeks.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE.url}/login`, changeFrequency: "yearly", priority: 1 }];
}
