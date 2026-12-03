/**
 * Brand and business constants for the storefront.
 *
 * Contact details come from the environment so a deployment changes them
 * without a code edit: the phone and WhatsApp number are the studio's, not the
 * repository's. The fallbacks below are only for local development.
 *
 * NEXT_PUBLIC_* names because the header and footer are client components.
 */

const env = (name: string, fallback: string): string => {
  const value = process.env[name]
  return value && value.trim() ? value.trim() : fallback
}

/** One number for calls and WhatsApp unless a separate one is given. */
const PHONE = env("NEXT_PUBLIC_STORE_PHONE", "+91 95151 54508")
const WHATSAPP_NUMBER = env(
  "NEXT_PUBLIC_STORE_WHATSAPP",
  PHONE.replace(/[^\d]/g, "")
)

export const brand = {
  name: "Srishti Artlier",
  devaName: "सृष्टि",
  tagline: "Where divinity meets art",
  introLine: "Divine temple art, sculpted for your home.",
  description:
    "3D-printed temple sculptures and sacred art, inspired by Indian mythology and temple architecture.",
  currency: "INR",
  locale: "en-IN",
  phone: PHONE,
  /** Display form for the WhatsApp link; the number itself is digits only. */
  whatsappLabel: env("NEXT_PUBLIC_STORE_WHATSAPP_LABEL", PHONE),
  email: env("NEXT_PUBLIC_STORE_EMAIL", "srishtiartlier@gmail.com"),
  whatsappHref: `https://wa.me/${WHATSAPP_NUMBER}`,
  instagram: {
    label: "Instagram",
    handle: env("NEXT_PUBLIC_STORE_INSTAGRAM", "@srishtiartlier"),
    href: env(
      "NEXT_PUBLIC_STORE_INSTAGRAM_URL",
      "https://www.instagram.com/srishtiartlier/"
    ),
  },
  legal: {
    entity: "Srishti Artlier",
    /*
     * The registered trading name, which is what an Indian invoice and the
     * footer's legal line have to show. It is longer than the brand, so it is
     * kept separate rather than replacing `entity`: the site is "Srishti
     * Artlier", the business behind it is this.
     */
    tradingName: env(
      "NEXT_PUBLIC_STORE_LEGAL_NAME",
      "MOHITH RAGHAVENDRA REDDY OBULAMPALLI TRADING SERVICES"
    ),
    // Printed on invoices and policies once issued; empty prints nothing rather
    // than an invented number.
    gstin: env("NEXT_PUBLIC_STORE_GSTIN", ""),
    address: env(
      "NEXT_PUBLIC_STORE_ADDRESS",
      "Ucon Plaza, 3rd Floor, Shop 1-9, Shriram Raghavendra Chits, opposite Lalitha Jewellery, Kurnool, Andhra Pradesh 518002"
    ),
  },
  shipping: {
    standardPaise: 9_900,
    expressPaise: 24_900,
    codFeePaise: 7_500,
    codLimitPaise: 1_000_000,
    dispatchDays: 2,
    standardDays: [5, 7] as [number, number],
    expressDays: [2, 4] as [number, number],
    promise: "Shock-proof foam packing on every order",
    note: "Insured pan-India delivery via Delhivery.",
    courier: "Delhivery",
  },
  returns: {
    windowDays: 7,
    /** Working days a refund takes to credit, once approved. */
    refundDays: [5, 7] as [number, number],
    note: "Unused pieces in original packing. Made-to-order pieces are excluded.",
  },
  support: {
    hours: "Mon-Sat, 10am-6pm IST",
    responseLine: "Typically replies in minutes.",
  },
  promos: ["Delhivery tracking on every order", "3D printed with fine temple detail"],
} as const

export const PAYMENT_LABELS = ["UPI", "Visa", "Mastercard", "RuPay", "Netbanking", "COD"]

/** Monetary values are integers in paise. */
export const formatMoney = (paise: number): string =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(paise / 100)

export const formatDate = (value: string | Date): string => {
  const date = typeof value === "string" ? new Date(value) : value
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date)
}
