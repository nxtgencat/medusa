/**
 * Brand and business constants for the storefront. Single source of truth for
 * every name, contact detail and policy number the UI prints. Values come from
 * the source UI's `src/data/brand.ts`.
 *
 * Items the owner must still supply are marked and also listed in gaps.md.
 */

export const brand = {
  name: "Srishti Artlier",
  devaName: "सृष्टि",
  tagline: "Where divinity meets art",
  introLine: "Divine temple art, sculpted for your home.",
  description:
    "3D-printed temple sculptures and sacred art, inspired by Indian mythology and temple architecture.",
  currency: "INR",
  locale: "en-IN",
  // Placeholder contact details: the source UI ships the same zeros and says so.
  phone: "+91 00000 00000",
  email: "care@srishtiartlier.com",
  whatsappHref: "https://wa.me/910000000000",
  instagram: { label: "Instagram", handle: "@srishtiartlier", href: "https://www.instagram.com/srishtiartlier/" },
  legal: {
    entity: "Srishti Artlier",
    // GSTIN and trade licence are not available; policies say so rather than invent them.
    gstin: "",
    address: "",
  },
  shipping: {
    freeThresholdPaise: 200_000,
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
    note: "Unused pieces in original packing. Made-to-order pieces are excluded.",
  },
  support: {
    hours: "Mon-Sat, 10am-6pm IST",
    responseLine: "Typically replies in minutes.",
  },
  announcement: {
    text: "Free standard delivery on orders over ₹12,000. Insured pan-India shipping.",
    linkLabel: "How we ship",
    linkHref: "/shipping",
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

export const formatDateShort = (value: string | Date): string => {
  const date = typeof value === "string" ? new Date(value) : value
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
  }).format(date)
}
