import { ArrowRight, Clock, Mail, MapPin, MessageCircle } from "lucide-react"

import { brand } from "@lib/brand"

import { LocalizedLink } from "@modules/design/localized-link"

/**
 * Contact, with only the channels that actually reach a person: WhatsApp and
 * email. The source UI's note form had no endpoint behind it and is recorded in
 * gaps.md rather than shipped as a control that silently discards a message.
 */
export default async function ContactPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params

  const topics = [
    {
      icon: MessageCircle,
      title: "WhatsApp",
      line: brand.support.responseLine,
      label: "Open WhatsApp",
      href: brand.whatsappHref,
    },
    {
      icon: Mail,
      title: "Email",
      line: "For orders, invoices and anything with a photograph.",
      label: brand.email,
      href: `mailto:${brand.email}`,
    },
    {
      icon: Clock,
      title: "Hours",
      line: brand.support.hours,
      label: null,
      href: null,
    },
  ]

  return (
    <>
      <header className="border-b border-hairline-light bg-white">
        <div className="container-page pb-10 pt-12 md:pb-14 md:pt-16">
          <p className="text-[12px] font-medium text-kumkum-500">Contact</p>
          <h1 className="mt-2 max-w-[22ch] font-display text-[clamp(32px,4.4vw,52px)] leading-[1.06] text-clay-800">
            Write to a person.
          </h1>
          <p className="mt-4 max-w-[52ch] text-[14.5px] leading-relaxed text-clay-600">
            Questions about a piece, a finish, or an order already on its way. We answer from the
            studio, not from a queue.
          </p>
        </div>
      </header>

      <section className="bg-white py-12 md:py-16">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_0.9fr] lg:gap-16">
          <div>
            <div className="grid gap-4 sm:grid-cols-3">
              {topics.map((topic) => (
                <div
                  key={topic.title}
                  className="rounded-[12px] border border-hairline-light bg-sandal-50 p-5"
                >
                  <topic.icon size={18} strokeWidth={1.7} className="text-kumkum-500" />
                  <p className="mt-3 font-display text-[16px] text-clay-800">{topic.title}</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-clay-600">{topic.line}</p>
                  {topic.href && topic.label ? (
                    <a
                      href={topic.href}
                      target={topic.href.startsWith("http") ? "_blank" : undefined}
                      rel={topic.href.startsWith("http") ? "noopener noreferrer" : undefined}
                      className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-kumkum-500 transition-colors hover:text-kumkum-700"
                    >
                      {topic.label}
                      <ArrowRight size={12} strokeWidth={2} />
                    </a>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="mt-8 rounded-[12px] border border-hairline-light p-5">
              <p className="flex items-center gap-2 font-display text-[17px] text-clay-800">
                <MapPin size={15} strokeWidth={1.7} className="text-kumkum-500" />
                The studio
              </p>
              <p className="mt-2 max-w-[42ch] text-[13px] leading-relaxed text-clay-600">
                Visits are by appointment. Tell us what you would like to see and we will find a
                time.
              </p>
            </div>
          </div>

          <div className="rounded-[14px] border border-hairline-light bg-white p-6 shadow-lit md:p-7">
            <p className="font-display text-[19px] text-clay-800">The fastest way to reach us</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-clay-600">
              WhatsApp gets a reply in minutes during studio hours. Include an order id if you have
              one, and a photograph if something arrived damaged.
            </p>

            <a
              href={brand.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-kumkum-500 text-[14px] font-semibold text-white transition-colors hover:bg-kumkum-700"
            >
              <MessageCircle size={16} strokeWidth={1.9} />
              Message the studio on WhatsApp
            </a>
            <a
              href={`mailto:${brand.email}`}
              className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-hairline-light text-[14px] font-semibold text-clay-800 transition-colors hover:bg-sandal-50"
            >
              <Mail size={16} strokeWidth={1.9} />
              Email {brand.email}
            </a>

            <p className="mt-5 border-t border-hairline-light pt-4 text-[12px] leading-relaxed text-clay-600">
              For order questions, have the order number from your confirmation email ready.
            </p>
          </div>
        </div>
      </section>

      <section className="border-t border-hairline-light bg-sandal-50 py-12">
        <div className="container-page flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="font-display text-[clamp(20px,2.4vw,26px)] text-clay-800">
              Still deciding on a piece?
            </p>
            <p className="mt-1.5 max-w-[46ch] text-[13px] leading-relaxed text-clay-600">
              Tell us the room, the shelf or the person it is for, and we will point you at two or
              three.
            </p>
          </div>
          <LocalizedLink
            href="/shop"
            countryCode={countryCode}
            className="inline-flex items-center gap-2 text-[13px] font-medium text-kumkum-500 transition-colors hover:text-kumkum-700"
          >
            Browse the catalogue
            <ArrowRight size={14} strokeWidth={2} />
          </LocalizedLink>
        </div>
      </section>
    </>
  )
}
