/**
 * The single email shell. Every message is a block inside it, so spacing,
 * typography and the footer are defined once.
 *
 * Constraints that shape it:
 *  - table-free flexbox breaks in Outlook, so the wrappers are simple divs with
 *    inline styles and a fixed 600px column that shrinks on phones;
 *  - dark mode is handled by not assuming a white background: text uses an
 *    explicit dark colour and the wrapper an explicit white, so a client that
 *    inverts colours still gets contrast;
 *  - every email has a plain-text twin, built from the same blocks.
 */

export type EmailBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "note"; text: string }
  | { type: "lines"; lines: Array<{ label: string; value: string }> }
  | { type: "items"; items: EmailItem[] }
  | { type: "button"; label: string; href: string }
  | { type: "divider" }

export type EmailItem = {
  name: string
  variant?: string
  quantity: number
  /** Already formatted, e.g. "₹1,299.00". */
  amount: string
}

const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

const INK = "#1b1b1f"
const MUTED = "#6b7280"
const RULE = "#e5e7eb"
const BRAND = "#111827"

/** Escapes text before it goes into HTML. */
const esc = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")

function renderBlock(block: EmailBlock): string {
  switch (block.type) {
    case "heading":
      return `<h1 style="margin:0 0 8px;font-size:22px;line-height:1.3;font-weight:600;color:${INK};">${esc(
        block.text
      )}</h1>`

    case "paragraph":
      return `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:${INK};">${esc(
        block.text
      )}</p>`

    case "note":
      return `<p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:${MUTED};">${esc(
        block.text
      )}</p>`

    case "lines":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 16px;">${block.lines
        .map(
          (line) =>
            `<tr>` +
            `<td style="padding:6px 0;font-size:14px;color:${MUTED};vertical-align:top;">${esc(
              line.label
            )}</td>` +
            `<td style="padding:6px 0;font-size:14px;color:${INK};text-align:right;vertical-align:top;">${esc(
              line.value
            )}</td>` +
            `</tr>`
        )
        .join("")}</table>`

    case "items":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 16px;border-top:1px solid ${RULE};">${block.items
        .map(
          (item) =>
            `<tr>` +
            `<td style="padding:12px 0;border-bottom:1px solid ${RULE};font-size:14px;color:${INK};">` +
            `${esc(item.name)}` +
            (item.variant
              ? `<br><span style="font-size:13px;color:${MUTED};">${esc(
                  item.variant
                )}</span>`
              : "") +
            `</td>` +
            `<td style="padding:12px 0;border-bottom:1px solid ${RULE};font-size:14px;color:${MUTED};text-align:center;width:48px;">×${item.quantity}</td>` +
            `<td style="padding:12px 0;border-bottom:1px solid ${RULE};font-size:14px;color:${INK};text-align:right;width:110px;">${esc(
              item.amount
            )}</td>` +
            `</tr>`
        )
        .join("")}</table>`

    case "button":
      return `<div style="margin:0 0 20px;"><a href="${esc(
        block.href
      )}" style="display:inline-block;padding:12px 20px;background:${BRAND};color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;border-radius:6px;">${esc(
        block.label
      )}</a></div>`

    case "divider":
      return `<div style="height:1px;background:${RULE};margin:20px 0;"></div>`
  }
}

function renderTextBlock(block: EmailBlock): string {
  switch (block.type) {
    case "heading":
      return `${block.text}\n${"-".repeat(Math.min(block.text.length, 60))}`
    case "paragraph":
    case "note":
      return block.text
    case "lines":
      return block.lines.map((line) => `${line.label}: ${line.value}`).join("\n")
    case "items":
      return block.items
        .map((item) => {
          const variant = item.variant ? ` (${item.variant})` : ""
          return `${item.name}${variant} x${item.quantity} — ${item.amount}`
        })
        .join("\n")
    case "button":
      return `${block.label}: ${block.href}`
    case "divider":
      return ""
  }
}

export type EmailLayoutInput = {
  /** Shown in the client's inbox list. */
  subject: string
  /** Optional one-line status shown above the heading. */
  preheader?: string
  blocks: EmailBlock[]
  storeName?: string
  /** Shown small at the foot; keep it factual, no marketing. */
  footer?: string
}

export type RenderedEmail = {
  subject: string
  html: string
  text: string
}

/** Renders both the HTML and the plain-text version from the same blocks. */
export function renderEmail(input: EmailLayoutInput): RenderedEmail {
  /*
   * The store's own name, not the framework's.
   *
   * The default used to be "Medusa Store", and no caller ever passed a name, so
   * every message a customer received was headed by the starter template's
   * brand. The fallback now reads the store identity the rest of the backend
   * uses, so a deployment that sets STORE_NAME never sees it and a fresh
   * install still renders something truthful.
   */
  const storeName =
    input.storeName ?? process.env.STORE_NAME?.trim() ?? "Srishti Artlier"
  const footer =
    input.footer ??
    "You are receiving this because you placed an order with us."

  const body = input.blocks.map(renderBlock).join("")

  // The preheader is hidden in the body but many clients show it as the
  // preview line, which is otherwise the first heading.
  const preheader = input.preheader
    ? `<div style="display:none;font-size:1px;color:#ffffff;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${esc(
        input.preheader
      )}</div>`
    : ""

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(input.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f4;">
${preheader}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#f5f5f4;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;max-width:600px;background:#ffffff;border-radius:8px;">
<tr><td style="padding:28px 24px 8px;font-family:${FONT};">
<div style="font-size:13px;letter-spacing:0.08em;text-transform:uppercase;color:${MUTED};margin-bottom:20px;">${esc(
    storeName
  )}</div>
${body}
</td></tr>
<tr><td style="padding:8px 24px 28px;font-family:${FONT};">
<div style="height:1px;background:${RULE};margin:0 0 16px;"></div>
<p style="margin:0;font-size:12px;line-height:1.6;color:${MUTED};">${esc(
    footer
  )}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`

  const text = [
    storeName.toUpperCase(),
    "",
    ...input.blocks.map(renderTextBlock).filter((part) => part !== ""),
    "",
    "--",
    footer,
  ].join("\n")

  return { subject: input.subject, html, text }
}

/** ₹ with Indian digit grouping, from a major-unit amount. */
export function formatINR(amount: number | string | null | undefined): string {
  const numeric = typeof amount === "number" ? amount : Number(amount ?? 0)

  if (!Number.isFinite(numeric)) {
    return "₹0.00"
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric)
}

/**
 * Shipping, without paise.
 *
 * Every shipping price is a whole rupee ending in 9, so the `.00` is noise that
 * makes a deliberate price read like a billed cost. Only the shipping line uses
 * this: item prices and totals keep paise, because they can genuinely have
 * them.
 */
export function formatINRShipping(
  amount: number | string | null | undefined
): string {
  const numeric = typeof amount === "number" ? amount : Number(amount ?? 0)

  if (!Number.isFinite(numeric)) {
    return "₹0"
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(numeric)
}
