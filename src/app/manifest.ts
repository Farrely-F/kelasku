import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kelasku", short_name: "Kelasku", description: "Lapor fasilitas, pinjam barang, kumpulkan poin.",
    id: "/", start_url: "/", scope: "/", categories: ["education"], display: "standalone", background_color: "#fffaf0", theme_color: "#fffaf0", lang: "id",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
