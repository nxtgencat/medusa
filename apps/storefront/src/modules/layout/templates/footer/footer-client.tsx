import { MapPin, MessageCircle } from "lucide-react"

import { brand, PAYMENT_LABELS } from "@lib/brand"
import { InstagramGlyph } from "@modules/design/instagram"

import { LocalizedLink } from "@modules/design/localized-link"

type FooterLink = { label: string; href: string }

export default function FooterClient({
  countryCode,
  collections,
  deliveryNote,
}: {
  countryCode: string
  collections: FooterLink[]
  deliveryNote: string | null
}) {
  const columns: { title: string; links: FooterLink[] }[] = [
    {
      title: "Shop",
      links: [{ label: "All sculptures", href: "/shop" }, ...collections],
    },
    {
      title: "Explore",
      links: [
        { label: "Our story", href: "/craft" },
        { label: "Contact", href: "/contact" },
        { label: "Care guide", href: "/care" },
      ],
    },
    {
      title: "Help",
      links: [
        { label: "FAQ", href: "/faq" },
        { label: "Shipping", href: "/shipping" },
        { label: "Returns", href: "/returns" },
        { label: "Refund and Cancellation", href: "/refund-cancellation" },
        { label: "Your account", href: "/account" },
        { label: "Track an order", href: "/account/orders" },
      ],
    },
  ]

  return (
    <footer className="crimson-velvet border-t-[3px] border-gold-500 text-white">
      <div className="container-page pb-8 pt-14">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_2fr]">
          <div>
            <LocalizedLink
              href="/"
              countryCode={countryCode}
              className="inline-flex items-center"
              aria-label={`${brand.name}, home`}
            >
              <img
                src="/media/brand/wordmark.png"
                alt={brand.name}
                className="h-12 w-auto"
                width={280}
                height={96}
              />
            </LocalizedLink>
            <p className="mt-4 max-w-xs text-[13.5px] leading-relaxed text-white/80">
              Crafted with devotion.
              <br />
              Inspired by heritage.
            </p>

            <div className="mt-6 flex items-center gap-2.5">
              <a
                href={brand.instagram.href}
                target="_blank"
                rel="noopener noreferrer"
                className="grid size-9 place-items-center rounded-full border border-white/25 text-white/85 transition-colors hover:border-gold-300 hover:text-gold-300"
                aria-label={`Follow ${brand.instagram.handle} on Instagram`}
              >
                <InstagramGlyph size={16} />
              </a>
              <a
                href={brand.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="grid size-9 place-items-center rounded-full border border-white/25 text-white/85 transition-colors hover:border-gold-300 hover:text-gold-300"
                aria-label="Message the studio on WhatsApp"
              >
                <MessageCircle size={16} strokeWidth={1.8} />
              </a>
              <span className="ml-1 text-[12px] text-white/65">
                {brand.instagram.handle}
              </span>
            </div>

            <div className="mt-6 space-y-1.5 text-[12.5px] text-white/75">
              <p className="flex items-center gap-1.5">
                <MapPin size={13} strokeWidth={1.8} className="text-gold-300" />
                Made with reverence in India
              </p>
              <p>{brand.support.hours}</p>
              <a href={`mailto:${brand.email}`} className="block hover:text-white">
                {brand.email}
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {columns.map((column) => (
              <nav key={column.title} aria-label={column.title}>
                <p className="text-[12px] font-medium text-gold-300">{column.title}</p>
                <ul className="mt-3.5 flex flex-col gap-2.5">
                  {column.links.map((link) => (
                    <li key={`${column.title}-${link.href}`}>
                      <LocalizedLink
                        href={link.href}
                        countryCode={countryCode}
                        className="text-[13px] text-white/80 transition-colors hover:text-white"
                      >
                        {link.label}
                      </LocalizedLink>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/15 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[12px] text-white/60">Pay with</span>
              {PAYMENT_LABELS.map((label) => (
                <span
                  key={label}
                  className="rounded-[4px] border border-white/20 px-1.5 py-0.5 text-[10.5px] text-white/70"
                >
                  {label}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-4 text-[12px] text-white/70">
              <LocalizedLink href="/terms" countryCode={countryCode} className="hover:text-white">
                Terms
              </LocalizedLink>
              <LocalizedLink href="/privacy" countryCode={countryCode} className="hover:text-white">
                Privacy
              </LocalizedLink>
            </div>
          </div>
          <p className="text-[12.5px] leading-relaxed text-white/55">
            {brand.legal.tradingName}. Prices include GST.
            {deliveryNote ? ` ${deliveryNote}` : ""}
          </p>
        </div>
      </div>
    </footer>
  )
}
