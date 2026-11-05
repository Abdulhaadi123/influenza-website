import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { BRAND, CONTACT_EMAIL, OPERATOR_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// Sora (SIL Open Font License), self-hosted: a geometric grotesque close to the
// app's Figma type, with no request to Google at page load.
const sora = localFont({
  src: "./fonts/sora-latin-wght.woff2",
  weight: "100 800",
  variable: "--font-sora",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Influenza AI: create your own AI influencer",
  description:
    "Create AI influencers, produce product videos and bring them to life with motion. Coming soon to Google Play and the App Store.",
  applicationName: "Influenza AI",
  openGraph: {
    title: "Influenza AI: create your own AI influencer",
    description: "Create AI influencers, produce product videos and bring them to life with motion.",
    siteName: "Influenza AI",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Influenza AI: an AI influencer in a neon-lit studio" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Influenza AI: create your own AI influencer",
    description: "Create AI influencers, produce product videos and bring them to life with motion.",
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#07061c",
  colorScheme: "dark",
};

// Who is behind the site, for search engines: the company, and the product's own site. Only facts the page states.
const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: OPERATOR_NAME, url: SITE_URL, email: CONTACT_EMAIL, brand: { "@type": "Brand", name: BRAND } },
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: BRAND, inLanguage: "en", publisher: { "@id": `${SITE_URL}/#organization` } },
  ],
}).replace(/</g, "\\u003c");

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={sora.variable}>
      <body className="antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-night"
        >
          Skip to content
        </a>
        <div className="glows" aria-hidden="true" />
        {children}
        <div className="grain" aria-hidden="true" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      </body>
    </html>
  );
}
