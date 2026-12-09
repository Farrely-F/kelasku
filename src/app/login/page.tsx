import type { Metadata } from "next";
import { Suspense } from "react";
import { SITE } from "@/lib/site";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Masuk",
  description: SITE.description,
  alternates: { canonical: "/login" },
  robots: { index: true, follow: true },
  openGraph: { type: "website", siteName: SITE.name, locale: SITE.locale, url: "/login", title: `Masuk · ${SITE.name}`, description: SITE.description, images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: `${SITE.name} — ${SITE.tagline}` }] },
};
const jsonLd = {
  "@context": "https://schema.org", "@type": "WebApplication", name: SITE.name, description: SITE.description, url: `${SITE.url}/login`,
  applicationCategory: "EducationalApplication", operatingSystem: "Web, Android, iOS", inLanguage: "id",
};

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-5">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="font-display text-4xl font-extrabold tracking-tight">
            <span className="rounded-lg bg-sun px-2 [box-decoration-break:clone]">Kelasku</span>
          </div>
          <p className="font-hand mt-2 text-2xl text-muted-foreground">catatan harian sekolahmu</p>
        </div>
        <Suspense><LoginForm /></Suspense>
      </div>
    </main>
  );
}
