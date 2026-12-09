import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Caveat, Figtree } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { SITE } from "@/lib/site";
import { Toaster } from "@/components/ui/sonner";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage" });
const caveat = Caveat({ subsets: ["latin"], variable: "--font-caveat" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} — ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: ["Kelasku", "aplikasi sekolah", "lapor kerusakan fasilitas", "peminjaman barang sekolah", "gamifikasi sekolah", "poin siswa", "sarpras sekolah"],
  manifest: "/manifest.webmanifest",
  alternates: { canonical: "/" },
  // Aplikasi ini privat (butuh login): hanya halaman /login yang boleh diindeks (lihat login/page.tsx).
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  openGraph: { type: "website", siteName: SITE.name, locale: SITE.locale, title: `${SITE.name} — ${SITE.tagline}`, description: SITE.description, url: "/" },
  twitter: { card: "summary_large_image", title: `${SITE.name} — ${SITE.tagline}`, description: SITE.description },
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "default" },
  formatDetection: { telephone: false },
  category: "education",
};
export const viewport: Viewport = { themeColor: SITE.themeColor, width: "device-width", initialScale: 1, colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={cn("h-full antialiased font-sans", figtree.variable, bricolage.variable, caveat.variable)}>
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
