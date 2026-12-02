import { Metadata } from "next"

import { devaFont, displayFont, sansFont } from "@lib/fonts"
import { getBaseURL } from "@lib/util/env"
import "styles/globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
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
