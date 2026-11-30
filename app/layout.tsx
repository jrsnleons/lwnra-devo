
import { ThemeProvider } from "@/components/ThemeProvider";
import ThemeScript from "@/components/ThemeScript";
import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Geist } from "next/font/google";
import "./globals.css";
import { ogImagePath } from "@/lib/og";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf7" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1714" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://devo.livingwordnra.com'),
  title: { default: "LWNRA Devotionals", template: "%s · LWNRA Devotionals" },
  description: "Daily reflection and devotionals from Living Word NRA",
  keywords: ["daily devotional", "Christian devotional", "Bible reflection", "Living Word NRA", "Philippines church", "scripture reading"],
  alternates: { canonical: "/" },
  formatDetection: { telephone: false, email: false, address: false },
  applicationName: "LWNRA Devotionals",
  appleWebApp: {
    capable: true,
    title: "LWNRA Devo",
    statusBarStyle: "default",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    locale: "en_PH",
    url: "https://devo.livingwordnra.com",
    siteName: "LWNRA Devotionals",
    images: [
      {
        url: ogImagePath(),
        width: 1200,
        height: 630,
        alt: "LWNRA Devotionals",
      }
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: [ogImagePath()],
  },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  }
};

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://devo.livingwordnra.com';

// Tells search engines who publishes the site and lets it name itself in results.
const siteJsonLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#org`,
      name: 'Living Word NRA',
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/icon.png` },
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#site`,
      url: SITE_URL,
      name: 'LWNRA Devotionals',
      inLanguage: 'en',
      publisher: { '@id': `${SITE_URL}/#org` },
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/archive?q={search_term_string}` },
        'query-input': 'required name=search_term_string',
      },
    },
  ],
}).replace(/</g, '\\u003c');

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={geistSans.variable} suppressHydrationWarning>
      <head>
        <ThemeScript />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: siteJsonLd }} />
      </head>
      <body>
        <ThemeProvider>
          {children}
          {/* Vercel's analytics only exist on Vercel; elsewhere their scripts 404. */}
          {process.env.VERCEL && (
            <>
              <Analytics />
              <SpeedInsights />
            </>
          )}
        </ThemeProvider>
      </body>
    </html>
  );
}
