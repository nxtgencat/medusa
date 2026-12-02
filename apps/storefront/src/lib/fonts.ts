import localFont from "next/font/local"

/**
 * The store's three faces, self-hosted. The files are the exact weights the
 * source UI uses, copied from its fontsource packages, so nothing here depends
 * on a network request at render time.
 */
export const displayFont = localFont({
  src: [
    {
      path: "../styles/fonts/marcellus-latin-400.woff2",
      weight: "400",
      style: "normal",
    },
  ],
  variable: "--font-display",
  display: "swap",
  fallback: ["Georgia", "serif"],
  preload: true,
})

export const devaFont = localFont({
  src: [
    {
      path: "../styles/fonts/tiro-devanagari-400.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../styles/fonts/tiro-latin-400.woff2",
      weight: "400",
      style: "normal",
    },
  ],
  variable: "--font-deva",
  display: "swap",
  fallback: ["serif"],
  preload: false,
})

export const sansFont = localFont({
  src: [
    {
      path: "../styles/fonts/hanken-grotesk-latin.woff2",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "../styles/fonts/hanken-grotesk-latin-ext.woff2",
      weight: "100 900",
      style: "normal",
    },
  ],
  variable: "--font-sans",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
  preload: true,
})
