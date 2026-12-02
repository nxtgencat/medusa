import { ImageResponse } from "next/og"

import { brand } from "@lib/brand"

export const alt = `${brand.name} — ${brand.tagline}`
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

/**
 * The Open Graph card: the velvet ground, the wordmark and the tagline.
 *
 * `ImageResponse` only accepts TTF/OTF fonts, and the site ships woff2, so the
 * card uses the system serif stack rather than pretending to have the display
 * face. The colours, copy and mark come from the brand constants.
 */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#8e1618",
          backgroundImage:
            "radial-gradient(circle at 74% 40%, rgba(224,190,116,0.36), transparent 44%), radial-gradient(circle at 14% 88%, rgba(56,4,7,0.78), transparent 56%)",
          padding: "68px 80px",
          color: "#ffffff",
          fontFamily: "Georgia, Times New Roman, serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", fontSize: 42, color: "#e8c882" }}>
          {brand.name}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 66, lineHeight: 1.08, maxWidth: 900 }}>
            Where divinity meets art.
          </div>
          <div
            style={{
              fontSize: 26,
              lineHeight: 1.4,
              color: "rgba(255,255,255,0.84)",
              maxWidth: 760,
              fontFamily: "Arial, Helvetica, sans-serif",
            }}
          >
            3D-printed temple sculptures, finished by hand. Insured pan-India delivery.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            fontSize: 22,
            color: "#e8c882",
            fontFamily: "Arial, Helvetica, sans-serif",
          }}
        >
          <span style={{ display: "block", width: 56, height: 1, background: "#e8c882" }} />
          {brand.tagline}
        </div>
      </div>
    ),
    { ...size }
  )
}
