import type { Metadata } from "next";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pixgrab.app";
const TITLE = "PixGrab — Extract, Convert & Download Images from Any Website";
const DESC =
  "Paste any URL to extract every image, convert between AVIF, WebP, PNG, JPEG and TIFF, compress, bulk-rename, and download as a ZIP. Free, no signup.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s · PixGrab" },
  description: DESC,
  keywords: [
    "image extractor", "download images from website", "bulk image downloader",
    "avif to png", "webp to jpg", "image format converter", "extract images from url",
  ],
  openGraph: { title: TITLE, description: DESC, url: SITE, siteName: "PixGrab", type: "website" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "PixGrab",
  applicationCategory: "Utility",
  operatingSystem: "Any (web-based)",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  description: DESC,
};

const NAV = [
  { href: "/",          label: "Extract"   },
  { href: "/convert",   label: "Convert"   },
  { href: "/dashboard", label: "Dashboard" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <header className="bg-white border-b border-neutral-200 sticky top-0 z-20">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
            <Link href="/" className="font-bold text-teal-700 tracking-tight text-lg">
              PixGrab
            </Link>
            <nav className="flex items-center gap-1">
              {NAV.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className="px-3 py-1.5 rounded text-sm text-neutral-600 hover:text-teal-700 hover:bg-teal-50 transition"
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        </header>

        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
          {children}
        </main>

        <footer className="border-t border-neutral-200 bg-white">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-neutral-500">
            <span>© {new Date().getFullYear()} PixGrab</span>
            <span>Only extracts images publicly accessible at the URL you provide.</span>
          </div>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
