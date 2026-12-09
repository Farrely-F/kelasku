export const SITE = {
  name: "Kelasku",
  tagline: "Catatan harian sekolahmu",
  description: "Kelasku: aplikasi sekolah untuk melapor kerusakan fasilitas, meminjam barang, mengerjakan misi, dan mengumpulkan poin — seru, rapi, dan mudah dipakai siswa, guru, serta petugas sarpras.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
  locale: "id_ID",
  themeColor: "#fffaf0",
};
