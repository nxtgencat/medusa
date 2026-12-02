import { Metadata } from "next"

import { devaFont, displayFont, sansFont } from "@lib/fonts"
import { brand } from "@lib/brand"
import { getBaseURL } from "@lib/util/env"
import "styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  title: {
    default: `${brand.name} — ${brand.tagline}`,
    template: `%s | ${brand.name}`,
  },
  description: brand.description,
  applicationName: brand.name,
  authors: [{ name: brand.legal.entity }],
  creator: brand.legal.entity,
  publisher: brand.legal.entity,
  keywords: [
    "temple sculpture",
    "3D printed murti",
    "Nataraja",
    "home mandir",
    "Indian sculpture",
    "devotional art",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: brand.name,
    title: `${brand.name} — ${brand.tagline}`,
    description: brand.description,
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: `${brand.name} — ${brand.tagline}`,
    description: brand.description,
  },
  icons: {
    icon: [
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/site.webmanifest",
  robots: { index: true, follow: true },
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-mode="light"
      className={`${displayFont.variable} ${devaFont.variable} ${sansFont.variable}`}
    >
      <head>
        <link rel="ucp" href="/.well-known/ucp" />
        <meta name="theme-color" content="#94181a" />
      </head>
      <body className="font-sans">{props.children}</body>
    </html>
  )
}
